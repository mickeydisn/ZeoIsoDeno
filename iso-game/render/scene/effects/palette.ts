/**
 * The last pass of a picture: each pixel takes the nearest colour of one pixel-art palette. The nearest colour of each of
 * 32 x 32 x 32 colours is found once, then read: by the graphics card, else by the processor. No dither: it would
 * flicker when the map moves.
 */
import { Program, texture } from "./glKit.ts";
import { isSoftware } from "./pass.ts";

/** Greens, earths, stones, roofs, water, night blues, skin, warm lights (after "Resurrect 64", Kerrie Lake). */
export const PALETTE: readonly number[] = [
  0x2e222f, 0x3e3546, 0x625565, 0x966c6c, 0xab947a, 0x694f62, 0x7f708a, 0x9babb2, 0xc7dcd0, 0xffffff,
  0x6e2727, 0xb33831, 0xea4f36, 0xf57d4a, 0xae2334, 0xe83b3b, 0xfb6b1d, 0xf79617, 0xf9c22b, 0x7a3045,
  0x9e4539, 0xcd683d, 0xe6904e, 0xfbb954, 0x4c3e24, 0x676633, 0xa2a947, 0xd5e04b, 0xfbff86, 0x165a4c,
  0x239063, 0x1ebc73, 0x91db69, 0xcddf6c, 0x313638, 0x374e4a, 0x547e64, 0x92a984, 0xb2ba90, 0x0b5e65,
  0x0b8a8f, 0x0eaf9b, 0x30e1b9, 0x8ff8e2, 0x323353, 0x484a77, 0x4d65b4, 0x4d9be6, 0x8fd3ff, 0x45293f,
  0x6b3e75, 0x905ea9, 0xa884f3, 0xeaaded, 0x753c54, 0xa24b6f, 0xcf657f, 0xed8099, 0x831c5d, 0xc32454,
  0xf04f78, 0xf68181, 0xfca790, 0xfdcbb0,
];

/** Levels of each of red, green and blue in the table. */
const N = 32;

/** The place in the table of a colour, red first. */
export const paletteIndex = (r: number, g: number, b: number): number => {
  const step = (v: number) => ((v * (N - 1) + 127) / 255) | 0;
  return step(r) + N * (step(g) + N * step(b));
};

/** The table, RGBA bytes: for each place, the nearest colour of the palette (the eye sees green best). */
export function paletteTable(): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(N * N * N * 4), rgb = PALETTE.map((c) => [c >> 16, (c >> 8) & 255, c & 255]);
  for (let i = 0; i < N * N * N; i++) {
    const r = (i % N) * 255 / (N - 1), g = (((i / N) | 0) % N) * 255 / (N - 1), b = ((i / (N * N)) | 0) * 255 / (N - 1);
    let best = rgb[0], near = Infinity;
    for (const c of rgb) {
      const d = 2 * (c[0] - r) ** 2 + 4 * (c[1] - g) ** 2 + 3 * (c[2] - b) ** 2;
      if (d < near) near = d, best = c;
    }
    out.set([best[0], best[1], best[2], 255], i * 4);
  }
  return out;
}

/** The table is one picture of N*N by N px: red then blue across, green down. */
const FRAGMENT = `
uniform sampler2D scene, table;
in vec2 uv;
out vec4 color;
void main() {
  ivec3 c = ivec3(texture(scene, uv).rgb * ${N - 1}. + .5);
  color = texelFetch(table, ivec2(c.r + c.b * ${N}, c.g), 0);
}`;

interface Card {
  canvas: OffscreenCanvas;
  gl: WebGL2RenderingContext;
  program: Program;
  scene: WebGLTexture;
  table: WebGLTexture;
}

export class PalettePass {
  private table = paletteTable();
  private card: Card | null = null;

  constructor() {
    try {
      this.card = this.onCard();
    } catch (e) {
      console.info("Palette without the card:", (e as Error).message);
    }
  }

  /** Changes the colours of the whole picture on `ctx`. */
  apply(ctx: OffscreenCanvasRenderingContext2D): void {
    const { width: w, height: h } = ctx.canvas, card = this.card;
    if (!card || card.gl.isContextLost()) return this.byHand(ctx, w, h);
    const { canvas, gl, program, scene, table } = card;
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, scene);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, ctx.canvas);
    program.draw(null, { w, h }, { scene, table }, {});
    ctx.drawImage(canvas, 0, 0);
  }

  private onCard(): Card {
    const canvas = new OffscreenCanvas(1, 1);
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error("no WebGL2");
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    if (info && isSoftware(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))) throw new Error("drawn without a card");
    const program = new Program(gl, FRAGMENT);
    program.check();
    const scene = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE), table = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE);
    // the table as read: red and blue across
    const laid = new Uint8Array(this.table.length);
    for (let i = 0; i < N * N * N; i++) {
      const r = i % N, g = ((i / N) | 0) % N, b = (i / (N * N)) | 0;
      laid.set(this.table.subarray(i * 4, i * 4 + 4), (g * N * N + b * N + r) * 4);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N * N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, laid);
    return { canvas, gl, program, scene, table };
  }

  private byHand(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number): void {
    const picture = ctx.getImageData(0, 0, w, h), px = new Uint32Array(picture.data.buffer), data = picture.data;
    const colours = new Uint32Array(this.table.buffer);
    for (let i = 0; i < px.length; i++) px[i] = colours[paletteIndex(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])];
    ctx.putImageData(picture, 0, 0);
  }
}
