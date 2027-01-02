import { LIFE, TICKS, TRAIL_SIDE } from "../trail.ts";

/**
 * The grass: a carpet of blades close to one another, the near ones over the far ones, that bend with the gusts and are
 * crushed one by one where someone stepped (trail.ts). It only darkens or lights the green already there, so it goes
 * with each season and each drawing. `u`: px at zoom 1 times how fine the blades are, down is +; in pixel art, px of the
 * canvas times GRAIN. `per`: of these px for one at zoom 1.
 */
export const GRASS = `
uniform sampler2D trail;
uniform float grass, tick, breeze;
const vec2 CELL = vec2(4., 5.);
const float GRAIN = 1.45, FINER = 1.35;
/** What a blade at p (tiles) knows of the last step on it. x: 0 stands, 1 crushed; y: it shivers; zw: where it was pushed, on the screen. */
vec4 stepped(vec2 p, float h) {
  vec4 t = floor(texelFetch(trail, ivec2(floor(p * ${TRAIL_SIDE / 128}.)) & ${TRAIL_SIDE - 1}, 0) * 255. + .5);
  float age = (tick - t.r * 256. - t.g) / ${TICKS}.;
  if (t.b < .5 || age < 0. || age > ${LIFE}.) return vec4(0.);
  // each blade gives way more or less, and gets up in its own time
  float rise = ${LIFE}. * (.3 + .5 * fract(h * 91.7)), down = smoothstep(.2, .55, t.b / 255. + (fract(h * 37.3) - .5) * .5);
  float an = t.a / 255. * 6.2832 + (fract(h * 53.9) - .5) * 1.6;
  vec2 way = vec2(cos(an), sin(an));
  return vec4(down * (1. - smoothstep(rise, rise + ${LIFE}. * .2, age)), down * exp(-max(0., age - rise) * 2.) * sin(age * 14.) * step(rise, age), way.x - way.y, -(way.x + way.y) * .5);
}
/** What the green is multiplied by here: 1 as drawn. soft: how wide the edge of a blade is; 0 in pixel art, where it is one tone or another. */
vec3 carpet(vec2 u, float per, float t, float soft) {
  vec2 at = floor(u / CELL);
  vec2 here = u / per / vec2(SX, -SY);
  vec2 on = vec2(here.y + here.x, here.y - here.x) * .5;
  // the gust is a wide front that crosses the land: it is seen by the blades it bends, not by a colour of its own
  float gust = breeze * gustAt(on, t);
  // the ground between the blades, seen better where they lie
  // clumps, some longer and yellower, some short: no lawn is even
  float clump = noise(on * 1.7) * .6 + noise(on * 4.3 + 9.) * .4, deep = 1. - pixel;
  vec3 tone = vec3(.86 - (.16 + .06 * pixel) * stepped(on, .5).x);
  tone *= mix(vec3(1.), vec3(.95, 1., 1.02), deep);
  // in a small picture a blade alone does not tremble, only the gust bends them: each would be a px that blinks
  for (int j = -1; j <= 2; j++) for (int i = -1; i <= 1; i++) {
    vec2 cell = at + vec2(i, j);
    float h = hash(cell + 11.3), h2 = fract(h * 57.31);
    vec2 root = (cell + vec2(.1 + .8 * h, .1 + .8 * h2)) * CELL;
    // too far to reach this px, crushed or not
    if (abs(u.x - root.x) > 8. || u.y - root.y > 5.5) continue;
    vec2 land = root / per / vec2(SX, -SY);
    vec2 p = vec2(land.y + land.x, land.y - land.x) * .5;
    vec4 s = stepped(p, h);
    float sway = (fract(h * 23.7) - .5) * 2.6 + breeze * (1. - coarse) * .5 * sin(t * 1.3 + h * 6.3 + p.x) + 2.4 * gust + s.y * 1.8;
    vec2 tip = mix(vec2(sway, -5.5 - 3. * fract(h * 13.1) + deep * (1.6 - 3.2 * clump)), s.zw * 5.4 + vec2(0., -.8), s.x), d = u - root;
    float k = clamp(dot(d, tip) / dot(tip, tip), 0., 1.);
    float out_ = length(d - tip * k) - mix(mix(1.25, .85, s.x), .45, k);
    if (out_ > soft * .5) continue;
    float own = (h2 - .5) * .1;
    if (pixel > .5) {
      // never lighter than the ground around: the tip is its own green, the foot the shade between the blades
      tone = vec3(mix(.84 + .17 * k * k, .63 + .27 * k, s.x) + own);
      continue;
    }
    // the light goes through a tip, yellower than its foot; a blade melts into the others at its edge and its foot
    vec3 own_ = (mix(.9 + .16 * k, .72 + .24 * k, s.x) + own * .8) * mix(vec3(.95, .99, 1.03), vec3(1.05, 1.02, .88), k * (.55 + .9 * clump));
    tone = mix(tone, own_, smoothstep(soft * .5, -soft * .5, out_) * mix(.35, .9, k));
  }
  return tone;
}`;
