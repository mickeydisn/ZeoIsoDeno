/**
 * The programs of the effects (GLSL ES 3.00; the head and `precision` come from glKit.ts).
 *
 * GUIDE finds the tile under each pixel and writes what the land says there. BLUR softens a small picture. FINAL makes
 * the picture. All count in px of the canvas from its top left corner, and in tiles as render/scene/screen.ts does.
 */
import { DEEP, SIDE } from "./landTexture.ts";
import { LIFE, TICKS, TRAIL_SIDE } from "./trail.ts";

/** Levels of a side the card tells apart. */
const DEEPEST = 16;
/** Fires that make the air tremble, at most. */
export const HEATS = 12;

/** The numbers of chance the programs share. */
/** The soft grain comes again after so many of its cells. */
export const GRAINS = 256;
const NOISE = `
uniform sampler2D grains;
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  // the numbers of hash() held in a picture: one look, the card mixes the four itself
  return texture(grains, (i + f * f * (3. - 2. * f) + .5) / GRAINS.).r;
}`.replace("GRAINS", String(GRAINS));

/** hash() of the shaders for each whole x, y under GRAINS. */
export function grains(): Float32Array<ArrayBuffer> {
  const part = (v: number) => v - Math.floor(v), out = new Float32Array(GRAINS * GRAINS);
  for (let j = 0, k = 0; j < GRAINS; j++) {
    for (let i = 0; i < GRAINS; i++, k++) {
      const x = part(i * .1031), y = part(j * .1030), d = x * (y + 33.33) + y * (x + 33.33);
      out[k] = part((x + d + y + d) * (x + d));
    }
  }
  return out;
}

/** From px to the land: `view` is (origin x, origin y, zoom, width of the texture over the canvas). */
const LAND = `
uniform sampler2D land;
uniform vec4 view;
const float SX = 32., SY = 16., LEVEL = float(LEVEL_PX);
vec2 across(vec2 px) { return vec2((px.x - view.x) / (SX * view.z), (view.y - px.y) / (SY * view.z)); }
vec4 tile(vec2 p) { return texelFetch(land, ivec2(floor(p)) & ${SIDE - 1}, 0); }
float level(vec2 p) { return floor(tile(p).r * 255. + .5) - ${DEEP}.; }
/** Of the side met by lands(): how far under its top and over its foot (levels), and which way it looks (1: right). */
vec2 face;
float right;
/** The eye goes down along the picture's line, from tile to tile behind it, until it meets a top (true: tile c, level l) or a side. */
bool lands(vec2 a, float high, out vec2 c, out float l) {
  float sum = a.y - high * LEVEL / SY;
  c = floor(vec2(sum + a.x, sum - a.x) * .5);
  vec2 way = vec2(0.);
  for (int i = 0; i < 120; i++) {
    vec2 ends = 2. * (c + 1.) + vec2(-a.x, a.x);
    float end = min(ends.x, ends.y);
    l = level(c);
    if (l > (a.y - sum) * SY / LEVEL + .02) {
      face.x = l - (a.y - sum) * SY / LEVEL;
      face.y = max(0., l - level(c - way) - face.x);
      right = way.y;
      return false;
    }
    if (l >= (a.y - end) * SY / LEVEL) break;
    sum = end;
    way = ends.x < ends.y ? vec2(1., 0.) : vec2(0., 1.);
    c += way;
  }
  return true;
}
`;

/**
 * r: on water, how far the bank is (0: no water, .1 at the bank, 1 a tile away). On the side of a step, SIDES (6 to 9)
 * over 255: + 1 when it looks right, + 2 of water; then g, b: levels under its top over DEEPEST, and what a byte leaves of it; a: levels over its foot. g: shade. b: light, .5 is none.
 * a: grass (1; less with a path on it: WAYS), or on water how open it is.
 */
export const GUIDE = (levelPx: number): string => `${LAND.replace("LEVEL_PX", String(levelPx))}
uniform sampler2D wide;
/** The px it spans, and those before the first one of the scene (pass.ts: Grid). */
uniform vec2 size, lead;
uniform vec2 range;
uniform float middle;
in vec2 uv;
out vec4 color;
vec4 smoothTile(vec2 p) { return texture(wide, p / ${SIDE}.); }
void main() {
  vec2 a = across(uv * size - lead);
  vec2 c;
  float l;
  bool side = !lands(a, range.y, c, l);
  if (side) {
    float under = min(face.x, ${DEEPEST - 0.1}) / ${DEEPEST}. * 255.;
    color = vec4((6. + right + 2. * step(.5, tile(c).g)) / 255., floor(under) / 255., fract(under), face.y / ${DEEPEST}.);
    return;
  }
  float sum = a.y - l * LEVEL / SY;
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
  float water = 0., open = step(2.5, t.b * 255.) * step(t.b * 255., 3.5) * (1. - t.a * 255. * .04);
  if (t.g > .5) {
    float d = 1.;
    // a higher water falls here: its foot foams as a bank
    #define DRY(o) (tile(p + o).g < .5 || level(p + o) > l + 1.5)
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
    for (int i = 0; i < 15; i++) {
      float an = float(i) * 2.4 + .4;
      open += smoothTile(p + vec2(cos(an), sin(an)) * (1.5 + 2.6 * float(i % 3))).g;
    }
    open /= 15.;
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
uniform vec2 lampScale, lampLead, span, lead;
uniform float lit;
in vec2 uv;
out vec4 color;
void main() {
  // the coarse grid is wider than the picture (pass.ts: grid)
  vec2 at = (uv * span - lead) / vec2(textureSize(scene, 0));
  vec3 c = vec3(0.);
  if (lit > 0.) {
    vec3 l = max(texture(lamps, (at + lampLead) * lampScale).rgb - ambient, 0.);
    float more = max(l.r, max(l.g, l.b)) / max(.05, 1. - min(ambient.r, min(ambient.g, ambient.b)));
    vec3 s = texture(scene, at).rgb;
    // the windows and the flames, not the grass they light
    float y = dot(s, vec3(.5, .42, .08));
    // the colour of the lamp itself: close to it the blue of the night is gone (lampLight.ts)
    vec3 hue = l + ambient * min(1., more * more * more);
    hue *= hue;
    hue /= max(.001, max(hue.r, max(hue.g, hue.b)));
    c = hue * y * smoothstep(.62, .95, y) * smoothstep(.3, .9, more) + .16 * hue * hue * smoothstep(.1, .8, more);
  }
  color = vec4(c, texture(things, at).a);
}`;

/** The shadows of the sun on the ground, r: how dark. `tops`: what stands, seen from above (lightFaces.ts). */
export const SUN = (levelPx: number): string => `${LAND.replace("LEVEL_PX", String(levelPx))}
uniform highp sampler2D tops, feet;
/** lead: px of the coarse grid before the picture's first one (pass.ts: grid). */
uniform vec2 size, range, sunTo, heights, lead;
uniform vec3 map;
in vec2 uv;
out vec4 color;
void main() {
  vec2 a = across(uv * size - lead);
  vec2 c;
  float l;
  bool side = !lands(a, range.y, c, l);
  color = vec4(0.);
  if (side) return;
  float sum = a.y - l * LEVEL / SY;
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

/** The mist of the morning, r: how thick. It lies on the water and in the hollows, and drifts. Drawn small: it is soft. */
export const MIST = (levelPx: number): string => `${LAND.replace("LEVEL_PX", String(levelPx))}
uniform sampler2D wide;
uniform vec2 size, range, lead;
uniform float middle, time;
in vec2 uv;
out vec4 color;
${NOISE}
void main() {
  vec2 a = across(uv * size - lead), c;
  float l;
  lands(a, range.y, c, l);
  float sum = a.y - l * LEVEL / SY;
  vec2 p = vec2(sum + a.x, sum - a.x) * .5;
  float around = 0., wet = 0.;
  for (int i = 0; i < 10; i++) {
    float an = float(i) * 2.4;
    vec4 t = texture(wide, (p + vec2(cos(an), sin(an)) * (1. + float(i) * .7)) / ${SIDE}.);
    around += t.r, wet += t.g;
  }
  float hollow = around * 25.5 - ${DEEP}. - l;
  float thick = .3 + clamp(hollow * .3, -.2, .5) + wet * .07 - clamp((l - middle) * .05, -.25, .3);
  float drift = noise(p * .22 + time * vec2(.05, -.03)) * .6 + noise(p * .6 - time * vec2(.03, .06)) * .4;
  color = vec4(clamp(thick * smoothstep(.22, .72, drift) * 1.7, 0., 1.), 0., 0., 1.);
}`;

/**
 * The grass: a carpet of blades close to one another, the near ones over the far ones, that bend with the gusts and are
 * crushed one by one where someone stepped (trail.ts). It only darkens or lights the green already there, so it goes
 * with each season and each drawing. `u`: px at zoom 1 times how fine the blades are, down is +; in pixel art, px of the
 * canvas times GRAIN. `per`: of these px for one at zoom 1.
 */
const GRASS = `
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

/** What FINAL changed, made half as large, laid on the scene: its own px stay sharp. */
export const ADD = `
uniform sampler2D scene;
uniform sampler2D change;
uniform vec4 halfGrid;
in vec2 uv;
out vec4 color;
void main() {
  vec2 at = uv * vec2(textureSize(scene, 0));
  vec4 to = texture(change, (at + halfGrid.zw) / halfGrid.xy);
  color = vec4(texelFetch(scene, ivec2(at), 0).rgb * (1. - to.a) + (to.rgb - .5) * 2., 1.);
}`;

export const FINAL = (levelPx: number): string => `${LAND.replace("LEVEL_PX", String(levelPx))}
uniform sampler2D scene;
uniform sampler2D guide;
uniform sampler2D things;
uniform sampler2D soft;
uniform sampler2D keep;
uniform sampler2D thrown;
uniform sampler2D haze;
uniform sampler2D lamps;
/** Of the shadows, and of the soft pictures: the px they span, and those before the first one. */
uniform vec4 castGrid, softGrid, guideGrid;
vec2 onGrid(vec2 uv, vec4 grid) { return (uv * vec2(textureSize(scene, 0)) + grid.zw) / grid.xy; }
/** What the land says at this place of the picture. */
vec4 guided(vec2 uv) {
  ivec2 cards = textureSize(guide, 0);
  return texelFetch(guide, clamp(ivec2(onGrid(uv, guideGrid) * vec2(cards)), ivec2(0), cards - 1), 0);
}
/** lit: the lamps shine; moon: its light on what the lamps leave dark. */
uniform vec2 lampScale, lampLead;
uniform float lit, moon;
/** Half as large: the px it spans and those before the first one, as castGrid; else 0. */
uniform vec4 halfGrid;
uniform float sun, time, colour, contrast, vignette, relief, water, glow, clouds, rays, pixel;
/** The wind in the trees; the mist; how wet the ground is, how hard it rains, 1: the pools show what stands. */
uniform float wind, mist, wetness, rain, mirror, flowers;
/** 1: a small picture, enlarged on the page. */
uniform float coarse;
/** The fires: x, y, how wide (px of the canvas), how hot; and how many. */
uniform vec4 heat[${HEATS}];
uniform float heats;
uniform vec3 dark, light, shade, sky, ray, ambient;
in vec2 uv;
out vec4 color;

float luma(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
${NOISE}
/** Short dashes of light that come and go, one at most in a cell. */
float glints(vec2 q, float speed, float few) {
  vec2 i = floor(q), f = fract(q) - .5;
  float h = hash(i), on = smoothstep(few, 1., sin(time * speed + h * 40.));
  f.x += (fract(h * 17.) - .5) * .4;
  f.y += (fract(h * 31.) - .5) * .5;
  return step(abs(f.x), .34 * on) * step(abs(f.y), .09 * on);
}
/** The gust of wind on the land, 0 to 1: a wide front that crosses it, the same for the grass and the trees. */
float gustAt(vec2 on, float t) { return smoothstep(.45, .8, noise(vec2(on.x * .32 - t * .42, on.y * .2 + 7.))); }
${GRASS}

/** Where the player is: x, y, half as wide, half as high (px of the canvas). His tunic is green, but duller than a tree: the wind would twist it. */
uniform vec4 body;
float dull = 9.;
/** Is it a leaf? A house is not green, or not that green. */
bool leaf(vec4 t) { return t.a > .5 && t.g > t.r * 1.06 && t.g > t.b * 1.12 && min(t.r, t.b) < t.g * dull; }
/** Is it of a crown: a leaf, or the dark line around the leaves? One px is 1 / size. */
bool crown(vec4 t, vec2 at, vec2 size) {
  vec2 off = abs(at * size - body.xy);
  dull = off.x < body.z && off.y < body.w ? .5 : 9.;
  if (leaf(t)) return true;
  // the edge of the line is half seen
  if (t.a < .03 || max(t.r, max(t.g, t.b)) > .34) return false;
  vec2 d = max(1., 1.8 * view.z) / size;
  return leaf(texture(things, at + vec2(d.x, 0.))) || leaf(texture(things, at - vec2(d.x, 0.))) || leaf(texture(things, at + vec2(0., d.y))) || leaf(texture(things, at - vec2(0., d.y)));
}
/** Px the crowns are pushed by here. */
vec2 swayed(vec2 on, vec2 w, float t) {
  float gust = gustAt(on, t);
  // px as large as the leaves: a crown leans as a whole, slowly; its shiver would only sparkle
  if (coarse > .5) return vec2(wind * (.7 * sin(t * .8 + on.x * .5 + on.y * .3) + gust * 1.6), 0.);
  float shiver = noise(w * .13 + vec2(t * 1.9, -t * 1.3)) - .5;
  return wind * vec2(.8 * sin(t * 1.15 + on.x * .8 + on.y * .5) + gust * (2.3 + sin(t * 3.1 + on.x * 2.)) + shiver * (1. + 3. * gust), shiver * (.6 + 1.6 * gust));
}
/** Px the hot air moves the picture by; px: of the canvas. */
vec2 shimmer(vec2 px, float t) {
  vec2 o = vec2(0.);
  for (int i = 0; i < int(heats); i++) {
    vec4 h = heat[i];
    float up = (h.y - px.y) / h.z, wide = abs(px.x - h.x) / (h.z * (.55 + .12 * up));
    if (up < -.1 || up > 5. || wide > 1.) continue;
    float force = h.w * smoothstep(-.1, .5, up) * (1. - smoothstep(2., 5., up)) * (1. - wide * wide), v = px.y / view.z;
    o += force * vec2(sin(v * .42 + t * 7.) + .6 * sin(v * .23 + t * 4.3 + 2.), .5 * sin(v * .31 + t * 5.6));
  }
  return o;
}
/** A flower of the meadow at w (px at zoom 1), a: is there one. They stand in patches and nod with the wind. */
vec4 flower(vec2 w, vec2 on, float t) {
  float patch_ = noise(on * .55 + 21.) * .7 + noise(on * 1.9 + 3.) * .3;
  const vec2 CASE = vec2(13., 9.);
  vec2 cell = floor(w / CASE);
  float h = hash(cell + 71.), h2 = fract(h * 91.3), h3 = fract(h * 37.7);
  // thick in the patches, a few everywhere else
  if (h > flowers * (.045 + .6 * smoothstep(.5, .68, patch_))) return vec4(0.);
  vec2 d = w - (cell + vec2(.3 + .4 * h2, .35 + .3 * h3)) * CASE;
  d.x -= wind * (gustAt(on, t) * 1.6 + .5 * sin(t * 1.4 + h2 * 9.));
  // one colour is at home in each part of the meadow, with a few strangers
  float kind = fract(noise(on * .23 + 50.) * 2.2 + step(.8, h2) * .37);
  vec3 petal = kind < .3 ? vec3(1., .98, .93) : kind < .55 ? vec3(1., .85, .3) : kind < .78 ? vec3(.95, .55, .74) : vec3(.68, .6, .97);
  d.y *= 1.35;
  float r = length(d), size = 2.1 + .7 * h3;
  if (pixel > .5) return vec4(petal, step(r, size * .85));
  float an = atan(d.y, d.x), edge = size * (.74 + .26 * cos(an * 5. + h2 * 6.));
  vec3 c = mix(petal * (.86 + .14 * r / size), vec3(.93, .62, .13), smoothstep(.95, .6, r));
  return vec4(c, smoothstep(edge + .45, edge - .25, r));
}
/** What road lies on this tile of lawn, as land.ts says it: 0 none, 1 beaten earth, 2 laid by hand. */
float way(vec4 g) { return g.a > .98 || g.a < .9 ? 0. : g.a > .94 ? 1. : 2.; }
bool leafy(vec3 d) { return d.g > max(d.r, d.b) * 1.04; }
/** Pixel art: two tiles of a road leave a thread of lawn between them; it takes the colour beside it. c: what is drawn there. */
vec3 joined(vec2 at, vec3 c, vec2 size) {
  if (!leafy(c)) return c;
  for (float k = 0.; k < 4.; k++) {
    vec2 to = (k < 2. ? vec2(2., 3.) : vec2(3., 5.)) * vec2(mod(k, 2.) * 2. - 1., 1.) / size;
    vec3 one = texture(scene, at + to).rgb, two = texture(scene, at - to).rgb;
    if (!leafy(one) && !leafy(two)) return one;
  }
  return c;
}
/** The ground of a path, not of a lawn nor of a pavement. */
bool earthy(vec3 d) { return d.r > d.g * 1.1 && d.g > d.b * 1.15 && d.r > .3; }
/** Rounded stones close to one another. x: how far the joint is, y: a number of the stone's own, z: how high in it. */
vec3 stones(vec2 q) {
  vec2 i = floor(q), f = q - i;
  float a1 = 9., a2 = 9., own = 0., up = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y);
    float h = hash(i + o + 31.);
    vec2 d = o + vec2(.2 + .6 * h, .2 + .6 * fract(h * 57.3)) - f;
    float r = dot(d, d);
    if (r < a1) a2 = a1, a1 = r, own = fract(h * 113.7), up = d.y;
    else if (r < a2) a2 = r;
  }
  return vec3(sqrt(a2) - sqrt(a1), own, up);
}
/** The bare side of a high step, w: px at zoom 1 along it and under its top; under: levels under the lawn that hangs; deep: levels under its top. */
vec3 cliff(vec2 w, float under, float deep) {
  // the earth lies over the rock; its line goes up and down
  float line = 1.9 + 1.5 * noise(vec2(w.x * .035, 8.)) + .3 * noise(vec2(w.x * .2, 2.));
  bool low = deep > line;
  vec3 s = stones(low ? w / vec2(30., 19.) + .35 * (noise(w * .07) - .5) : w / vec2(15., 11.));
  float joint = pixel > .5 ? step(.1, s.x) : smoothstep(.03, .14, s.x);
  if (low) {
    if (pixel > .5) return s.x < .06 ? vec3(.376, .365, .349) : s.y < .5 ? vec3(.451, .435, .408) : vec3(.533, .514, .471);
    // large blocks near to one another in tone, lit from above, their joints soft
    vec3 rock = mix(vec3(.52, .49, .45), vec3(.59, .56, .50), s.y);
    rock *= 1. + .16 * smoothstep(.0, .5, s.z) - .12 * smoothstep(0., -.5, s.z);
    rock *= 1. + .12 * (noise(w * vec2(.05, .22)) - .5);
    return rock * mix(.72, 1., smoothstep(.0, .16, s.x)) * (1. - .22 * smoothstep(.4, 0., deep - line)) * mix(1.04, .84, smoothstep(2., 9., deep));
  }
  // beds of earth, a few stones held in it, a few roots under the lawn
  float bed = noise(vec2(w.x * .03, w.y * .16)) * .7 + noise(w * vec2(.12, .3)) * .3;
  vec3 earth = pixel > .5 ? (bed > .52 ? vec3(.576, .416, .267) : vec3(.498, .373, .251)) : mix(vec3(.47, .33, .21), vec3(.62, .45, .29), smoothstep(.36, .62, bed));
  if (s.y > .8 && s.x > .22) earth = pixel > .5 ? vec3(.62, .55, .42) : mix(earth * .7, vec3(.66, .59, .49) * (1. + .2 * s.z), smoothstep(.22, .32, s.x));
  float lane = w.x / 11., n = floor(lane), h = hash(vec2(n, 77.)), long_ = .3 + 1. * fract(h * 31.);
  float off = abs(fract(lane) - .5 - .2 * sin(under * 5. + h * 20.)) * 11., thin = 1.1 * (1. - under / long_);
  if (h < .42 && under < long_) earth = mix(earth, vec3(.33, .23, .15), pixel > .5 ? step(off, max(.6, thin)) : smoothstep(thin + .5, thin - .3, off));
  return earth;
}
/** One px of four by four, lit in turn: a soft thing in few tones. */
float bayer(ivec2 p) {
  ivec2 q = p & 3, h = q & 1, o = q >> 1;
  return (float(((h.x ^ h.y) << 3) | (h.y << 2) | ((o.x ^ o.y) << 1) | o.y) + .5) / 16.;
}

void main() {
  vec2 size = vec2(textureSize(scene, 0));
  // grain: the same px, counted on the land, so that it does not slide on it
  vec2 uv = halfGrid.x > 0. ? clamp((uv * halfGrid.xy - halfGrid.zw) / size, vec2(0.), vec2(1.)) : uv;
  ivec2 at = min(ivec2(uv * size), ivec2(size) - 1), grain = at - ivec2(floor(view.xy + .5));
  vec2 a = across(uv * size), p = vec2(a.y + a.x, a.y - a.x) * .5, from = uv;
  // in pixel art things move by whole px, a few times a second
  float beat = pixel > .5 ? floor(time * 8.) / 8. : time;
  vec4 stand = texture(things, uv);
  vec4 s = texture(soft, onGrid(uv, softGrid));
  // open ground, far from any crown, is left alone
  if (wind * view.z > .15 && stand.a + s.a > .01) {
    vec2 off = swayed(p, vec2(a.x * SX, -a.y * SY), beat) * view.z;
    if (pixel > .5) off = floor(off + .5);
    // the crown goes over what is beside it; where it was, the ground beside comes. A trunk stays
    if (off != vec2(0.)) {
      vec2 to = uv - off / size;
      vec4 other = texture(things, to);
      if (other.a < .5 ? crown(stand, uv, size) : crown(other, to, size)) from = to, stand = other;
    }
  }
  if (heats > 0.) {
    vec2 off = shimmer(uv * size, beat) * min(3., view.z * 2.2);
    if (pixel > .5) off = floor(off + .5);
    if (abs(off.x) + abs(off.y) > .01) from += off / size, stand = texture(things, from);
  }
  float instead = from == uv ? 0. : 1.;
  vec3 plain = texelFetch(scene, at, 0).rgb, c = from == uv ? plain : texture(scene, from).rgb;
  vec4 g = guided(uv);
  // the light that falls here: the night, or a lamp
  vec3 here = lit > 0. ? clamp(texture(lamps, (uv + lampLead) * lampScale).rgb, vec3(.2), vec3(1.)) : ambient;
  // ---- the edge of a path: the lawn bites it here and there
  bool lawn = g.r < .02 && g.a > .9 && stand.a < .05, trod = false;
  // most of the land has no path near: four looks around say so
  float own_ = way(g), roads = lawn ? own_ : 0.;
  if (lawn && own_ < .5) for (float k = 0.; k < 4.; k++) {
    vec2 to = uv + vec2(k < 2. ? 8. : -8., mod(k, 2.) < .5 ? 8. : -8.) * view.z / size;
    vec4 g2 = guided(to);
    if (g2.r < .02) roads = max(roads, step(.5, way(g2)) * step(way(g2), 1.5));
  }
  if (pixel > .5 && own_ > .5 && lawn) c = joined(uv, c, size);
  // only beaten earth is soft: what was laid by hand keeps its lines
  if (roads > .5 && roads < 1.5 && relief > .01 && view.z > (pixel > .5 ? .2 : .45)) {
    vec2 w = vec2(a.x * SX, -a.y * SY);
    vec2 off = (vec2(noise(w * .11), noise(w * .11 + 40.)) - .5) * vec2(13., 8.) + vec2(0., (noise(vec2(w.x * .62, floor(w.y / 9.))) - .5) * 6.);
    off *= view.z;
    if (pixel > .5) off = floor(off + .5);
    vec2 to = uv + off / size;
    vec4 g2 = guided(to);
    if (g2.r < .02 && g2.a > .9 && way(g2) < 1.5 && texture(things, to).a < .02) {
      vec3 other = texture(scene, to).rgb;
      if (pixel > .5 && way(g2) > .5) other = joined(to, other, size);
      if (earthy(c / here) || earthy(other / here)) c = other, instead = 1.;
    }
    vec3 d = c / here;
    trod = earthy(d);
    if (trod) {
      instead = 1.;
      // beaten earth: its drawn lines nearly go, it is paler where feet went; pebbles
      c = mix(c, (pixel > .5 ? vec3(.78, .612, .447) : vec3(.82, .635, .41)) * here, pixel > .5 ? 1. : .82);
      if (grass > .01 && pixel < .5) c *= 1. + .13 * smoothstep(0., 1., stepped(p, .5).x);
      vec2 q = w / vec2(15., 10.), cell = floor(q);
      float h = hash(cell + 5.), r = length((q - cell - vec2(.3 + .4 * fract(h * 17.), .35 + .3 * fract(h * 41.))) * vec2(15., 14.)), wide = 1.3 + 1.3 * fract(h * 97.);
      if (pixel < .5) c *= 1. + .2 * (noise(p * 1.4) - .5) + .1 * (noise(w * vec2(.12, .3)) - .5);
      else if (noise(w * vec2(.09, .16)) > .8) c = vec3(.714, .588, .4) * here;
      if (h < .2) c = mix(mix(c, c * .72, smoothstep(wide + 1.3, wide + .3, r)), vec3(.80, .74, .64) * (.86 + .28 * fract(h * 211.)) * here, pixel > .5 ? step(r, wide) : smoothstep(wide + .3, wide - .3, r));
    }
  }
  // the side of a step: how far under its top and over its foot; then it is as the ground for the rest
  float wall = step(.02, g.r) * step(g.r, .045), falls = wall * step(7.5, g.r * 255.), looks = mod(floor(g.r * 255. + .5), 2.);
  vec2 at_ = vec2(g.g + g.b / 255., g.a) * ${DEEPEST}.;
  // a step is of whole levels
  float high = floor(at_.x + at_.y + .5);
  at_.y = max(0., high - at_.x);
  if (wall > .5) g = vec4(.03, .06, .5, 0.);
  float thing = stand.a, ground = 1. - thing;

  // seen from far, the small things would only be noise
  float fine = clamp((view.z - .15) / .75, .2, 1.);

  // ---- the water: only where its own blue is seen, not on a bridge nor a boat
  vec3 day = c / here, white_ = mix(vec3(.92, .98, 1.) * luma(here), vec3(.60, .74, .98), moon * .5 * (1. - pixel));
  float wet = step(.05, g.r) * ground * smoothstep(.12, .24, (day.b - day.r) / max(.05, max(day.b, day.g)));
  if (wet * water > .01) {
    float bank = (g.r - .1) / .9, lum = luma(ambient);
    // clear at the bank, where its sand is seen, then deeper and deeper. The marks of the drawing stay on it
    float depth = bank * .3 + smoothstep(.4, .97, g.a) * .7 + (noise(p * .7) - .5) * .16 * smoothstep(0., .4, bank);
    const vec3 MIDDLE = vec3(.247, .576, .776);
    vec3 tint;
    if (pixel > .5) {
      float d = depth + (bayer(grain) - .5) * .07;
      // the night of pixel art comes after: blues that it makes deep, not bright
      if (bayer(grain) < moon) tint = d < .3 ? MIDDLE : vec3(.2, .502, .706);
      else tint = d < .13 ? vec3(.455, .718, .761) : d < .34 ? vec3(.31, .612, .686) : d < .86 ? MIDDLE : vec3(.2, .502, .706);
    } else {
      tint = mix(vec3(.33, .77, .80), MIDDLE, smoothstep(.12, .52, depth));
      tint = mix(tint, vec3(.80, .82, .62), .5 * smoothstep(.26, .0, depth));
      tint = mix(tint, vec3(.13, .40, .66), smoothstep(.6, 1., depth) * .85);
    }
    c = mix(c, tint * day / MIDDLE * here, wet * min(1., water));
    float swell = noise(vec2(a.x * .55 + time * .1, a.y * 1.3 - time * .16)) + .5 * noise(vec2(a.x * 1.3 - time * .17, a.y * 2.9));
    c += sky * lum * wet * water * (.025 + .06 * smoothstep(.72, .8, swell) * fine);
    c *= 1. - wet * water * fine * .07 * smoothstep(.62, .54, swell);
    // the foam lies at the bank and breathes; a thin line comes to it
    float breath = .5 + .5 * sin(time * .9 + noise(p * .8) * 9.);
    float lip = noise(p * 5.) * .06, foam = step(bank, .05 + .06 * breath + lip);
    float line = fract(.1 * time + noise(p * .35) * 2.), way = mix(.5, .12, line);
    foam = max(foam, .55 * step(abs(bank - way - lip), .016) * sin(line * 3.1416));
    c = mix(c, white_, wet * min(1., water) * foam * .72);
    float spark = glints(vec2(a.x * 1.5, a.y * 3.4), 1.1, .86) + glints(vec2(a.x * 2.3 + 7.3, a.y * 4.6 + 2.1), .8, .92) * .7;
    c += wet * water * fine * spark * step(.2, bank) * mix(sky, vec3(1.), .5) * lum * lum * .5;
  }

  // ---- the sides of the steps: few clean shapes, the same from one tile to the next
  float dusk_ = 1.;
  float fall = falls * ground * smoothstep(.1, .22, (day.b - day.r) / max(.05, max(day.b, day.g)));
  if (fall * water > .01) {
    float lum = luma(ambient), t = pixel > .5 ? beat : time, deep = at_.x / max(1., high), few = smoothstep(.8, 3., high);
    // a smooth curtain, lighter at its top; the two ways it looks near to one another
    vec3 sheet = mix(vec3(.3, .63, .88), vec3(.17, .47, .74), deep) * (looks > .5 ? 1.03 : .92);
    // two blues of the water itself: another one would turn mauve in so few colours
    if (pixel > .5) sheet = looks > .5 && deep < .5 ? vec3(.247, .576, .776) : vec3(.2, .502, .706);
    // wide folds that stand still
    float fold = noise(vec2(a.x * 2.6, 4.));
    sheet *= 1. + (1. - pixel) * .16 * (fold - .5);
    // here and there a long drop slides down, with round ends
    float lane = a.x * 7., n = floor(lane), h = hash(vec2(n, 9.)), way = (at_.x * .3 - t * (.55 + .3 * h)) + h * 7., cut_ = fract(way);
    float drop_ = step(h, .5) * step(.35, hash(vec2(n, floor(way)))) * smoothstep(.0, .12, cut_) * smoothstep(.62, .4, cut_);
    drop_ *= pixel > .5 ? step(abs(fract(lane) - .5), .3) : smoothstep(.36, .16, abs(fract(lane) - .5) / max(.3, drop_));
    drop_ = pixel > .5 ? step(.5, drop_) : drop_;
    // a thin bright lip, and round foam at the foot that swells
    float lip = smoothstep(.2, pixel > .5 ? .19 : .1, at_.x), swell = .5 + .5 * sin(a.x * 9. + t * 1.7) * sin(a.x * 4.3 - t * 1.1);
    float froth = mix(.1 + .1 * swell, .22 + .4 * swell, few), boil = smoothstep(froth + (pixel > .5 ? .01 : .07), froth, at_.y);
    vec3 done = mix(sheet * here, white_, max(boil * mix(.6, .92, few), max(lip * mix(.35, .75, few), drop_ * .42 * few)));
    c = mix(c, done, fall * min(1., water));
  } else if (wall > .5 && ground > .5 && relief > .01) {
    // earth, sand, stone and grass: the light fades to the foot
    float down = smoothstep(0., 1., at_.x / max(1., high)), foot_ = smoothstep(min(1.2, high * .5), 0., at_.y);
    if (pixel > .5) down = floor(down * 2.99) / 2., foot_ = step(.55, foot_);
    dusk_ = mix(1.04, looks > .5 ? .9 : .94, down) * (1. - .14 * foot_);
    c *= dusk_;
  }

  // ---- the grass
  float green = max(g.a, wall * (1. - falls)) * step(.5, ground) * step(g.r, .035) * smoothstep(.0, .06, (day.g - max(day.r, day.b)) / max(.05, day.g));
  if (green > .01 && (grass > .01 || wall > .5)) {
    vec2 w = vec2(a.x * SX, -a.y * SY);
    vec3 tone = wall > .5 || grass < .01 ? vec3(1.) : pixel > .5 ? carpet((floor(w * view.z) + .5) * GRAIN, GRAIN * view.z, floor(time * 6.) / 6., 0.) : carpet(w * FINER, FINER, time, 1.1 * FINER / view.z);
    c *= 1. + (tone - 1.) * green * grass;
    if (wall > .5) {
      // the lawn hangs over the edge in clear tufts, with their shade under them; the side itself stays plain
      float lane = a.x * 5.2, n = floor(lane), mid = abs(fract(lane) - .5) * 2., most = min(1., high * .55);
      float hang = most * (.42 + .5 * hash(vec2(n, 3.))) * (1. - (.45 + .5 * hash(vec2(n, 7.))) * mid * mid), soft_ = pixel > .5 ? .01 : .06;
      float over = smoothstep(hang + soft_, hang - soft_, at_.x), under = smoothstep(hang + .3 * most, hang, at_.x) * (1. - over);
      if (pixel > .5) under = step(.35, under);
      // the two ways it looks near to one another
      c *= mix(1., looks > .5 ? .98 : 1.05, green);
      c *= 1. + green * (over * (pixel > .5 ? .1 : .2 - .1 * at_.x / max(.2, hang)) - .17 * under);
      // a high side is bare under it: earth, then rock, and the lawn below climbs a little
      if (high > 1.5) {
        vec2 q = vec2(a.x * SX, at_.x * LEVEL);
        vec3 bare = cliff(q, at_.x - hang, at_.x) * here * dusk_ * (looks > .5 ? .86 : 1.);
        bare *= 1. - .3 * under;
        float blades = .16 + .34 * abs(fract(a.x * 7.3 + hash(vec2(floor(a.x * 7.3), 5.)) * .3) - .5) * 2. * hash(vec2(floor(a.x * 7.3), 8.));
        float naked = (1. - over) * (pixel > .5 ? step(blades, at_.y) : smoothstep(blades - .05, blades + .05, at_.y));
        c = mix(c, bare, naked * green * min(1., relief * 1.6));
        instead = max(instead, step(.5, naked * green));
      }
      // on it a few tufts hold, each apart
      vec2 q = vec2(a.x * 1.5 + 40., at_.x / 1.7), cell = floor(q);
      float h = hash(cell + looks * 17.);
      if (high > 1.8 && h < .22 && at_.x > 1.1 && at_.y > .7) {
        vec2 d = (q - cell - vec2(.3 + .4 * fract(h * 71.), .35 + .3 * fract(h * 133.))) * vec2(21.3, 22.1);
        float blade = 0.;
        for (float i = -1.; i <= 1.; i++) {
          float long_ = i == 0. ? 7. : 4.6, up = clamp(-d.y / long_, 0., 1.);
          blade = max(blade, smoothstep(1.5, pixel > .5 ? 1.4 : .7, length(vec2(d.x - i * (2.6 + 1.6 * up), d.y + up * long_)) + up * .5));
        }
        c = mix(c, vec3(.36, .55, .22) * here * dusk_, blade * green);
      }
    } else if (flowers > .01) {
      vec4 f = flower(vec2(a.x * SX, -a.y * SY), p, time);
      c = mix(c, f.rgb * here, f.a * step(.35, g.a) * min(1., grass * 1.4));
    }
  }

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
  // a blue or a violet light would only be green on the grass: near it, its colour takes the place of the ground's
  if (lit > 0. && pixel < .5) {
    vec3 more = here - ambient, own = here * here;
    float close_ = clamp(max(more.r, max(more.g, more.b)) / max(.05, 1. - min(ambient.r, ambient.g)), 0., 1.);
    c = mix(c, luma(c) * own / max(.001, max(own.r, max(own.g, own.b))) * 1.4, .7 * smoothstep(.05, .7, close_) * smoothstep(.06, .32, here.b - here.r));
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
    if (pixel > .5) thick = floor(thick * 5. + bayer(grain)) / 5.;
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
