/**
 * The last pass of a picture: each pixel takes the nearest colour (in OKLab) of one pixel-art palette, computed from the
 * sheets and the ground of the game by iso-game/tools/pixelPalette.ts. The nearest colour of each of 64 x 64 x 64 colours is
 * found once, then read: by the graphics card, else by the processor. No dither: it would flicker when the map moves.
 * At night in pixel art nothing is changed: the night has its own colours (pixelNight.ts), and it is only enlarged.
 */
import { CUBE_SIDE, cubeAt } from "./cube.ts";
import { context, Program, texture, type Uniform, upload } from "./glKit.ts";
import type { Slipped } from "../camera/slip.ts";
import { LEVELS, PALETTE, paletteIndex, paletteTable } from "@iso-engine/asset/pixelPalette.ts";

const N = LEVELS;

const FRAGMENT = `
uniform sampler2D scene, table;
in vec2 uv;
out vec4 color;
void main() {
  ivec3 c = ivec3(texture(scene, uv).rgb * ${N - 1}. + .5);
  color = texelFetch(table, ivec2(c.r + (c.b % 8) * ${N}, c.g + (c.b / 8) * ${N}), 0);
}`;

/**
 * Pixel art enlarged: each art px takes its palette colour, flat; only the device px lying across two of them mixes them.
 * `corner`, `span`: the window in the picture, art px; `grow`: device px per art px. `body`, `at`, `slip`: the player (slip.ts).
 */
const ENLARGE = `
uniform sampler2D scene, table;
uniform vec2 corner, span, grow;
uniform sampler2D body;
uniform vec4 at;
uniform vec2 slip;
uniform float asIs;
in vec2 uv;
out vec4 color;
vec3 art(ivec2 p) {
  vec3 own = texelFetch(scene, clamp(p, ivec2(0), textureSize(scene, 0) - 1), 0).rgb;
  if (asIs > .5) return own;
  ivec3 c = ivec3(own * ${N - 1}. + .5);
  return texelFetch(table, ivec2(c.r + (c.b % 8) * ${N}, c.g + (c.b / 8) * ${N}), 0).rgb;
}
bool seen(ivec2 p) {
  ivec2 q = p - ivec2(at.xy);
  return all(greaterThanEqual(q, ivec2(0))) && all(lessThan(q, ivec2(at.zw))) && texelFetch(body, q, 0).a > .5;
}
// the land, and beside the player what lies next to him where he no longer is
vec3 land(ivec2 p) {
  return seen(p) ? art(p - ivec2(sign(slip))) : art(p);
}
vec4 his(ivec2 p) {
  return seen(p) ? vec4(art(p), 1.) : vec4(0.);
}
void main() {
  vec2 p = corner + uv * span - .5, base = floor(p), w = clamp((p - base - .5) * grow + .5, 0., 1.);
  ivec2 i = ivec2(base);
  if (at.z > 0. && all(greaterThan(p, at.xy - 2.)) && all(lessThan(p, at.xy + at.zw + 2.))) {
    vec3 under = mix(mix(land(i), land(i + ivec2(1, 0)), w.x), mix(land(i + ivec2(0, 1)), land(i + 1), w.x), w.y);
    p -= slip, base = floor(p), w = clamp((p - base - .5) * grow + .5, 0., 1.), i = ivec2(base);
    vec4 him = mix(mix(his(i), his(i + ivec2(1, 0)), w.x), mix(his(i + ivec2(0, 1)), his(i + 1), w.x), w.y);
    color = vec4(under * (1. - him.a) + him.rgb, 1.);
    return;
  }
  color = vec4(mix(mix(art(i), art(i + ivec2(1, 0)), w.x), mix(art(i + ivec2(0, 1)), art(i + 1), w.x), w.y), 1.);
}`;

interface Card {
  canvas: OffscreenCanvas;
  gl: WebGL2RenderingContext;
  program: Program;
  enlarge: Program;
  scene: WebGLTexture;
  body: WebGLTexture;
  table: WebGLTexture;
}

export class PalettePass {
  readonly table = paletteTable();
  private card: Card | null = null;

  constructor() {
    try {
      this.card = this.onCard();
    } catch (e) {
      console.info("Palette without the card:", (e as Error).message);
    }
  }

  /** Of its canvas and of the picture given to the card. */
  get bytes(): number {
    return this.card ? this.card.canvas.width * this.card.canvas.height * 4 * 2 : 0;
  }

  /** Changes the colours of the whole picture on `ctx`; not at night. */
  apply(ctx: OffscreenCanvasRenderingContext2D, night = false): void {
    const { width: w, height: h } = ctx.canvas, card = this.card;
    if (night) return;
    if (!card || card.gl.isContextLost()) return this.byHand(ctx, w, h);
    this.run(card, card.program, ctx.canvas, w, h, {});
    ctx.drawImage(card.canvas, 0, 0);
  }

  /**
   * Puts the window of the pixel art of `from` (`corner`, `span`, its px) over the whole of `to`, in these colours, `slide`
   * px of `to` aside: a part of a px, which the px lying across two of the art take.
   */
  enlarge(from: OffscreenCanvasRenderingContext2D, to: OffscreenCanvasRenderingContext2D, at: [number, number], span: [number, number], slide: [number, number], night = false, him: Slipped | null = null): void {
    const { width: w, height: h } = to.canvas, card = this.card;
    if (!card || card.gl.isContextLost()) {
      if (!night) this.byHand(from, from.canvas.width, from.canvas.height);
      to.imageSmoothingEnabled = false;
      // by whole px: each block would round by itself, and shift by one px against the next
      to.drawImage(from.canvas, at[0], at[1], span[0], span[1], 0, 0, w, h);
      return;
    }
    const times = w / span[0], corner = [at[0] - slide[0] / times, at[1] - slide[1] / times];
    // on whole px of the page when the land is
    const place = (at: number, by: number, from: number, slide: number) => slide ? by : Math.round((at + by - from) * times) / times + from - at;
    const slip: [number, number] = him ? [place(him.x, him.dx, corner[0], slide[0]), place(him.y, him.dy, corner[1], slide[1])] : [0, 0];
    if (him) upload(card.gl, card.body, him.mask);
    this.run(card, card.enlarge, from.canvas, w, h, { corner, span, grow: [Math.max(1, w / span[0]), Math.max(1, h / span[1])], at: him ? [him.x, him.y, him.mask.width, him.mask.height] : [0, 0, 0, 0], slip, asIs: night ? 1 : 0 }, { body: card.body });
    to.drawImage(card.canvas, 0, 0);
  }

  private run(card: Card, program: Program, from: OffscreenCanvas, w: number, h: number, values: Record<string, Uniform>, more: Record<string, WebGLTexture> = {}): void {
    const { canvas, gl, scene, table } = card;
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h;
    upload(gl, scene, from);
    program.draw(null, { w, h }, { scene, table, ...more }, values);
  }

  private onCard(): Card {
    const canvas = new OffscreenCanvas(1, 1);
    const gl = context(canvas);
    const program = new Program(gl, FRAGMENT);
    const enlarge = new Program(gl, ENLARGE);
    program.check();
    enlarge.check();
    const scene = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE);
    return { canvas, gl, program, enlarge, scene, body: texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE), table: this.give(gl, this.table) };
  }

  /** A table on the card. */
  private give(gl: WebGL2RenderingContext, colours: Uint8Array): WebGLTexture {
    const table = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE), laid = new Uint8Array(colours.length);
    for (let i = 0; i < N * N * N; i++) laid.set(colours.subarray(i * 4, i * 4 + 4), cubeAt(i) * 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, CUBE_SIDE, CUBE_SIDE, 0, gl.RGBA, gl.UNSIGNED_BYTE, laid);
    return table;
  }

  private byHand(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number): void {
    const picture = ctx.getImageData(0, 0, w, h), px = new Uint32Array(picture.data.buffer), data = picture.data;
    const colours = new Uint32Array(this.table.buffer);
    for (let i = 0; i < px.length; i++) px[i] = colours[paletteIndex(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])];
    ctx.putImageData(picture, 0, 0);
  }
}
