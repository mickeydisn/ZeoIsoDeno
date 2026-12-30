/**
 * The night of pixel art, pure: each colour of the palette at each step of light, from the blue of the night (0) to the
 * heart of a lamp (TOP), taken among the colours of the palette and a few of the night. Read by nightPass.ts.
 */
import { LEVELS, PALETTE, paletteTable, toOklab } from "./pixelPalette.ts";

/** Chosen from the villages of ages 2, 4, 5, 6, 7 for what the day palette lacks at night; two set by hand, blue where the count gave violet. */
export const NIGHT_COLOURS: readonly number[] = [
  0xb3db45, 0x245ba1, 0x3b809a, 0xfff956, 0xc5e9b1, 0x97bc3c, 0x2b678e, 0xffb848, 0x3cf1a0, 0x243573, 0xf66434, 0x194995,
  0x345334, 0x1a3327, 0x45939d, 0xcded50, 0xffff8d, 0xa3ca3f, 0x8bad3c, 0x30b386, 0xed9f4f, 0x6a86c8, 0x4c6b2f, 0x54afae, 0x2c4f36, 0x173a7c,
  // the lawns under a cold lamp: without them they jumped from yellow green to emerald
  0x4f9468, 0x62ad7a, 0x7cc793, 0x9cdcae,
  // and under the crystals: blue, turquoise, violet, red, pink
  0x4a80a8, 0x5f9fd0, 0x45b09a, 0x62d0b8, 0x7468a8, 0x9484cc, 0xa85848, 0xd0705c, 0xb87898, 0xd896b8,
  // the lawns, the trees and the earth under the moon: with less, all the greens fell on three
  0x1d3b34, 0x20432e, 0x2e5532, 0x345b3b, 0x396341, 0x3f6c47, 0x45714e, 0x292423, 0x333132, 0x423c3a, 0x504c4d, 0x525558, 0x5b5c65,
];

/** The step of the most light: there are TOP + 1. */
export const TOP = 12;
type V3 = [number, number, number];
/** At full night, what a colour is multiplied by: the blue of the night, then the amber of a lamp; the steps lie between. */
const MAIN: V3[] = [[.45, .57, .86], [.70, .66, .68], [.93, .83, .69], [1.18, 1.06, .80], [1.42, 1.26, .92]];
/** The same under an open fire, orange, and under a white or blue lamp. */
const FIRE: V3[] = [[.45, .57, .86], [.76, .62, .60], [1.06, .76, .52], [1.34, .92, .54], [1.56, 1.10, .62]];
const COLD: V3[] = [[.45, .57, .86], [.52, .70, 1.00], [.62, .88, 1.30], [.78, 1.08, 1.65], [.98, 1.30, 1.90]];
/** The lights of the night, in the order of their tables on the card (nightPass.ts), and the colour of each: a lamp takes the nearest. */
export const TONES = {
  lamp: [1, .76, .48], fire: [1, .55, .22], cold: [.87, .94, 1], red: [1, .31, .28], yellow: [1, .89, .29], green: [.35, 1, .5],
  teal: [.28, 1, .9], blue: [.31, .6, 1], violet: [.63, .45, 1], pink: [1, .48, .8],
} as const;
export type Tone = keyof typeof TONES;
/** The steps of a light without its own: from the blue of the night to its colour, brighter and brighter. */
const under = (c: readonly number[]): V3[] => [0, .25, .5, .75, 1].map((t) => c.map((v, n) => MAIN[0][n] * (1 - t) + (.42 + 1.28 * v) * t) as V3);
const stepsOf = (main: V3[]): V3[] =>
  Array.from({ length: TOP + 1 }, (_, i) => {
    const t = i / TOP * (main.length - 1), k = Math.min(main.length - 2, Math.floor(t));
    return main[k].map((v, n) => v + (main[k + 1][n] - v) * (t - k)) as V3;
  });
const OWN: Partial<Record<Tone, V3[]>> = { lamp: MAIN, fire: FIRE, cold: COLD };

/** Of a colour in the heart of a coloured light, what is only that light. */
const TINT = .55;
const rgb = (c: number): V3 => [c >> 16, (c >> 8) & 255, c & 255];

/** Every colour a night may show, as bytes and in OKLab side by side: a table looks each of its colours up among them. */
const KNOWN = [...PALETTE, ...NIGHT_COLOURS];
const LABS = new Float64Array(KNOWN.flatMap((c) => toOklab(...rgb(c))));

/** RGBA bytes, PALETTE.length wide and TOP + 1 high: for each step and colour of the day, the colour shown at this night. */
export function nightTable(night: number, tone: Tone = "lamp"): Uint8Array<ArrayBuffer> {
  const n = Math.min(1, Math.max(0, night)), wide = PALETTE.length, out = new Uint8Array(wide * (TOP + 1) * 4);
  const own = OWN[tone], light = TONES[tone];
  stepsOf(own ?? under(light)).forEach((step, s) =>
    PALETTE.forEach((c, i) => {
      // a coloured light is seen on the grass too: near it, part of each colour gives way to the light's
      const [r, g, u] = rgb(c), grey = (.3 * r + .59 * g + .11 * u) * 1.35, part = own ? 0 : TINT * n * s / TOP;
      const of = (v: number, k: number) => Math.min(255, Math.round(v * (1 + (step[k] - 1) * n) * (1 - part) + grey * light[k] * part));
      const [L, a, b] = toOklab(of(r, 0), of(g, 1), of(u, 2));
      let best = 0, most = Infinity;
      for (let at = 0, k = 0; k < LABS.length; at++, k += 3) {
        const l = L - LABS[k], light = l * l;
        if (light >= most) continue;
        // the hue counts more than the lightness
        const p = 1.7 * (a - LABS[k + 1]), q = 1.7 * (b - LABS[k + 2]), d = light + p * p + q * q;
        if (d < most) most = d, best = at;
      }
      const shown = KNOWN[best], to = (s * wide + i) * 4;
      out[to] = shown >> 16, out[to + 1] = (shown >> 8) & 255, out[to + 2] = shown & 255, out[to + 3] = 255;
    })
  );
  return out;
}

/** For each place of the day's table (`paletteIndex`), the number of its colour in the palette: one byte each. */
export function dayIndexes(table: Uint8Array = paletteTable()): Uint8Array<ArrayBuffer> {
  const at = new Map(PALETTE.map((c, i) => [c, i])), out = new Uint8Array(LEVELS ** 3);
  for (let i = 0; i < out.length; i++) out[i] = at.get(table[i * 4] << 16 | table[i * 4 + 1] << 8 | table[i * 4 + 2]) ?? 0;
  return out;
}
