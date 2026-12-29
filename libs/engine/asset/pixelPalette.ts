/**
 * The one palette of pixel art, computed from the sheets and the ground of the game by iso-game/tools/pixelPalette.ts, and
 * the nearest of its colours (in OKLab) for each of 64 x 64 x 64 colours. Pure: the drawing (palette.ts) and the sheets
 * made smaller at publish time share it.
 */

// palette: written by iso-game/tools/pixelPalette.ts
export const PALETTE: readonly number[] = [
  0x141319, 0x231f21, 0x1c243c, 0x312926, 0x2b3138, 0x412d1f, 0x3b3129, 0x2a364c, 0x512a28, 0x25442b, 0x353d46, 0x433b31,
  0x2b317f, 0x632c20, 0x513c31, 0x36445e, 0x5b3f29, 0x48494e, 0x255650, 0x1b536f, 0x463c9b, 0x604931, 0x35592f, 0x783a34,
  0x5c4f49, 0x47526a, 0x6b4c30, 0x744642, 0x3c5f38, 0x62532f, 0x186361, 0x4f5863, 0x82442e, 0x4a5096, 0x6e5521, 0x71563a,
  0x41683d, 0x605d59, 0x99412f, 0x505f8b, 0x8e4d37, 0x5b636b, 0x516a79, 0x7f5f40, 0x41725f, 0x487536, 0x6b6760, 0x806429,
  0x1c7972, 0x925b33, 0x7d6c4f, 0xad4f38, 0x736f68, 0x5a7d36, 0x51813a, 0x936a44, 0x6e757d, 0x84763e, 0x697694, 0x946f4b,
  0x787a71, 0x3380b4, 0xc84c35, 0x5c8a37, 0xab6943, 0x209086, 0x907c5a, 0x7b818d, 0x9d7d38, 0xa27a52, 0xc0626f, 0x69923f,
  0x888378, 0x66963a, 0xa97f56, 0x3f93c6, 0xc17641, 0x7c8cb1, 0x918d83, 0xdc6746, 0xb1855a, 0x9e8d6b, 0xb18831, 0x4f9caf,
  0x927fd9, 0x73a045, 0x29a9a8, 0x78a748, 0xcc8438, 0xbb9240, 0xc68971, 0x71a795, 0xb69666, 0xa19c93, 0x7eae4b, 0x9aa0aa,
  0xeb7687, 0xc79e43, 0xeb865f, 0x85b74f, 0x2abfae, 0xb0a893, 0xcaa275, 0x74b7c2, 0x8cbd53, 0xd4a547, 0x92c257, 0xbab3a2,
  0xddac38, 0xd4b14f, 0x99c75b, 0xd2b16c, 0xfe9a52, 0x86c7af, 0xf29ac0, 0xb5bac2, 0x2ddbbb, 0xe6b952, 0xc9c0ad, 0xddbe7f,
  0x9ccfd3, 0xd3cbb8, 0xe8cd8a, 0xf8c959, 0x89e6e0, 0xdcd3bd, 0xbbe7ee, 0xfddd66, 0xe7e1d2, 0xf6e3ab, 0xfff4a8, 0xfcf2d4,
  0xeef3f8,
];
// end of the palette

/** Levels of each of red, green and blue in the table: 32 is too coarse for the dark tones. */
export const LEVELS = 64;
const N = LEVELS;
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

/** Gives each px its colour of the palette; its alpha stays. */
export function snapColours(rgba: Uint8Array | Uint8ClampedArray, table: Uint8Array = paletteTable()): void {
  for (let i = 0; i < rgba.length; i += 4) {
    if (!rgba[i + 3]) continue;
    const at = paletteIndex(rgba[i], rgba[i + 1], rgba[i + 2]) * 4;
    rgba[i] = table[at], rgba[i + 1] = table[at + 1], rgba[i + 2] = table[at + 2];
  }
}
