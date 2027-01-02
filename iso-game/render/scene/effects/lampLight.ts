/** Lamp light on the graphics card, with shadows from the map of the tops. Pixel art: nightPass.ts. */
import { CEIL, KNEE } from "@iso-engine/asset/pixelNight.ts";
import { HALO, keptOf, LAMP_POWER, PALE, PANE } from "./lampPower.ts";
import { WAYS } from "@iso-engine/asset/lightMask.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { type Faces, LEVEL_STEPS, type Tops } from "../light/lightFaces.ts";
import { context, Program, Target, texture, TopsTexture, uploadNothing } from "./glKit.ts";

export interface Lamp {
  x: number;
  y: number;
  rx: number;
  ry: number;
  at: readonly [number, number, number];
  r: number;
  /** 0..1 each; pixel art takes the nearest light it knows (pixelNight.ts: TONES). */
  rgb?: readonly [number, number, number];
  /** It shines one way: that way, how much wider it gets at each tile, the level of the ground under it, what it may light (px of the scene: left, top, right, bottom). */
  beam?: { dx: number; dy: number; spread: number; low: number; box: readonly [number, number, number, number] };
}
export interface LampScene {
  ox: number;
  oy: number;
  zoom: number;
  lamps: readonly Lamp[];
}
/** The light of the night without a lamp, 0..1 each, and how strong the lamps are. */
export interface Soft {
  dark: readonly [number, number, number];
  strength: number;
}

/** Px above a lamp that what stands before it may be lit at, and below it (zoom 1); the light dies over `FADE` of them, or a line is seen. */
const ABOVE = 220, BELOW = 140, FADE = 50;
/** Of the light of a lamp: what a building before it takes whatever it faces, and what a shadow takes away (in pixel art, else). */
const GLOW = 0.55, SHADE = 0.85, SOFT_SHADE = 0.92;
/** A shadow is as long as its thing is tall: tiles, and tiles for each level. */
const REACH = 1, REACH_LEVEL = 0.6;
/** Levels over its ground a lamp throws the shadow of a crown from. */
const CROWN_LAMP = 9;
const f = (v: number) => v.toFixed(4);

/** Where a px of the scene is on the land, and whether a hill hides it (with uniforms origin, zoom, map, heights, levels). */
const HILLS = `
vec2 place(vec2 at, float z) {
  float across = (at.x - origin.x) / (${f(SX)} * zoom), deep = ((origin.y - at.y) / zoom - z * ${f(LEVEL_PX)}) / ${f(SY)};
  return vec2(deep + across, deep - across) / 2.;
}
/** Is this point of a thing behind a hill? Towards the eye, its line rises two tiles' steps for each tile. */
bool behind(vec2 from, float z) {
  if (map.z <= 0.) return false;
  for (int i = 1; i <= 16; i++) {
    float s = float(i) * .5;
    vec2 on = floor(from - s - map.xy);
    if (on.x < 0. || on.y < 0. || on.x >= map.z || on.y >= map.z) return false;
    if (heights.x + texelFetch(levels, ivec2(on), 0).r > z + .5 + s * ${f(2 * SY / LEVEL_PX)}) return true;
  }
  return false;
}
`;

const LAMP = `
uniform highp sampler2D faces, tops, feet, levels;
uniform vec2 origin, size, lead;
uniform float zoom, radius, px, squash, soft, wide, power, tint;
uniform vec3 lamp, color, dark;
// a beam: its way, how much wider at each tile (0: a lamp that shines all round); the level of the ground under it
uniform vec3 beam;
uniform float low;
// the top and the bottom of what this lamp is drawn in, px of the scene; what a built px and a round one keep of its colour
uniform vec2 span, kept;
// the corner of the map of the tops, its side in tiles (0: none); its level, its highest
uniform vec3 map;
uniform vec2 heights;
in vec2 uv;
out vec4 light;

// lamps do not add up: at each place the strongest one, and never more than the ceiling of pixelNight.ts
vec4 shine(float lit, int way) {
  // the second pass of an orange lamp: what it keeps of the light already there, whoever gave it
  if (tint > .5) {
    return vec4(1. - mix(vec3(1.), color, smoothstep(0., .9, lit)), 1.);
  }
  if (soft < .5) return vec4(1. - color * lit, 1.);
  // off the ground, the colour is paler at the same brightness
  vec3 hue = color;
  if (way > 0) {
    float most_ = max(color.r, max(color.g, color.b));
    hue = mix(vec3(mix(dot(color, vec3(.3, .59, .11)), most_, .5)), color, way == ${WAYS.round} ? kept.y : kept.x);
  }
  vec3 v = hue * lit * power + dark * (1. - lit * lit * power);
  float most = max(v.r, max(v.g, v.b)), knee = max(${f(KNEE)}, max(dark.r, max(dark.g, dark.b))), ceil_ = max(${f(CEIL)}, knee);
  if (most > knee) v *= (knee + (ceil_ - knee) * (most - knee) / max(most - knee + ceil_ - knee, .0001)) / most;
  return vec4(v, 1.);
}
// strong by the lamp, then a long weak tail that dies flat: no edge to see
float inside(float y) {
  return smoothstep(0., ${FADE}. * zoom, y - span.x) * smoothstep(0., ${FADE}. * zoom, span.y - y);
}
float fall(float d) {
  float near = max(0., 1. - d * d);
  return near * near * near / (1. + (soft < .5 ? 9. : 5.) * d * d);
}
${HILLS}/** How much of the lamp is hidden from here. own: a px of a tree, whose crown must not hide the lamp from itself. */
float hidden(vec2 from, float z, bool own) {
  vec2 way = lamp.xy - from;
  float far = length(way), end = min(far - .7, ${f(REACH)} + (heights.y - z) * ${f(REACH_LEVEL)}), most = 0.;
  for (int i = 0; i < 48; i++) {
    float t = .35 + float(i) * .2;
    if (t >= end || most >= 1.) break;
    vec2 on = (from + way * t / far - map.xy) / map.z;
    if (on.x < 0. || on.y < 0. || on.x > 1. || on.y > 1.) break;
    vec2 seen = texture(tops, on).rg;
    if (seen.g < .02) { own = false; continue; }
    if (own && t < 1.3) continue;
    // the light of a low lamp goes under a crown: its shadow is thrown all the same, but on the side of the lamp
    // between a thing and the ground beside it: its edge is smooth
    // a crown is lit from as high as a street lamp, or the light would always pass under it
    float top = seen.r + heights.x * seen.g + z * (1. - seen.g), foot = texture(feet, on).r / seen.g + heights.x;
    float ray = mix(z, lamp.z + mix(beam.z > 0. ? .6 : 3., ${f(CROWN_LAMP)}, smoothstep(.5, 2., foot - z)), t / far), up = top - ray;
    if (up <= .3) continue;
    most = max(most, min(1., up) * smoothstep(.3, .6, up) * max(smoothstep(-.5, .1, ray - foot), .85 * smoothstep(.5, 1.5, foot - z) * smoothstep(.35, .9, t)) * smoothstep(.2, .7, seen.g) * clamp((1. - t / (${f(REACH)} + (top - z) * ${f(REACH_LEVEL)})) * 2.2, 0., 1.));
  }
  return most;
}
/** What a beam gives here: on the ground and the walls it reaches, and in the air between them and the eye. */
float beamed(vec2 at, vec2 centre, int way, float z) {
  if (way == 0) {
    z = low;
    if (map.z > 0.) for (int i = 0; i < 3; i++) z = heights.x + texelFetch(levels, ivec2(floor(place(at, z) - map.xy)), 0).r;
  }
  vec2 from = place(at, z), off = from - lamp.xy, across = vec2(-beam.y, beam.x);
  float go = dot(off, beam.xy), wide_ = .2 + max(go, 0.) * beam.z, lit = 0.;
  if (go > 0. && go < radius) {
    // the higher the lamp, the farther its light meets the ground
    lit = (1. - smoothstep(.35, 1., abs(dot(off, across)) / wide_)) * pow(1. - go / radius, .8) * smoothstep(-.2, .4 + .2 * max(0., lamp.z - z), go);
    lit *= 1. - smoothstep(.8, 1.5, (z - lamp.z) / (3. * wide_));
    vec2 to = -off / max(length(off), .001);
    if (way == ${WAYS.left} || way == ${WAYS.roofLeft}) lit *= clamp(.3 - to.x, .1, 1.);
    else if (way == ${WAYS.right} || way == ${WAYS.roofRight}) lit *= clamp(.3 - to.y, .1, 1.);
    else if (way == ${WAYS.round}) lit *= mix(1., .06, smoothstep(-.35, .75, to.x + to.y));
    if (map.z > 0. && lit > .02) lit *= 1. - ${f(SOFT_SHADE)} * hidden(from, z, way == ${WAYS.round});
  }
  // the air: from what is seen here up to the eye
  float top = lamp.z + 2., haze = 0.;
  if (z < top) {
    for (int i = 0; i < 8; i++) {
      float h = mix(z, top, (float(i) + .5) / 8.);
      vec2 q = place(at, h) - lamp.xy;
      float g = dot(q, beam.xy), s = dot(q, across), up = (h - lamp.z + g * .15) / 3., w = .07 + g * beam.z * .55;
      if (g > 0. && g < radius) haze += exp(-(s * s + up * up) / (w * w)) * pow(1. - g / radius, 1.6) / (w + .25);
    }
    haze *= (top - z) / 24. * 1.15;
  }
  // the lamp itself, when it looks our way
  vec2 near = (at - centre) / (6. * zoom);
  float glass = exp(-dot(near, near)) * (1. - smoothstep(-.1, .6, beam.x + beam.y));
  return min(1., (max(lit, glass) + haze) * (soft < .5 ? 1.2 : 1.));
}
void main() {
  ivec2 p = ivec2(uv * size);
  vec3 face = floor(texelFetch(faces, p, 0).rgb * 255. + .5);
  // (a lit window is a wall all the same)
  int way = int(face.r) & 7;
  vec2 at = (vec2(p) + .5) * px - lead;
  float z = way == 0 ? lamp.z : (face.g * 256. + face.b) / ${f(LEVEL_STEPS)};
  if (way > 0 && behind(place(at, z), z)) way = 0, z = lamp.z;
  vec2 centre = origin + vec2((lamp.x - lamp.y) * ${f(SX)}, -(lamp.x + lamp.y) * ${f(SY)} - lamp.z * ${f(LEVEL_PX)}) * zoom;
  if (beam.z > 0.) {
    float lit = beamed(at, centre, way, z) * inside(at.y);
    if (lit < .004) discard;
    light = shine(lit, way);
    return;
  }
  vec2 from = place(at, z);
  // the flame burns a little over the ground; three levels are as high as a tile is wide
  vec3 to = vec3(lamp.xy - from, (lamp.z + 1.5 - z) / 3.), dir = to / max(length(to), .001);
  float flat_ = length((at - centre) / vec2(1., squash)) / wide, far = way == 0 ? flat_ : length(vec2(length(to.xy), max(0., -to.z) * (way == ${WAYS.round} ? .35 : 1.))) / radius;
  if (min(far, flat_) >= 1.) discard;
  float facing = 1.;
  // what looks away still gets what the ground gives back
  if (way == ${WAYS.up}) facing = mix(.6, 1., smoothstep(-.5, .1, to.z));
  else if (way == ${WAYS.left}) facing = clamp(.55 - dir.x * 1.1, .7, 1.);
  else if (way == ${WAYS.right}) facing = clamp(.55 - dir.y * 1.1, .7, 1.);
  else if (way == ${WAYS.roofLeft}) facing = clamp(.7 + (dir.z - dir.x) * .566, .7, 1.);
  else if (way == ${WAYS.roofRight}) facing = clamp(.7 + (dir.z - dir.y) * .566, .7, 1.);
  // round: we see its lit side when the lamp is before it; when the lamp is behind, its dark side
  else if (way == ${WAYS.round}) facing = mix(1., .06, smoothstep(-.35, .75, (to.x + to.y) / max(length(to.xy), .8)));
  // a wall that looks away is in its own shadow already (by degrees: or an edge is seen where they start)
  float cast_ = way < 2 || way == ${WAYS.round} ? 1. : smoothstep(.7, .8, facing);
  if (map.z > 0. && far < 1. && cast_ > 0.) {
    // the ground is at the level of its tile, not of the lamp's
    if (way == 0) for (int i = 0; i < 3; i++) z = heights.x + texelFetch(levels, ivec2(floor(from - map.xy)), 0).r, from = place(at, z);
    facing *= 1. - cast_ * (soft < .5 ? ${f(SHADE)} : ${f(SOFT_SHADE)}) * hidden(from, z, way == ${WAYS.round});
  }
  // what stands before a fire takes some of its glow, however far it is on the ground
  float lit = max(fall(far) * facing, way == 0 ? 0. : ${f(GLOW)} * fall(flat_) * (way == ${WAYS.round} ? facing : 1.));
  // what stands higher or lower than the lamp may reach the edge of its rectangle
  if (way > 0) lit *= inside(at.y);
  // close to a lamp its colour takes the place of the blue of the night: added to it, every lamp would end white
  light = shine(lit, way);
}`;

/** The lit windows that are seen: the land is not in `faces`, so those behind a hill are still written there. */
const SEEN = `
uniform highp sampler2D faces, levels;
uniform vec2 origin, size, lead, heights;
uniform float zoom, px;
uniform vec3 map;
in vec2 uv;
out vec4 light;
${HILLS}void main() {
  ivec2 p = ivec2(uv * size);
  vec3 face = floor(texelFetch(faces, p, 0).rgb * 255. + .5);
  bool seen = face.r >= 8. && !behind(place((vec2(p) + .5) * px - lead, (face.g * 256. + face.b) / ${f(LEVEL_STEPS)}), (face.g * 256. + face.b) / ${f(LEVEL_STEPS)});
  light = vec4(seen ? 1. : 0., 0., 0., 1.);
}`;

/** How much of each square of HALO faces is lit window: read between its px, it is the soft light around the windows. */
const SPILL = `
uniform highp sampler2D panes;
uniform vec2 size, off;
in vec2 uv;
out vec4 light;
void main() {
  ivec2 from = ivec2(uv * size) * ${HALO} - ivec2(off);
  float lit = 0.;
  for (int j = 0; j < ${HALO}; j++) for (int i = 0; i < ${HALO}; i++) lit += texelFetch(panes, from + ivec2(i, j), 0).r;
  light = vec4(lit / ${(HALO * HALO).toFixed(1)}, 0., 0., 1.);
}`;

/** The fine looks: the windows and their light, over the lamps. */
const PANES = `
uniform highp sampler2D faces, panes, spill;
uniform vec2 size, off, spillSize;
uniform float zoom, strength;
uniform vec3 dark;
in vec2 uv;
out vec4 light;
float near(vec2 q) { return texture(spill, q / spillSize).r; }
void main() {
  ivec2 p = ivec2(uv * size);
  int face = int(texelFetch(faces, p, 0).r * 255. + .5);
  if (texelFetch(panes, p, 0).r > .5) {
    light = vec4(mix(dark, vec3(${PANE.join(", ")}), strength), 1.);
    return;
  }
  vec2 q = (vec2(p) + off + .5) / ${HALO}.;
  // on the ground, under the windows; on a wall, around them
  float k = face == 0 ? .8 * min(1., (near(q - vec2(0., 1.2 * zoom)) + near(q - vec2(.8, 2.) * zoom) + near(q - vec2(-.8, 2.) * zoom)) * 1.6) : .38 * min(1., near(q) * 2.5);
  if (k < .01) discard;
  light = vec4(dark + (vec3(.8, .5, .26) - dark) * k * strength, 1.);
}`;

const WHITE = [1, 1, 1] as const;
/** The orange of the homes. */
const deep = (rgb?: readonly [number, number, number]) => !!rgb && rgb[0] > .9 && rgb[2] < .3;

export class LampLight {
  private lamp: Program;
  /** What the px face, as sent by the last `draw` (nightPass.ts reads it too). */
  readonly faces: WebGLTexture;
  private tops: TopsTexture;
  private levels: WebGLTexture;
  private levelsOf: Float32Array | null = null;
  /** The light around the lit windows, HALO faces for one px. */
  readonly spill: Target;
  /** The lit windows that are seen, one px for one of `faces`. */
  readonly seen: Target;
  private sees: Program;
  /** Where its squares start, in faces before the first one: they keep their place on the land. */
  off: [number, number] = [0, 0];
  private spilt: Program;
  private panes: Program;

  constructor(private gl: WebGL2RenderingContext) {
    this.lamp = new Program(gl, LAMP);
    this.lamp.check();
    this.spilt = new Program(gl, SPILL), this.panes = new Program(gl, PANES);
    this.spilt.check(), this.panes.check();
    this.sees = new Program(gl, SEEN);
    this.sees.check();
    this.spill = new Target(gl, gl.LINEAR), this.seen = new Target(gl, gl.NEAREST);
    this.faces = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE);
    this.tops = new TopsTexture(gl);
    this.levels = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE);
  }

  draw(to: Target | null, w: number, h: number, px: number, scene: LampScene, faces: Faces | null, soft: Soft | null): void {
    const { gl } = this, { zoom } = scene, known = faces?.w === w && faces.h === h ? faces : null, tops = known?.tops ?? null, [X, Y] = faces?.lead ?? [0, 0];
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.faces);
    if (known) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, known.data);
    else uploadNothing(gl, this.faces);
    if (tops) this.give(tops);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null);
    const [r, g, b] = soft?.dark ?? WHITE;
    gl.clearColor(r, g, b, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    // the strongest lamp: the most light, or the least of what is kept of the dark
    gl.blendEquation(soft ? gl.MAX : gl.MIN);
    gl.enable(gl.SCISSOR_TEST);
    const textures = { faces: this.faces, tops: this.tops.heights, feet: this.tops.feet, levels: this.levels };
    const same = {
      origin: [scene.ox, scene.oy], size: [w, h], lead: [X, Y], zoom, px, soft: soft ? 1 : 0, dark: [r, g, b],
      map: tops ? [tops.x, tops.y, tops.side] : [0, 0, 0], heights: tops ? [tops.base, tops.highest] : [0, 0],
    };
    const one = ({ x, y, rx, ry, at, r, rgb = WHITE, beam }: Lamp, tint: number) => {
      const [x0, y0, x1, y1] = beam?.box ?? [x - rx, y - ry, x + rx, y + ry];
      const left = Math.max(0, Math.floor((x0 + X) / px)), right = Math.min(w, Math.ceil((x1 + X) / px));
      const top = Math.max(0, Math.floor((y0 + Y - ABOVE * zoom) / px)), bottom = Math.min(h, Math.ceil((y1 + Y + BELOW * zoom) / px));
      if (right <= left || bottom <= top) return;
      const most = Math.max(...rgb, .001);
      gl.scissor(left, to ? top : h - bottom, right - left, bottom - top);
      this.lamp.draw(to, { w, h }, textures, { ...same, tint, span: [y0 - ABOVE * zoom, y1 + BELOW * zoom], kept: beam ? [1, 1] : keptOf(rgb), radius: r, wide: rx, squash: ry / rx, lamp: at, beam: beam ? [beam.dx, beam.dy, beam.spread] : [0, 0, 0], low: beam?.low ?? 0, power: soft && beam ? soft.strength : soft ? soft.strength * LAMP_POWER : 1, color: soft ? rgb.map((c) => c + (1 - c) * (beam ? PALE / 4 : PALE)) : rgb.map((c) => c / most) });
    };
    for (const lamp of scene.lamps) one(lamp, 0);
    // in pixel art an orange lamp turns all it reaches, or the plain lights around would drown it (the fine picture: finalLight.ts)
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    if (!soft) for (const lamp of scene.lamps) if (deep(lamp.rgb)) one(lamp, 1);
    gl.blendFunc(gl.ONE, gl.ZERO);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    if (known?.windowed) this.windows(to, known, scene, soft);
  }

  /** The light around the windows, then in the fine looks the windows themselves (pixel art: nightPass.ts does both). */
  private windows(to: Target | null, { w, h, px, lead, tops }: Faces, { ox, oy, zoom }: LampScene, soft: Soft | null): void {
    const { gl, spill, seen } = this, of = (origin: number, before: number) => ((Math.round((-Math.round(origin) - before) / px) % HALO) + HALO) % HALO;
    const off = this.off = [of(ox, lead[0]), of(oy, lead[1])], size = { w: Math.ceil((w + HALO) / HALO), h: Math.ceil((h + HALO) / HALO) };
    spill.size(size.w, size.h);
    seen.size(w, h);
    this.sees.draw(seen, { w, h }, { faces: this.faces, levels: this.levels }, {
      origin: [ox, oy], size: [w, h], lead, zoom, px, map: tops ? [tops.x, tops.y, tops.side] : [0, 0, 0], heights: tops ? [tops.base, tops.highest] : [0, 0],
    });
    this.spilt.draw(spill, size, { panes: seen.texture }, { size: [size.w, size.h], off });
    if (!soft) return;
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    this.panes.draw(to, { w, h }, { faces: this.faces, panes: seen.texture, spill: spill.texture }, { size: [w, h], off, spillSize: [size.w, size.h], zoom, strength: soft.strength, dark: soft.dark });
    gl.disable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
  }

  private give(tops: Tops): void {
    const { gl } = this, { side, levels } = tops;
    this.tops.send(tops);
    if (levels === this.levelsOf) return;
    this.levelsOf = levels;
    gl.bindTexture(gl.TEXTURE_2D, this.levels);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, side, side, 0, gl.RED, gl.FLOAT, levels);
  }
}

export class SoftLamps {
  readonly canvas = new OffscreenCanvas(1, 1);
  private gl: WebGL2RenderingContext;
  private light: LampLight;

  constructor() {
    const gl = this.gl = context(this.canvas);
    this.light = new LampLight(gl);
  }

  draw(scene: LampScene, faces: Faces, soft: Soft): boolean {
    const { canvas, gl } = this, { w, h, px } = faces;
    if (gl.isContextLost()) return false;
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h;
    this.light.draw(null, w, h, px, scene, faces, soft);
    return true;
  }
}
