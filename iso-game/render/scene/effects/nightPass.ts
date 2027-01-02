/**
 * The night of pixel art over the scene, in steps of light: each px takes the colour of the day it is, then this colour's
 * one at its step (pixelNight.ts). The light falls off a lamp in a circle lying on the ground, in steps too close to be
 * seen, without any pattern; what shines by itself is at the top step. By the graphics card, else by the processor.
 * On the card the lamps light each px by what it faces, with shadows (lampLight.ts). The processor lights everything as
 * the ground, and all lamps as warm ones.
 */
import { CUBE_SIDE, cubeAt } from "./cube.ts";
import { context, Program, Target, texture, upload } from "./glKit.ts";
import { FACE_PX, type Faces, LEVEL_STEPS } from "../light/lightFaces.ts";
import { LampLight, type LampScene } from "./lampLight.ts";
import { AMBER, HALO, KEPT, LAMP_POWER } from "./lampPower.ts";
import { sized } from "./sizedCanvas.ts";
import type { Glow } from "../spritePass.ts";
import { WAYS } from "@iso-engine/asset/lightMask.ts";
import { LEVELS, PALETTE, paletteIndex } from "@iso-engine/asset/pixelPalette.ts";
import { dayIndexes, nightTable, type Tone, TONES, TOP } from "@iso-engine/asset/pixelNight.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** What the night of one picture is made from, in px of the scene. Held as it is: not changed once given. */
export interface NightLight extends LampScene {
  /** 0..1 */
  night: number;
  /** What the px of the scene face; null: not known, all is lit as the ground. */
  faces: Faces | null;
  /** The lit windows and the flames. */
  glows: readonly Glow[];
}

/** Px of the scene for one of the picture of the light, by hand. */
const LOW = 4;
const N = LEVELS;
/** Steps of the night's table between day (0) and full night. */
const NIGHTS = 16;

const COLOURS = Object.values(TONES);
/** How far a hue takes from the lights next to its own (squares of distances, 0..1 each). */
const MELT = "0.03";
const LIGHTS = Object.keys(TONES) as Tone[];
/** The moon on the upper edge of what stands, at full night: a line of one px, so that roofs and crowns keep their shape. */
const RIM = [.09, .122, .178];
/** Of it, what a crown takes: at full strength the forest was all dashes. */
const CROWN_RIM = .4;
/** Levels what is behind must be lower by for an edge to be there. */
const RIM_DROP = 1.5;

const FRAGMENT = `
uniform highp sampler2D scene, lamps, mask, days, steps, faces, panes, spill;
uniform vec2 lead, off;
uniform float shines, night, windows, zoom;
in vec2 uv;
out vec4 color;
const vec3 TONES[${COLOURS.length}] = vec3[${COLOURS.length}](${COLOURS.map((c) => `vec3(${c.map((v) => v.toFixed(3)).join(", ")})`).join(", ")});
const vec2 KEPT[${COLOURS.length}] = vec2[${COLOURS.length}](${LIGHTS.map((l) => `vec2(${KEPT[l].map((v) => v.toFixed(3)).join(", ")})`).join(", ")});
float luma(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
${AMBER}
/** The lit windows around this place of the spill. */
float near(vec2 q) { return windows > .5 ? texture(spill, q / vec2(textureSize(spill, 0))).r : 0.; }
/** What the px of the scene faces (r), and its level (g). */
vec2 faced(ivec2 q) {
  vec3 v = floor(texelFetch(faces, q, 0).rgb * 255. + .5);
  return vec2(float(int(v.r) & 7), (v.g * 256. + v.b) / ${LEVEL_STEPS.toFixed(1)});
}
void main() {
  ivec2 p = ivec2(uv * vec2(textureSize(scene, 0)));
  ivec3 c = ivec3(texelFetch(scene, p, 0).rgb * ${N - 1}. + .5);
  int day = int(texelFetch(days, ivec2(c.r + (c.b % 8) * ${N}, c.g + (c.b / 8) * ${N}), 0).r * 255. + .5);
  vec3 lit = 1. - texelFetch(lamps, (p + ivec2(lead)) / ${FACE_PX}, 0).rgb;
  float f = max(lit.r, max(lit.g, lit.b));
  float soft = f * ${LAMP_POWER.toFixed(2)};
  vec3 hue = lit / max(f, .01);
  int light = soft < .004 ? 0 : int(clamp(floor(soft * ${TOP}. + .5), 0., ${TOP}.));
  bool bright = shines > 0. && texelFetch(mask, p, 0).a > .5;
  if (bright) light = ${TOP};
  ivec2 q = (p + ivec2(lead)) / ${FACE_PX};
  vec2 here = faced(q);
  int way = int(here.x);
  // a lit window has its own light, whatever the lamps
  bool pane = windows > .5 && texelFetch(panes, q, 0).r > .5;
  // all the lights known, the nearest hues by far the most: where two lights meet no line is seen
  float away[${COLOURS.length}], least = 99., total = 0.;
  for (int i = 0; i < ${COLOURS.length}; i++) {
    vec3 d = hue - TONES[i];
    away[i] = dot(d, d);
    least = min(least, away[i]);
  }
  vec3 sum = vec3(0.);
  float keep = 0.;
  for (int i = 0; i < ${COLOURS.length}; i++) {
    float part = exp((least - away[i]) / ${MELT});
    if (part < .02) continue;
    sum += part * texelFetch(steps, ivec2(day, light + i * ${TOP + 1}), 0).rgb;
    keep += part * (way == ${WAYS.round} ? KEPT[i].y : KEPT[i].x);
    total += part;
  }
  vec3 o = sum / total;
  keep /= total;
  // off the ground, a part of a quarter's colour gives way to a plain light as bright
  if (way > 0 && light > 0 && !bright && keep < .999) {
    vec3 plain = mix(texelFetch(steps, ivec2(day, light + ${LIGHTS.indexOf("cold") * (TOP + 1)}), 0).rgb, texelFetch(steps, ivec2(day, light), 0).rgb, smoothstep(-.5, -.1, hue.r - hue.b));
    o = mix(plain * min(1.5, luma(o) / max(.01, luma(plain))), o, keep);
  }
  if (windows > .5 && !pane && !bright) {
    vec2 s = (vec2(p + ivec2(lead)) / ${FACE_PX}. + off) / ${HALO}.;
    // on the ground, a pool under the windows; on what is built, a glow around them
    float k = way == 0 ? .8 * min(1., (near(s - vec2(0., 1.2 * zoom)) + near(s - vec2(.8, 2.) * zoom) + near(s - vec2(-.8, 2.) * zoom)) * 1.6)
      : way == ${WAYS.round} ? 0. : .42 * min(1., near(s) * 2.5);
    o += k * night * (1. - smoothstep(.15, .7, f)) * (texelFetch(scene, p, 0).rgb * vec3(.55, .32, .1) + vec3(.07, .038, .008));
  }
  if (pane) {
    o = mix(o, amber(luma(texelFetch(scene, p, 0).rgb)), smoothstep(.15, .7, night));
    bright = true;
  }
  // the moon: the px just above is the ground, or something lower behind
  float moon = smoothstep(.4, 1., night) * (1. - smoothstep(.06, .4, f));
  if (way > 0 && !bright && moon > .01) {
    // of the round things, the crowns only: a walker is too narrow for both these px. Their curve is in steps: the px
    // up-left and up-right count too, or the line is all dashes
    bool crown = way == ${WAYS.round};
    // and of what is built, what is thick enough: slivers made specks
    if (crown ? faced(q + ivec2(-4, 6)).x > 5.5 && faced(q + ivec2(4, 6)).x > 5.5 : faced(q + ivec2(0, 2)).x > .5) {
      bool edge = false;
      for (int i = 0; i < (crown ? 3 : 1) && !edge; i++) {
        ivec2 by = (p + ivec2(lead) + ivec2(i == 0 ? 0 : i == 1 ? -1 : 1, -1)) / ${FACE_PX};
        if (by == q) continue;
        vec2 back = faced(by);
        edge = back.x < .5 || back.y < here.y - ${RIM_DROP.toFixed(1)};
      }
      if (edge) o += moon * (crown ? ${CROWN_RIM.toFixed(2)} : 1.) * vec3(${RIM.join(", ")});
    }
  }
  color = vec4(o, 1.);
}`;

/** Steps of the night so close that a few pictures late are not seen. */
const NEAR_NIGHTS = 2;

interface Card {
  canvas: OffscreenCanvas;
  gl: WebGL2RenderingContext;
  program: Program;
  lamp: LampLight;
  /** What the lamps leave dark, at the size of `faces`. */
  dark: Target;
  textures: Record<"scene" | "faces" | "panes" | "spill" | "lamps" | "mask" | "days" | "steps", WebGLTexture>;
}

export class NightPass {
  private days: Uint8Array<ArrayBuffer>;
  private steps = new Uint8Array(0);
  /** The night of `steps`, in NIGHTS. */
  private night = -1;
  /** The tables of the next night, one more light at each picture: all at once they made one late every few seconds. */
  private coming: { night: number; steps: Uint8Array<ArrayBuffer>; made: number } | null = null;
  private card: Card | null = null;
  /** The light drawn in small (by hand only), and what shines at the size of the scene. */
  private lamps: Ctx | null = null;
  private mask: Ctx | null = null;
  private spot: OffscreenCanvas | null = null;
  /** What the light and `mask` were drawn from, and whether on the card. */
  private drawn: NightLight | null = null;
  private byCard = false;

  /** `table`: the day's (paletteTable). */
  constructor(table: Uint8Array) {
    this.days = dayIndexes(table);
    try {
      this.card = this.start();
    } catch (e) {
      console.info("Night without the card:", (e as Error).message);
    }
  }

  /** Does the graphics card draw it? */
  get onCard(): boolean {
    return !!this.card;
  }

  /** Of its canvases and of the pictures given to the card. */
  get bytes(): number {
    const own = [this.lamps?.canvas, this.mask?.canvas].reduce((n, c) => n + (c ? c.width * c.height * 4 : 0), 0);
    return own + (this.card ? this.card.canvas.width * this.card.canvas.height * 4 * 2 : 0);
  }

  /** Lays the night on the picture of `ctx`. The same `light` again: its lamps are not drawn again. */
  apply(ctx: Ctx, light: NightLight): void {
    const { width: w, height: h } = ctx.canvas, card = this.card && !this.card.gl.isContextLost() ? this.card : null;
    const night = Math.round(Math.min(1, light.night) * NIGHTS), changed = this.turnTo(night);
    const again = light !== this.drawn || this.byCard !== !!card || this.mask?.canvas.width !== w || this.mask?.canvas.height !== h;
    if (again) this.draw(light, w, h, !card), this.byCard = !!card;
    if (card && again) this.light(card, light, w, h);
    if (card && changed) this.giveSteps(card);
    if (!card) return this.byHand(ctx, light, w, h);
    const { canvas, gl, program, textures, lamp } = card;
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h;
    upload(gl, textures.scene, ctx.canvas);
    if (again && light.glows.length) upload(gl, textures.mask, this.mask!.canvas);
    program.draw(null, { w, h }, textures, { origin: [Math.round(light.ox), Math.round(light.oy)], lead: light.faces?.lead ?? [0, 0], shines: light.glows.length ? 1 : 0, night: this.night / NIGHTS, windows: light.faces?.windowed ? 1 : 0, off: lamp.off, zoom: light.zoom });
    ctx.drawImage(canvas, 0, 0);
  }

  /** Goes to the tables of this night: at once from far (the first one, another hour chosen), else over some pictures. True: they changed. */
  private turnTo(night: number): boolean {
    if (night === this.night) return this.coming = null, false;
    if (this.coming?.night !== night) this.coming = { night, steps: new Uint8Array(LIGHTS.length * PALETTE.length * (TOP + 1) * 4), made: 0 };
    const { coming } = this, near = this.night >= 0 && Math.abs(night - this.night) <= NEAR_NIGHTS;
    // the tables of the lights one under the other; by hand only the first is read
    do {
      const table = nightTable(night / NIGHTS, LIGHTS[coming.made]);
      coming.steps.set(table, coming.made++ * table.length);
    } while (!near && coming.made < LIGHTS.length);
    if (coming.made < LIGHTS.length) return false;
    this.night = night, this.steps = coming.steps, this.coming = null;
    return true;
  }

  /** The light of the lamps (by hand: white: none, the product of the distances to their centres) and the mask of what shines. */
  private draw(light: NightLight, w: number, h: number, byHand: boolean): void {
    this.drawn = light;
    if (byHand) this.circles(light, w, h);
    this.mask = sized(this.mask, w, h);
    const m = this.mask;
    m.imageSmoothingEnabled = false;
    m.clearRect(0, 0, w, h);
    for (const { cell: { image, sx, sy, box, scale: s = 1 }, x, y, q, alpha } of light.glows) {
      if (alpha < .3) continue;
      const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
      m.drawImage(image, (sx + box.x0) * s, (sy + box.y0) * s, bw * s, bh * s, Math.round(x), Math.round(y), Math.round(bw * q), Math.round(bh * q));
    }
  }

  private light({ lamp, dark }: Card, light: NightLight, w: number, h: number): void {
    const lw = light.faces?.w ?? Math.ceil(w / FACE_PX), lh = light.faces?.h ?? Math.ceil(h / FACE_PX);
    dark.size(lw, lh);
    lamp.draw(dark, lw, lh, FACE_PX, light, light.faces, null);
  }

  private circles(light: NightLight, w: number, h: number): void {
    const lw = Math.ceil(w / LOW), lh = Math.ceil(h / LOW);
    this.lamps = sized(this.lamps, lw, lh);
    const l = this.lamps;
    l.globalCompositeOperation = "source-over";
    l.fillStyle = "#fff";
    l.fillRect(0, 0, lw, lh);
    l.globalCompositeOperation = "multiply";
    for (const { x, y, rx, ry } of light.lamps) l.drawImage(this.spot ??= blackSpot(), (x - rx) / LOW, (y - ry) / LOW, 2 * rx / LOW, 2 * ry / LOW);
  }

  private giveSteps({ gl, textures }: Card): void {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures.steps);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, PALETTE.length, (TOP + 1) * COLOURS.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.steps);
  }

  private start(): Card {
    const canvas = new OffscreenCanvas(1, 1);
    const gl = context(canvas);
    const program = new Program(gl, FRAGMENT);
    const lamp = new LampLight(gl), dark = new Target(gl, gl.NEAREST);
    program.check();
    const make = (filter: number) => texture(gl, filter, gl.CLAMP_TO_EDGE);
    const textures = { scene: make(gl.NEAREST), faces: lamp.faces, panes: lamp.seen.texture, spill: lamp.spill.texture, lamps: dark.texture, mask: make(gl.NEAREST), days: make(gl.NEAREST), steps: make(gl.NEAREST) };
    const laid = new Uint8Array(N * N * N);
    for (let i = 0; i < laid.length; i++) laid[cubeAt(i)] = this.days[i];
    gl.bindTexture(gl.TEXTURE_2D, textures.days);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, CUBE_SIDE, CUBE_SIDE, 0, gl.RED, gl.UNSIGNED_BYTE, laid);
    return { canvas, gl, program, lamp, dark, textures };
  }

  private byHand(ctx: Ctx, light: NightLight, w: number, h: number): void {
    const picture = ctx.getImageData(0, 0, w, h), px = new Uint32Array(picture.data.buffer), data = picture.data;
    const { width: lw, height: lh } = this.lamps!.canvas, dark = this.lamps!.getImageData(0, 0, lw, lh).data;
    const lit = light.glows.length ? this.mask!.getImageData(0, 0, w, h).data : null, steps = new Uint32Array(this.steps.buffer);
    // read between the px of the small picture, as the card does
    const between = (at: number, most: number): [number, number, number] => {
      const v = Math.min(most - 1, Math.max(0, (at + .5) / LOW - .5)), i = v | 0;
      return [i, Math.min(most - 1, i + 1), v - i];
    };
    const across = Array.from({ length: w }, (_, i) => between(i, lw));
    for (let j = 0, k = 0; j < h; j++) {
      const [y0, y1, v] = between(j, lh);
      for (let i = 0; i < w; i++, k++) {
        const [x0, x1, u] = across[i];
        const top = dark[(y0 * lw + x0) * 4] * (1 - u) + dark[(y0 * lw + x1) * 4] * u, foot = dark[(y1 * lw + x0) * 4] * (1 - u) + dark[(y1 * lw + x1) * 4] * u;
        const f = 1 - (top * (1 - v) + foot * v) / 255, soft = (f * f * (3 - 2 * f)) ** .7 * LAMP_POWER;
        let step = soft < .004 ? 0 : Math.min(TOP, Math.round(soft * TOP));
        if (lit && lit[k * 4 + 3] > 127) step = TOP;
        px[k] = steps[step * PALETTE.length + this.days[paletteIndex(data[k * 4], data[k * 4 + 1], data[k * 4 + 2])]];
      }
    }
    ctx.putImageData(picture, 0, 0);
  }
}

/** A lamp's circle: black at its centre, white at its edge and beyond, straight between. */
function blackSpot(): OffscreenCanvas {
  const s = new OffscreenCanvas(64, 64), c = s.getContext("2d")!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#000");
  g.addColorStop(1, "#fff");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return s;
}
