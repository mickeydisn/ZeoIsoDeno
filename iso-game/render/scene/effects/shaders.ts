/**
 * The programs of the effects (GLSL ES 3.00; the head and `precision` come from glKit.ts).
 *
 * GUIDE finds the tile under each pixel and writes what the land says there. BLUR softens a small picture. FINAL makes
 * the picture. All count in px of the canvas from its top left corner, and in tiles as render/scene/screen.ts does.
 */
import { DEEP, SIDE } from "./landTexture.ts";
import { LIFE, TICKS, TRAIL_SIDE } from "./trail.ts";

/** From px to the land: `view` is (origin x, origin y, zoom, width of the texture over the canvas). */
const LAND = `
uniform sampler2D land;
uniform vec4 view;
const float SX = 32., SY = 16., LEVEL = float(LEVEL_PX);
vec2 across(vec2 px) { return vec2((px.x - view.x) / (SX * view.z), (view.y - px.y) / (SY * view.z)); }
vec4 tile(vec2 p) { return texelFetch(land, ivec2(floor(p)) & ${SIDE - 1}, 0); }
float level(vec2 p) { return floor(tile(p).r * 255. + .5) - ${DEEP}.; }
`;

/**
 * r: on water, how far the bank is (0: no water, .1 at the bank, 1 a tile away). g: shade. b: light, .5 is none.
 * a: grass, or on water how open it is.
 */
export const GUIDE = (levelPx: number): string => `${LAND.replace("LEVEL_PX", String(levelPx))}
uniform sampler2D wide;
uniform vec2 size;
uniform vec2 range;
uniform float middle;
in vec2 uv;
out vec4 color;
vec4 smoothTile(vec2 p) { return texture(wide, p / ${SIDE}.); }
void main() {
  vec2 a = across(uv * size);
  // the eye goes down along the picture's line, from tile to tile behind it, until it meets a top or a side
  float sum = a.y - range.y * LEVEL / SY, l = 0.;
  vec2 c = floor(vec2(sum + a.x, sum - a.x) * .5);
  bool side = false;
  for (int i = 0; i < 120; i++) {
    vec2 ends = 2. * (c + 1.) + vec2(-a.x, a.x);
    float end = min(ends.x, ends.y);
    l = level(c);
    if (l > (a.y - sum) * SY / LEVEL + .02) { side = true; break; }
    if (l >= (a.y - end) * SY / LEVEL) break;
    sum = end;
    c += ends.x < ends.y ? vec2(1., 0.) : vec2(0., 1.);
  }
  if (side) {
    color = vec4(0., .06, .5, 0.);
    return;
  }
  sum = a.y - l * LEVEL / SY;
  vec2 f = clamp(vec2(sum + a.x, sum - a.x) * .5 - c, 0., .999), p = c + f;
  vec4 t = tile(p);
  float ne = level(p + vec2(1., 0.)) - l, nw = level(p + vec2(0., 1.)) - l;
  float sw = l - level(p - vec2(1., 0.)), se = l - level(p - vec2(0., 1.));
  // the foot of the steps behind
  float shade = .55 * smoothstep(.5, 0., 1. - f.x) * step(.5, ne) * (.4 + .15 * min(ne, 4.))
    + .75 * smoothstep(.6, 0., 1. - f.y) * step(.5, nw) * (.4 + .15 * min(nw, 4.));
  // the sun is in front, on the right: what stands there throws its shade over the tile
  for (float k = 1.; k <= 3.; k++) {
    float up = level(p - vec2(0., k)) - l, far = f.y + k - 1.;
    shade = max(shade, .5 * smoothstep(.0, .35, up * .8 - far));
  }
  // hollows and heights, over a few tiles
  float around = 0.;
  for (int i = 0; i < 8; i++) {
    float an = float(i) * .7854;
    around += smoothTile(p + vec2(cos(an), sin(an)) * (i % 2 == 0 ? 1.6 : 3.2)).r;
  }
  float hollow = around / 8. * 255. - ${DEEP}. - l;
  shade += clamp(hollow * .12, 0., .3);
  float light = clamp(-hollow * .05, 0., .08) + clamp((l - middle) * .01, -.08, .07);
  // the edge the sun catches
  light += .2 * step(.5, se) * smoothstep(.13, .05, f.y) + .1 * step(.5, sw) * smoothstep(.11, .04, f.x);
  float water = 0., open = step(2.5, t.b * 255.) * step(t.b * 255., 3.5);
  if (t.g > .5) {
    float d = 1.;
    #define DRY(o) (tile(p + o).g < .5)
    if (DRY(vec2(-1., 0.))) d = min(d, f.x);
    if (DRY(vec2(1., 0.))) d = min(d, 1. - f.x);
    if (DRY(vec2(0., -1.))) d = min(d, f.y);
    if (DRY(vec2(0., 1.))) d = min(d, 1. - f.y);
    if (DRY(vec2(-1., -1.))) d = min(d, length(f));
    if (DRY(vec2(1., 1.))) d = min(d, length(1. - f));
    if (DRY(vec2(-1., 1.))) d = min(d, length(vec2(f.x, 1. - f.y)));
    if (DRY(vec2(1., -1.))) d = min(d, length(vec2(1. - f.x, f.y)));
    water = .1 + .9 * d;
    open = 0.;
    for (int i = 0; i < 8; i++) {
      float an = float(i) * .7854 + .4;
      open += smoothTile(p + vec2(cos(an), sin(an)) * (i % 2 == 0 ? 1.5 : 3.5)).g;
    }
    open /= 8.;
    shade *= .5;
    light = 0.;
  }
  color = vec4(water, clamp(shade, 0., 1.), clamp(.5 + light, 0., 1.), open);
}`;

/** A small picture softened along `way` (px of it): the halo in rgb, the things that stand in a. */
export const BLUR = `
uniform sampler2D from;
uniform vec2 way;
in vec2 uv;
out vec4 color;
void main() {
  vec2 s = way / vec2(textureSize(from, 0));
  color = texture(from, uv) * .204;
  color += (texture(from, uv + s) + texture(from, uv - s)) * .18;
  color += (texture(from, uv + s * 2.) + texture(from, uv - s * 2.)) * .123;
  color += (texture(from, uv + s * 3.) + texture(from, uv - s * 3.)) * .066;
  color += (texture(from, uv + s * 4.) + texture(from, uv - s * 4.)) * .029;
}`;

/** What shines more than the night around it, and the things that stand. `ambient`: the colour of the night. */
export const SHINE = `
uniform sampler2D scene;
uniform sampler2D things;
uniform sampler2D lamps;
uniform vec3 ambient;
uniform vec2 lampScale;
uniform float lit;
in vec2 uv;
out vec4 color;
void main() {
  vec3 c = vec3(0.);
  if (lit > 0.) {
    vec3 l = max(texture(lamps, uv * lampScale).rgb - ambient, 0.);
    float more = max(l.r, max(l.g, l.b)) / max(.05, 1. - min(ambient.r, min(ambient.g, ambient.b)));
    vec3 s = texture(scene, uv).rgb;
    // the windows and the flames, not the grass they light
    float y = dot(s, vec3(.5, .42, .08));
    c = vec3(1., .74, .42) * y * smoothstep(.62, .95, y) * smoothstep(.3, .9, more) + vec3(.16, .1, .035) * smoothstep(.1, .8, more);
  }
  color = vec4(c, texture(things, uv).a);
}`;

/** The shadows of the sun on the ground, r: how dark. `tops`: what stands, seen from above (lightFaces.ts). */
export const SUN = (levelPx: number): string => `${LAND.replace("LEVEL_PX", String(levelPx))}
uniform highp sampler2D tops, feet;
uniform vec2 size, range, sunTo, heights;
uniform vec3 map;
in vec2 uv;
out vec4 color;
void main() {
  vec2 a = across(uv * size);
  // the eye goes down along the picture's line, from tile to tile behind it, until it meets a top or a side
  float sum = a.y - range.y * LEVEL / SY, l = 0.;
  vec2 c = floor(vec2(sum + a.x, sum - a.x) * .5);
  bool side = false;
  for (int i = 0; i < 120; i++) {
    vec2 ends = 2. * (c + 1.) + vec2(-a.x, a.x);
    float end = min(ends.x, ends.y);
    l = level(c);
    if (l > (a.y - sum) * SY / LEVEL + .02) { side = true; break; }
    if (l >= (a.y - end) * SY / LEVEL) break;
    sum = end;
    c += ends.x < ends.y ? vec2(1., 0.) : vec2(0., 1.);
  }
  color = vec4(0.);
  if (side) return;
  sum = a.y - l * LEVEL / SY;
  vec2 p = c + clamp(vec2(sum + a.x, sum - a.x) * .5 - c, 0., .999);
  float per = length(sunTo), end = min(9., (max(heights.y, range.y) - l) * per), most = 0.;
  vec2 way = sunTo / per;
  for (int i = 0; i < 64; i++) {
    float t = .12 + float(i) * .15;
    if (t >= end || most >= 1.) break;
    vec2 q = p + way * t, on = (q - map.xy) / map.z;
    float ray = l + t / per;
    // a hill, then a thing
    most = max(most, smoothstep(.5, 1.1, level(q) - ray));
    if (on.x < 0. || on.y < 0. || on.x > 1. || on.y > 1.) continue;
    vec2 seen = texture(tops, on).rg;
    if (seen.g < .02) continue;
    most = max(most, smoothstep(0., .6, seen.r / seen.g + heights.x - ray) * smoothstep(-.5, .1, ray - texture(feet, on).r / seen.g - heights.x) * smoothstep(.25, .6, seen.g));
  }
  color = vec4(most, 0., 0., 1.);
}`;

/**
 * The grass: a carpet of blades close to one another, the near ones over the far ones, that bend with the gusts and are
 * crushed one by one where someone stepped (trail.ts). It only darkens or lights the green already there, so it goes
 * with each season and each drawing. `u`: px at zoom 1 times how fine the blades are, down is +; in pixel art, px of the
 * canvas times GRAIN. `per`: of these px for one at zoom 1.
 */
const GRASS = `
uniform sampler2D trail;
uniform float grass, tick, pixel, breeze;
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
  float gust = breeze * smoothstep(.45, .8, noise(vec2(on.x * .32 - t * .42, on.y * .2 + 7.)));
  // the ground between the blades, seen better where they lie
  // clumps, some longer and yellower, some short: no lawn is even
  float clump = noise(on * 1.7) * .6 + noise(on * 4.3 + 9.) * .4, deep = 1. - pixel;
  vec3 tone = vec3(.86 - (.16 + .06 * pixel) * stepped(on, .5).x);
  tone *= mix(vec3(1.), vec3(.95, 1., 1.02), deep);
  for (int j = -1; j <= 2; j++) for (int i = -1; i <= 1; i++) {
    vec2 cell = at + vec2(i, j);
    float h = hash(cell + 11.3), h2 = fract(h * 57.31);
    vec2 root = (cell + vec2(.1 + .8 * h, .1 + .8 * h2)) * CELL;
    // too far to reach this px, crushed or not
    if (abs(u.x - root.x) > 8. || u.y - root.y > 5.5) continue;
    vec2 land = root / per / vec2(SX, -SY);
    vec2 p = vec2(land.y + land.x, land.y - land.x) * .5;
    vec4 s = stepped(p, h);
    float sway = (fract(h * 23.7) - .5) * 2.6 + breeze * .5 * sin(t * 1.3 + h * 6.3 + p.x) + 2.4 * gust + s.y * 1.8;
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

export const FINAL = (levelPx: number): string => `${LAND.replace("LEVEL_PX", String(levelPx))}
uniform sampler2D scene;
uniform sampler2D guide;
uniform sampler2D things;
uniform sampler2D soft;
uniform sampler2D keep;
uniform sampler2D thrown;
uniform float sun, time, colour, contrast, vignette, relief, water, glow, clouds, rays;
uniform vec3 dark, light, shade, sky, ray, ambient;
in vec2 uv;
out vec4 color;

float luma(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
/** Short dashes of light that come and go, one at most in a cell. */
float glints(vec2 q, float speed, float few) {
  vec2 i = floor(q), f = fract(q) - .5;
  float h = hash(i), on = smoothstep(few, 1., sin(time * speed + h * 40.));
  f.x += (fract(h * 17.) - .5) * .4;
  f.y += (fract(h * 31.) - .5) * .5;
  return step(abs(f.x), .34 * on) * step(abs(f.y), .09 * on);
}
${GRASS}

void main() {
  vec2 size = vec2(textureSize(scene, 0));
  ivec2 at = ivec2(uv * size);
  vec3 plain = texelFetch(scene, at, 0).rgb, c = plain;
  vec4 g = texelFetch(guide, ivec2(uv * vec2(textureSize(guide, 0))), 0);
  vec4 s = texture(soft, uv);
  float thing = texture(things, uv).a, ground = 1. - thing;
  vec2 a = across(uv * size), p = vec2(a.y + a.x, a.y - a.x) * .5;

  // seen from far, the small things would only be noise
  float fine = clamp((view.z - .15) / .75, .2, 1.);

  // ---- the water: only where its own blue is seen, not on a bridge nor a boat
  vec3 day = c / ambient;
  float wet = step(.05, g.r) * ground * smoothstep(.12, .24, (day.b - day.r) / max(.05, max(day.b, day.g)));
  if (wet * water > .01) {
    float bank = (g.r - .1) / .9, lum = luma(ambient);
    // deeper far from the banks, the sky in it
    c *= mix(vec3(1.), vec3(.8, .9, .97), g.a * min(1., water) * wet);
    float swell = noise(vec2(a.x * .55 + time * .1, a.y * 1.3 - time * .16)) + .5 * noise(vec2(a.x * 1.3 - time * .17, a.y * 2.9));
    c += sky * lum * wet * water * (.025 + .06 * smoothstep(.72, .8, swell) * fine);
    c *= 1. - wet * water * fine * .07 * smoothstep(.62, .54, swell);
    // the foam lies at the bank and breathes; a thin line comes to it
    float breath = .5 + .5 * sin(time * .9 + noise(p * .8) * 9.);
    float lip = noise(p * 5.) * .06, foam = step(bank, .05 + .06 * breath + lip);
    float line = fract(.1 * time + noise(p * .35) * 2.), way = mix(.5, .12, line);
    foam = max(foam, .55 * step(abs(bank - way - lip), .016) * sin(line * 3.1416));
    c = mix(c, vec3(.93, .98, 1.) * lum, wet * min(1., water) * foam * .72);
    float spark = glints(vec2(a.x * 1.5, a.y * 3.4), 1.1, .86) + glints(vec2(a.x * 2.3 + 7.3, a.y * 4.6 + 2.1), .8, .92) * .7;
    c += wet * water * fine * spark * step(.2, bank) * mix(sky, vec3(1.), .5) * lum * lum * .5;
  }

  // ---- the grass
  float green = g.a * step(.5, ground) * step(g.r, .01) * smoothstep(.0, .06, (day.g - max(day.r, day.b)) / max(.05, day.g));
  if (grass * green > .01) {
    vec2 w = vec2(a.x * SX, -a.y * SY);
    vec3 tone = pixel > .5 ? carpet((floor(w * view.z) + .5) * GRAIN, GRAIN * view.z, floor(time * 6.) / 6., 0.) : carpet(w * FINER, FINER, time, 1.1 * FINER / view.z);
    c *= 1. + (tone - 1.) * green * grass;
  }

  // ---- the relief
  float foot = ground * (1. - wet * .6);
  float close = texture(soft, uv + vec2(5., 2.) * view.z / size).a;
  float dim = clamp(g.g * foot + close * .65 * foot, 0., .85) * relief * mix(.5, 1., fine);
  c *= mix(vec3(1.), shade, min(.8, dim));
  c *= 1. + (g.b - .5) * foot * relief * mix(.35, 1., fine);
  if (sun > 0.) c *= mix(vec3(1.), vec3(.4, .46, .68), sun * ground * (1. - wet * .5) * texture(thrown, uv).r);
  // the things take a little light on their upper right side
  c *= 1. + .1 * relief * thing * (1. - s.a);

  // ---- the light
  if (clouds > 0.) {
    vec2 q = p / 15. + time * vec2(.018, -.009);
    c *= mix(vec3(1.), vec3(.72, .8, .95), clouds * 3. * smoothstep(.5, .64, noise(q) * .68 + noise(q * 2.3 + 5.) * .32));
  }
  float y = luma(c);
  c = mix(vec3(y), c, colour);
  c = mix(c, c * c * (3. - 2. * c), contrast);
  c *= mix(dark, light, smoothstep(.1, .75, y));
  // the light of a lamp is warm: what it falls on too
  c *= mix(vec3(1.), vec3(1.12, .98, .8), min(1., glow * s.r * 4.));
  c += s.rgb * glow;
  if (rays > 0.) {
    float w = uv.x * size.x / size.y * .75 + uv.y * .55;
    float beam = noise(vec2(w * 5. + time * .012, 3.)) * noise(vec2(w * 11. - time * .02, 8.));
    c += ray * rays * 2.2 * smoothstep(.2, .6, beam) * smoothstep(1.05, .0, uv.y) * smoothstep(.1, 1., uv.x);
  }
  vec2 edge = (uv - .5) * vec2(1., .9);
  c *= 1. - vignette * smoothstep(.12, .5, dot(edge, edge) * 1.25);

  // the marks of the hand on the ground stay as they are
  color = vec4(mix(c, plain, texture(keep, uv).a), 1.);
}`;
