/**
 * The last pass of a picture: each pixel takes the nearest colour (in OKLab) of one pixel-art palette, computed from the
 * sheets and the ground of the game by iso-game/tools/pixelPalette.ts. The nearest colour of each of 64 x 64 x 64 colours is
 * found once, then read: by the graphics card, else by the processor. No dither: it would flicker when the map moves.
 */
import { Program, texture, type Uniform } from "./glKit.ts";
import { isSoftware } from "./pass.ts";

// palette: written by iso-game/tools/pixelPalette.ts
export const PALETTE: readonly number[] = [
  0x141319, 0x231f21, 0x1c243c, 0x312926, 0x2b3138, 0x412d1f, 0x3b3129, 0x2a364c, 0x512a28, 0x25442b, 0x353d46, 0x433b31,
  0x2b317f, 0x632c20, 0x513c31, 0x36445e, 0x5b3f29, 0x48494e, 0x255650, 0x1b536f, 0x463c9b, 0x604931, 0x35592f, 0x783a34,
  0x5c4f49, 0x47526a, 0x6b4c30, 0x744642, 0x3c5f38, 0x62532f, 0x186361, 0x4f5863, 0x82442e, 0x4a5096, 0x6e5521, 0x71563a,
  0x41683d, 0x605d59, 0x99412f, 0x505f8b, 0x8e4d37, 0x5b636b, 0x516a79, 0x7f5f40, 0x41725f, 0x487536, 0x6b6760, 0x806429,
  0x1c7972, 0x925b33, 0x7d6c4f, 0xad4f38, 0x736f68, 0x5a7d36, 0x936a44, 0x6e757d, 0x84763e, 0x697694, 0x946f4b, 0x787a71,
  0x3380b4, 0xc84c35, 0xab6943, 0x209086, 0x907c5a, 0x7b818d, 0x9d7d38, 0xa27a52, 0xc0626f, 0x69923f, 0x888378, 0x66963a,
  0xa97f56, 0x3f93c6, 0xc17641, 0x7c8cb1, 0x918d83, 0xdc6746, 0xb1855a, 0x9e8d6b, 0xb18831, 0x4f9caf, 0x927fd9, 0x73a045,
  0x29a9a8, 0x78a748, 0xcc8438, 0xbb9240, 0xc68971, 0x71a795, 0xb69666, 0xa19c93, 0x7eae4b, 0x9aa0aa, 0xeb7687, 0xc79e43,
  0xeb865f, 0x2abfae, 0xb0a893, 0xcaa275, 0x74b7c2, 0xd4a547, 0xbab3a2, 0xddac38, 0xd4b14f, 0x99c75b, 0xd2b16c, 0xfe9a52,
  0x86c7af, 0xf29ac0, 0xb5bac2, 0x2ddbbb, 0xe6b952, 0xc9c0ad, 0xddbe7f, 0x9ccfd3, 0xd3cbb8, 0xe8cd8a, 0xf8c959, 0x89e6e0,
  0xdcd3bd, 0xbbe7ee, 0xfddd66, 0xe7e1d2, 0xf6e3ab, 0xfff4a8, 0xfcf2d4, 0xeef3f8,
];
// end of the palette

/** Levels of each of red, green and blue in the table: 32 is too coarse for the dark tones. */
const N = 64;
/** The table is one square picture: the 64 tiles of a blue, 8 across. */
const SIDE = 512;

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4);

/** OKLab of an sRGB colour: distances between these are close to what the eye sees. */
export function toOklab(r: number, g: number, b: number): [number, number, number] {
  const x = LINEAR[r], y = LINEAR[g], z = LINEAR[b];
  const l = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z);
  const m = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z);
  const s = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** The place in the table of a colour, red first. */
export const paletteIndex = (r: number, g: number, b: number): number => {
  const step = (v: number) => ((v * (N - 1) + 127) / 255) | 0;
  return step(r) + N * (step(g) + N * step(b));
};

/** The table, RGBA bytes: for each place, the nearest colour of the palette. */
export function paletteTable(palette: readonly number[] = PALETTE): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(N * N * N * 4), words = new Uint32Array(out.buffer), count = palette.length;
  const lab = new Float32Array(count * 3), word = new Uint32Array(count), bytes = new Uint8Array(word.buffer);
  palette.forEach((c, i) => {
    lab.set(toOklab(c >> 16, (c >> 8) & 255, c & 255), i * 3);
    bytes.set([c >> 16, (c >> 8) & 255, c & 255, 255], i * 4);
  });
  const level = (v: number) => Math.round(v * 255 / (N - 1));
  let last = 0;
  for (let at = 0; at < N * N * N; at++) {
    const [L, a, b] = toOklab(level(at % N), level(((at / N) | 0) % N), level((at / (N * N)) | 0));
    // start from the neighbour's colour: most others are given up at their first difference
    let best = last, dl = L - lab[last * 3], da = a - lab[last * 3 + 1], db = b - lab[last * 3 + 2], most = dl * dl + da * da + db * db;
    for (let i = 0, k = 0; i < count; i++, k += 3) {
      dl = L - lab[k];
      let d = dl * dl;
      if (d >= most) continue;
      da = a - lab[k + 1], db = b - lab[k + 2];
      d += da * da + db * db;
      if (d < most) most = d, best = i;
    }
    words[at] = word[best];
    last = best;
  }
  // a colour of the palette stays itself, whatever its place in the table holds
  for (let i = palette.length - 1; i >= 0; i--) {
    const c = palette[i];
    words[paletteIndex(c >> 16, (c >> 8) & 255, c & 255)] = word[i];
  }
  return out;
}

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

  /** Of its canvas and of the picture given to the card. */
  get bytes(): number {
    return this.card ? this.card.canvas.width * this.card.canvas.height * 4 * 2 : 0;
  }

  /** Changes the colours of the whole picture on `ctx`. */
  apply(ctx: OffscreenCanvasRenderingContext2D): void {
    const { width: w, height: h } = ctx.canvas, card = this.card;
    if (!card || card.gl.isContextLost()) return this.byHand(ctx, w, h);
    this.run(card, card.program, ctx.canvas, w, h, {});
    ctx.drawImage(card.canvas, 0, 0);
  }

  /** Puts the window of the pixel art of `from` (`corner`, `span`, its px) over the whole of `to`, in these colours. */
  enlarge(from: OffscreenCanvasRenderingContext2D, to: OffscreenCanvasRenderingContext2D, corner: [number, number], span: [number, number]): void {
    const { width: w, height: h } = to.canvas, card = this.card;
    if (!card || card.gl.isContextLost()) {
      this.byHand(from, from.canvas.width, from.canvas.height);
      to.imageSmoothingEnabled = false;
      to.drawImage(from.canvas, corner[0], corner[1], span[0], span[1], 0, 0, w, h);
      return;
    }
    this.run(card, card.enlarge, from.canvas, w, h, { corner, span, grow: [Math.max(1, w / span[0]), Math.max(1, h / span[1])] });
    to.drawImage(card.canvas, 0, 0);
  }

  private run({ canvas, gl, scene, table }: Card, program: Program, from: OffscreenCanvas, w: number, h: number, values: Record<string, Uniform>): void {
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
    const scene = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE), table = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE);
    // the table as read: 8 tiles of blue across
    const laid = new Uint8Array(this.table.length);
    for (let i = 0; i < N * N * N; i++) {
      const r = i % N, g = ((i / N) | 0) % N, b = (i / (N * N)) | 0;
      laid.set(this.table.subarray(i * 4, i * 4 + 4), ((g + (b >> 3) * N) * SIDE + r + (b & 7) * N) * 4);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SIDE, SIDE, 0, gl.RGBA, gl.UNSIGNED_BYTE, laid);
    return { canvas, gl, program, enlarge, scene, table };
  }

  private byHand(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number): void {
    const picture = ctx.getImageData(0, 0, w, h), px = new Uint32Array(picture.data.buffer), data = picture.data;
    const colours = new Uint32Array(this.table.buffer);
    for (let i = 0; i < px.length; i++) px[i] = colours[paletteIndex(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])];
    ctx.putImageData(picture, 0, 0);
  }
}
