/**
 * The last pass of a picture: each pixel takes the nearest colour (in OKLab) of one pixel-art palette, computed from the
 * sheets and the ground of the game by iso-game/tools/pixelPalette.ts. The nearest colour of each of 64 x 64 x 64 colours is
 * found once, then read: by the graphics card, else by the processor. No dither: it would flicker when the map moves.
 * At night in pixel art the colours of the night (pixelNight.ts) are kept too: a second table, made at the first night.
 */
import { Program, texture, type Uniform } from "./glKit.ts";
import { isSoftware } from "./pass.ts";
import { LEVELS, PALETTE, paletteIndex, paletteTable } from "@iso-engine/asset/pixelPalette.ts";
import { NIGHT_COLOURS } from "@iso-engine/asset/pixelNight.ts";

const N = LEVELS;
/** The table is one square picture: the 64 tiles of a blue, 8 across. */
const SIDE = 512;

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
 * `corner`, `span`: the window in the picture, art px; `grow`: device px per art px.
 */
const ENLARGE = `
uniform sampler2D scene, table;
uniform vec2 corner, span, grow;
in vec2 uv;
out vec4 color;
vec3 art(ivec2 p) {
  ivec3 c = ivec3(texelFetch(scene, clamp(p, ivec2(0), textureSize(scene, 0) - 1), 0).rgb * ${N - 1}. + .5);
  return texelFetch(table, ivec2(c.r + (c.b % 8) * ${N}, c.g + (c.b / 8) * ${N}), 0).rgb;
}
void main() {
  vec2 p = corner + uv * span - .5, base = floor(p), w = clamp((p - base - .5) * grow + .5, 0., 1.);
  ivec2 i = ivec2(base);
  color = vec4(mix(mix(art(i), art(i + ivec2(1, 0)), w.x), mix(art(i + ivec2(0, 1)), art(i + 1), w.x), w.y), 1.);
}`;

interface Card {
  canvas: OffscreenCanvas;
  gl: WebGL2RenderingContext;
  program: Program;
  enlarge: Program;
  scene: WebGLTexture;
  table: WebGLTexture;
  /** With the colours of the night; null until the first one. */
  night: WebGLTexture | null;
}

export class PalettePass {
  readonly table = paletteTable();
  private nightTable: Uint8Array<ArrayBuffer> | null = null;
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

  /** Changes the colours of the whole picture on `ctx`. */
  apply(ctx: OffscreenCanvasRenderingContext2D, night = false): void {
    const { width: w, height: h } = ctx.canvas, card = this.card;
    if (!card || card.gl.isContextLost()) return this.byHand(ctx, w, h, night);
    this.run(card, card.program, ctx.canvas, w, h, {}, night);
    ctx.drawImage(card.canvas, 0, 0);
  }

  /** Puts the window of the pixel art of `from` (`corner`, `span`, its px) over the whole of `to`, in these colours. */
  enlarge(from: OffscreenCanvasRenderingContext2D, to: OffscreenCanvasRenderingContext2D, corner: [number, number], span: [number, number], night = false): void {
    const { width: w, height: h } = to.canvas, card = this.card;
    if (!card || card.gl.isContextLost()) {
      this.byHand(from, from.canvas.width, from.canvas.height, night);
      to.imageSmoothingEnabled = false;
      to.drawImage(from.canvas, corner[0], corner[1], span[0], span[1], 0, 0, w, h);
      return;
    }
    this.run(card, card.enlarge, from.canvas, w, h, { corner, span, grow: [Math.max(1, w / span[0]), Math.max(1, h / span[1])] }, night);
    to.drawImage(card.canvas, 0, 0);
  }

  private run(card: Card, program: Program, from: OffscreenCanvas, w: number, h: number, values: Record<string, Uniform>, night: boolean): void {
    const { canvas, gl, scene } = card;
    // made before the scene is bound: making it binds too
    const table = night ? card.night ??= this.give(gl, this.ofNight()) : card.table;
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, scene);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, from);
    program.draw(null, { w, h }, { scene, table }, values);
  }

  private onCard(): Card {
    const canvas = new OffscreenCanvas(1, 1);
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error("no WebGL2");
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    if (info && isSoftware(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))) throw new Error("drawn without a card");
    const program = new Program(gl, FRAGMENT);
    const enlarge = new Program(gl, ENLARGE);
    program.check();
    enlarge.check();
    const scene = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE);
    return { canvas, gl, program, enlarge, scene, table: this.give(gl, this.table), night: null };
  }

  /** A table on the card, as read: 8 tiles of blue across. */
  private give(gl: WebGL2RenderingContext, colours: Uint8Array): WebGLTexture {
    const table = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE), laid = new Uint8Array(colours.length);
    for (let i = 0; i < N * N * N; i++) {
      const r = i % N, g = ((i / N) | 0) % N, b = (i / (N * N)) | 0;
      laid.set(colours.subarray(i * 4, i * 4 + 4), ((g + (b >> 3) * N) * SIDE + r + (b & 7) * N) * 4);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SIDE, SIDE, 0, gl.RGBA, gl.UNSIGNED_BYTE, laid);
    return table;
  }

  private ofNight(): Uint8Array<ArrayBuffer> {
    return this.nightTable ??= paletteTable([...PALETTE, ...NIGHT_COLOURS]);
  }

  private byHand(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number, night: boolean): void {
    const picture = ctx.getImageData(0, 0, w, h), px = new Uint32Array(picture.data.buffer), data = picture.data;
    const colours = new Uint32Array((night ? this.ofNight() : this.table).buffer);
    for (let i = 0; i < px.length; i++) px[i] = colours[paletteIndex(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])];
    ctx.putImageData(picture, 0, 0);
  }
}
