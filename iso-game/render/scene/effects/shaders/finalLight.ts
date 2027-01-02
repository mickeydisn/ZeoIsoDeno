/** FINAL: the rain, the relief, the moon, the light, and the end of main(). */
import { DARK } from "@iso-engine/asset/pixelNight.ts";
import { AMBER, LAMP_POWER, PALE, PANE } from "../lampPower.ts";

/** The most a lamp may tell its hue from white, and how much of the ground's own colour it takes the place of. */
const SATURATED = .75, TONE = .85;

export const LIGHT = `
  // ---- the rain on the ground
  if (wetness > .01) {
    float flat_ = ground * (1. - step(.02, g.r));
    c *= mix(vec3(1.), vec3(.7, .75, .84), wetness * (flat_ * .85 + ground * step(.02, g.r) * step(g.r, .05) * .6 + thing * .22));
    // the pools fill from the lowest places, less in the grass
    float deep = noise(p * .75 + 3.) * .62 + noise(p * 2.1) * .28 + noise(p * 5.3) * .1, edge = 1. - .48 * wetness + .11 * g.a;
    float pool = flat_ * (pixel > .5 ? step(edge, deep) : smoothstep(edge - .015, edge + .02, deep));
    if (pool > .01) {
      vec3 air = mix(sky, vec3(.5, .74, 1.), .55) * mix(luma(ambient), 1., .3), seen = air * .85;
      if (mirror > .5) {
        // what stands behind, upside down: as far above its foot as we are below
        for (float k = 1.; k <= 14.; k++) {
          float d = k * k * .32 * view.z + 1.;
          if (texture(things, uv - vec2(0., d) / size).a < .5) continue;
          float ripple = sin(p.x * 23. + p.y * 9. + beat * 3.) * .8 * view.z * step(.02, rain);
          vec2 to = uv - vec2(pixel > .5 ? floor(ripple + .5) : ripple, d * 1.9 + 2. * view.z) / size;
          if (texture(things, to).a > .5) seen = mix(seen, texture(scene, to).rgb, .8);
          break;
        }
      }
      // a drop makes a ring, that widens and goes
      float ring = 0.;
      if (rain > .02) {
        vec2 q = p * 2.2, cell = floor(q);
        float h = hash(cell), age = fract(beat * 1.1 + h), born = floor(beat * 1.1 + h);
        vec2 mid = .3 + .4 * vec2(hash(cell + born * 3.1), hash(cell + born * 7.7 + 5.));
        ring = step(hash(cell + born), rain * .8) * smoothstep(.09, .04, abs(length(q - cell - mid) - age * .3)) * (1. - age);
      }
      c = mix(c, seen, pool * .55) + air * pool * ring * .35;
    }
  }

  // ---- the relief
  float foot = ground * (1. - wet * .6);
  float close = texture(soft, onGrid(uv + vec2(5., 2.) * view.z / size, softGrid)).a;
  float dim = clamp(g.g * foot + close * .65 * foot, 0., .85) * relief * mix(.5, 1., fine);
  c *= mix(vec3(1.), shade, min(.8, dim));
  c *= 1. + (g.b - .5) * foot * relief * mix(.35, 1., fine);
  if (sun > 0.) c *= mix(vec3(1.), vec3(.4, .46, .68), sun * ground * (1. - wall) * (1. - wet * .5) * texture(thrown, onGrid(uv, castGrid)).r);
  // the things take a little light on their upper right side
  c *= 1. + .1 * relief * thing * (1. - s.a);

  // ---- the moon: what no lamp lights is of one cold family, and pale edges catch it
  if (moon > .01 && pixel < .5) {
    vec3 more = here - ambient;
    float dim_ = moon * (1. - smoothstep(.02, .3, max(more.r, more.g)));
    c = mix(c, luma(c) * mix(vec3(.58, .95, 1.62), vec3(.5, .98, 1.72), wet), dim_ * mix(.52, .55, wet));
    if (thing > .01) c += dim_ * thing * .17 * vec3(.55, .74, 1.) * (1. - texture(things, uv - vec2(1.6, 2.4) * view.z / size).a);
    // its path on the water
    if (wet > .01) {
      float way = (uv.x - .64) / .13, band = exp(-way * way);
      if (band > .02) c += dim_ * wet * min(1., water) * band * vec3(.55, .72, 1.) * (.05 + .42 * fine * (glints(vec2(a.x * 1.7 + 3.1, a.y * 5.2), .9, .1) + .6 * glints(vec2(a.x * 2.9, a.y * 7.1 + 1.7), .7, .3)));
    }
  }

  // ---- the light
  if (clouds > 0.) {
    // wide shadows with soft edges that cross the land
    vec2 q = p / 14. + time * vec2(.026, -.012);
    float over = noise(q) * .68 + noise(q * 2.3 + 5.) * .32;
    // a plain edge in pixel art: a grain would sparkle as the cloud goes
    over = pixel > .5 ? step(.55, over) * .8 : smoothstep(.47, .66, over);
    c *= mix(vec3(1.), vec3(.66, .75, .93), min(1., clouds * 3. * over));
  }
  float y = luma(c);
  c = mix(vec3(y), c, colour);
  c = mix(c, c * c * (3. - 2. * c), contrast);
  c *= mix(dark, light, smoothstep(.1, .75, y));
  // what a lamp falls on shines a little, in its own colour
  // one rule for every lamp: the ground near it takes the hue of the lamp, as light and as saturated whatever the hue
  // (multiplied, a light would be brown, green or dark by the colour of the ground); it comes with the night: at dusk a
  // lamp hardly shows, and cannot be found again in its light
  if (lit > 0. && pixel < .5 && ambient.r < .98) {
    // the lamp itself, from the light it made: here = colour * power * k + ambient * (1 - power * k * k), LampLight
    float deep_ = clamp((1. - ambient.r) / ${(1 - DARK[0]).toFixed(2)}, 0., 1.), power = ${LAMP_POWER.toFixed(2)} * deep_;
    vec3 ks = (power - sqrt(max(vec3(0.), power * power - 4. * ambient * power * max(vec3(0.), here - ambient)))) / (2. * ambient * power);
    float k = clamp(max(ks.r, max(ks.g, ks.b)), 0., 1.);
    if (k > .01) {
      vec3 hue = clamp(((here - ambient * (1. - power * k * k)) / (power * k) - ${PALE.toFixed(2)}) / ${(1 - PALE).toFixed(2)}, 0., 1.);
      float most = max(.01, max(hue.r, max(hue.g, hue.b))), least = min(hue.r, min(hue.g, hue.b)), far_ = (most - least) / most;
      hue = mix(vec3(most), hue, min(1., ${SATURATED.toFixed(2)} / max(.01, far_)));
      vec3 plain_ = vec3(power * k) + ambient * (1. - power * k * k), bare = c / here * plain_;
      c = mix(c, mix(bare, luma(bare) * hue / luma(hue), ${TONE.toFixed(2)}), smoothstep(.02, .4, k) * smoothstep(.4, .9, deep_));
    }
  }
  // a lit window: the lamp picture holds its sign (lampLight.ts)
  ${AMBER}
  if (lit > 0. && pixel < .5 && ambient.r < .97) {
    float pane = 1. - smoothstep(.03, .1, distance(here, vec3(${PANE.join(", ")})));
    if (pane > 0.) c = mix(c, amber(luma(plain)), pane);
  }
  float shone = max(s.r, max(s.g, s.b)), near_ = min(1., glow * shone * 4.);
  c = mix(c, luma(c) * s.rgb / max(.001, shone) * 1.25, .3 * near_) * (1. + .1 * near_);
  c += s.rgb * glow;
  if (mist > .01) {
    float thick = texture(haze, onGrid(uv, softGrid)).r * mist;
    // what is high over its foot comes out of it: its foot is below on the screen
    vec2 low = vec2(0., view.z / size.y);
    float up = (texture(soft, onGrid(uv + low * 14., softGrid)).a + texture(soft, onGrid(uv + low * 30., softGrid)).a + texture(soft, onGrid(uv + low * 48., softGrid)).a) / 3.;
    thick *= mix(1., .1, smoothstep(.15, .95, up) * stand.a);
    if (pixel > .5) thick = floor(thick * 5. + (moon > .001 ? .5 : bayer(grain))) / 5.;
    c = mix(c, (pixel > .5 ? mix(vec3(.93, 1., .86), vec3(.8, .95, 1.), step(.05, g.r)) : mix(sky, vec3(.95, .97, 1.), .62)) * mix(luma(ambient), 1., .12), min(.85, thick * (.8 - pixel * mix(.38, .15, step(.05, g.r)))));
  }
  if (rays > 0.) {
    float w = uv.x * size.x / size.y * .75 + uv.y * .55;
    float beam = noise(vec2(w * 5. + time * .012, 3.)) * noise(vec2(w * 11. - time * .02, 8.));
    c += ray * rays * 2.2 * smoothstep(.2, .6, beam) * smoothstep(1.05, .0, uv.y) * smoothstep(.1, 1., uv.x);
  }
  vec2 edge = (uv - .5) * vec2(1., .9);
  c *= 1. - vignette * smoothstep(.12, .5, dot(edge, edge) * 1.25);

  // the marks of the hand on the ground stay as they are; what stands before them keeps its light
  color = vec4(mix(c, plain, texture(keep, uv).a * (1. - stand.a)), 1.);
  // what is another drawing (a crown that leans, the edge of a path, bare earth) takes the place of the scene; the rest changes it
  if (halfGrid.x > 0.) color = vec4((color.rgb - plain * (1. - instead)) * .5 + .5, instead);
}`;
