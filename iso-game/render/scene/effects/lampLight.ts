/**
 * The light of the lamps on the graphics card, for every definition of the game: each lamp in turn over a small picture
 * of the scene, by what its px face (lightFaces.ts). A wall turned to a fire is bright, one turned away stays dim, and
 * what stands before a lamp throws a shadow, looked for on the way to the lamp in the map of the tops.
 * In pixel art the picture says what stays dark, the lamps multiplied (nightPass.ts); else it is the light itself, their
 * colours over the dark of the night (`SoftLamps`, for mood.ts): orange round a fire, white under a cold lamp.
 */
import { WAYS } from "@iso-engine/asset/lightMask.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { type Faces, LEVEL_STEPS, type Tops } from "../lightFaces.ts";
import { Program, Target, texture } from "./glKit.ts";
import { isSoftware } from "./pass.ts";

export interface Lamp {
  /** Centre and radii of its circle on the ground, px of the scene. */
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Its place on the land (x, y, level), and its radius in tiles. */
  at: readonly [number, number, number];
  r: number;
  /** 0..1 each; pixel art takes the nearest light it knows (pixelNight.ts: TONES). */
  rgb?: readonly [number, number, number];
  /** It shines one way: that way, how much wider it gets at each tile, the level of the ground under it, what it may light (px of the scene: left, top, right, bottom). */
  beam?: { dx: number; dy: number; spread: number; low: number; box: readonly [number, number, number, number] };
}
export interface LampScene {
  /** The land's origin, and the canvas px for one at zoom 1. */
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

/** Px above a lamp that what stands before it may be lit at, and below it (zoom 1). */
const ABOVE = 220, BELOW = 60;
/** Of the light of a lamp: what a building before it takes whatever it faces, and what a shadow takes away (in pixel art, else). */
const GLOW = 0.55, SHADE = 0.85, SOFT_SHADE = 0.92;
/** A shadow is as long as its thing is tall: tiles, and tiles for each level. */
const REACH = 1, REACH_LEVEL = 0.6;
/** Levels over its ground a lamp throws the shadow of a crown from. */
const CROWN_LAMP = 9;
/** How bright a lamp is at its brightest. */
export const LAMP_POWER = 0.7;
/** More for a blue lamp, or it would be lost in the blue of the night. */
const COLD = 0.45;
const f = (v: number) => v.toFixed(4);

const LAMP = `
uniform highp sampler2D faces, tops, feet, levels;
uniform vec2 origin, size, lead;
uniform float zoom, radius, px, squash, soft, wide, power;
uniform vec3 lamp, color;
// a beam: its way, how much wider at each tile (0: a lamp that shines all round); the level of the ground under it
uniform vec3 beam;
uniform float low;
// the corner of the map of the tops, its side in tiles (0: none); its level, its highest
uniform vec3 map;
uniform vec2 heights;
in vec2 uv;
out vec4 light;

float fall(float d) {
  float near = 1. - min(d, 1.);
  // pixel art bends it later (nightPass.ts); no edge may show around a lone fire
  return soft < .5 ? near : pow(near * near * (3. - 2. * near), .8);
}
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
/** How much of the lamp is hidden from here. own: a px of a tree, whose crown must not hide the lamp from itself. */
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
    most = max(most, min(1., up) * max(smoothstep(-.5, .1, ray - foot), .85 * smoothstep(.5, 1.5, foot - z) * smoothstep(.35, .9, t)) * smoothstep(.2, .7, seen.g) * clamp((1. - t / (${f(REACH)} + (top - z) * ${f(REACH_LEVEL)})) * 2.2, 0., 1.));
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
  int way = int(face.r);
  vec2 at = (vec2(p) + .5) * px - lead;
  float z = way == 0 ? lamp.z : (face.g * 256. + face.b) / ${f(LEVEL_STEPS)};
  if (way > 0 && behind(place(at, z), z)) way = 0, z = lamp.z;
  vec2 centre = origin + vec2((lamp.x - lamp.y) * ${f(SX)}, -(lamp.x + lamp.y) * ${f(SY)} - lamp.z * ${f(LEVEL_PX)}) * zoom;
  if (beam.z > 0.) {
    float lit = beamed(at, centre, way, z);
    if (lit < .004) discard;
    light = soft < .5 ? vec4(1. - color * lit, 1.) : vec4(color * lit, lit * lit) * power;
    return;
  }
  vec2 from = place(at, z);
  // the flame burns a little over the ground; three levels are as high as a tile is wide
  vec3 to = vec3(lamp.xy - from, (lamp.z + 1.5 - z) / 3.), dir = to / max(length(to), .001);
  float flat_ = length((at - centre) / vec2(1., squash)) / wide, far = way == 0 ? flat_ : length(vec2(length(to.xy), max(0., -to.z) * (way == ${WAYS.round} ? .35 : 1.))) / radius;
  if (min(far, flat_) >= 1.) discard;
  float facing = 1.;
  // what looks away still gets what the ground gives back
  if (way == ${WAYS.up}) facing = to.z > -.2 ? 1. : .6;
  else if (way == ${WAYS.left}) facing = clamp(.55 - dir.x * 1.1, .7, 1.);
  else if (way == ${WAYS.right}) facing = clamp(.55 - dir.y * 1.1, .7, 1.);
  else if (way == ${WAYS.roofLeft}) facing = clamp(.7 + (dir.z - dir.x) * .566, .7, 1.);
  else if (way == ${WAYS.roofRight}) facing = clamp(.7 + (dir.z - dir.y) * .566, .7, 1.);
  // round: we see its lit side when the lamp is before it; when the lamp is behind, its dark side
  else if (way == ${WAYS.round}) facing = mix(1., .06, smoothstep(-.35, .75, (to.x + to.y) / max(length(to.xy), .8)));
  // a wall that looks away is in its own shadow already
  if (map.z > 0. && far < 1. && (way < 2 || way == ${WAYS.round} || facing > .72)) {
    // the ground is at the level of its tile, not of the lamp's
    if (way == 0) for (int i = 0; i < 3; i++) z = heights.x + texelFetch(levels, ivec2(floor(from - map.xy)), 0).r, from = place(at, z);
    facing *= 1. - (soft < .5 ? ${f(SHADE)} : ${f(SOFT_SHADE)}) * hidden(from, z, way == ${WAYS.round});
  }
  // what stands before a fire takes some of its glow, however far it is on the ground
  float lit = max(fall(far) * facing, way == 0 ? 0. : ${f(GLOW)} * fall(flat_) * (way == ${WAYS.round} ? facing : 1.));
  // close to a lamp its colour takes the place of the blue of the night: added to it, every lamp would end white
  light = soft < .5 ? vec4(1. - color * lit, 1.) : vec4(color * lit, lit * lit) * power;
}`;

const WHITE = [1, 1, 1] as const;
/** What a lamp lights is paler than the lamp. */
const PALE = .35;

export class LampLight {
  private lamp: Program;
  private faces: WebGLTexture;
  private tops: WebGLTexture;
  private feet: WebGLTexture;
  private levels: WebGLTexture;
  private levelsOf: Float32Array | null = null;

  constructor(private gl: WebGL2RenderingContext) {
    this.lamp = new Program(gl, LAMP);
    this.lamp.check();
    this.faces = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE);
    this.tops = texture(gl, gl.LINEAR, gl.CLAMP_TO_EDGE);
    this.feet = texture(gl, gl.LINEAR, gl.CLAMP_TO_EDGE);
    this.levels = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE);
  }

  /** Over `to` (null: the canvas), `w` x `h`, one px for `px` of the scene. `soft` null: pixel art. */
  draw(to: Target | null, w: number, h: number, px: number, scene: LampScene, faces: Faces | null, soft: Soft | null): void {
    const { gl } = this, { zoom } = scene, known = faces?.w === w && faces.h === h ? faces : null, tops = known?.tops ?? null, [X, Y] = faces?.lead ?? [0, 0];
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.faces);
    if (known) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, known.data);
    // read outside of its only px, a picture gives 0: the ground
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    if (tops) this.give(tops);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null);
    const [r, g, b] = soft?.dark ?? WHITE;
    gl.clearColor(r, g, b, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    if (soft) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    else gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
    gl.enable(gl.SCISSOR_TEST);
    const textures = { faces: this.faces, tops: this.tops, feet: this.feet, levels: this.levels };
    const same = {
      origin: [scene.ox, scene.oy], size: [w, h], lead: [X, Y], zoom, px, soft: soft ? 1 : 0,
      map: tops ? [tops.x, tops.y, tops.side] : [0, 0, 0], heights: tops ? [tops.base, tops.highest] : [0, 0],
    };
    for (const { x, y, rx, ry, at, r, rgb = WHITE, beam } of scene.lamps) {
      const [x0, y0, x1, y1] = beam?.box ?? [x - rx, y - ry, x + rx, y + ry];
      const left = Math.max(0, Math.floor((x0 + X) / px)), right = Math.min(w, Math.ceil((x1 + X) / px));
      const top = Math.max(0, Math.floor((y0 + Y - ABOVE * zoom) / px)), bottom = Math.min(h, Math.ceil((y1 + Y + BELOW * zoom) / px));
      if (right <= left || bottom <= top) continue;
      const most = Math.max(...rgb, .001);
      // the rows of the canvas are counted from its foot
      gl.scissor(left, to ? top : h - bottom, right - left, bottom - top);
      this.lamp.draw(to, { w, h }, textures, { ...same, radius: r, wide: rx, squash: ry / rx, lamp: at, beam: beam ? [beam.dx, beam.dy, beam.spread] : [0, 0, 0], low: beam?.low ?? 0, power: soft && beam ? soft.strength : soft ? soft.strength * Math.min(1, LAMP_POWER + COLD * Math.max(0, rgb[2] - rgb[0])) : 1, color: soft ? rgb.map((c) => c + (1 - c) * (beam ? PALE / 4 : PALE)) : rgb.map((c) => c / most) });
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
  }

  private give({ n, side, heights, feet, levels }: Tops): void {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.tops);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, n, n, 0, gl.RG, gl.FLOAT, heights);
    gl.bindTexture(gl.TEXTURE_2D, this.feet);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, n, n, 0, gl.RED, gl.FLOAT, feet);
    if (levels === this.levelsOf) return;
    this.levelsOf = levels;
    gl.bindTexture(gl.TEXTURE_2D, this.levels);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, side, side, 0, gl.RED, gl.FLOAT, levels);
  }
}

/** The light of the versions that are not pixel art, on a canvas of its own. */
export class SoftLamps {
  readonly canvas = new OffscreenCanvas(1, 1);
  private gl: WebGL2RenderingContext;
  private light: LampLight;

  /** Throws when the card cannot do it. */
  constructor() {
    const gl = this.canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error("no WebGL2");
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    if (info && isSoftware(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))) throw new Error("drawn without a card");
    this.gl = gl;
    this.light = new LampLight(gl);
  }

  /** False: the card took the drawing back. */
  draw(scene: LampScene, faces: Faces, soft: Soft): boolean {
    const { canvas, gl } = this, { w, h, px } = faces;
    if (gl.isContextLost()) return false;
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h;
    this.light.draw(null, w, h, px, scene, faces, soft);
    return true;
  }
}
