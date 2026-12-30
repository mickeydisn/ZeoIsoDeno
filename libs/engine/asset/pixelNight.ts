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
/** The lights of the night, in the order of their tables on the card (nightPass.ts). */
export const TONES = ["lamp", "fire", "cold"] as const;
export type Tone = typeof TONES[number];
const stepsOf = (main: V3[]): V3[] =>
  Array.from({ length: TOP + 1 }, (_, i) => {
    const t = i / TOP * (main.length - 1), k = Math.min(main.length - 2, Math.floor(t));
    return main[k].map((v, n) => v + (main[k + 1][n] - v) * (t - k)) as V3;
  });
const STEPS: Record<Tone, V3[]> = { lamp: stepsOf(MAIN), fire: stepsOf(FIRE), cold: stepsOf(COLD) };

/** How much a light (0..1 each) is a fire's and how much a cold one, 0..1; neither: a warm lamp. */
export function toneOf([r, , b]: readonly [number, number, number]): { fire: number; cold: number } {
  const part = (v: number) => Math.max(0, Math.min(1, v * 8));
  return { fire: part(.36 - b), cold: part(b - r) };
}

const rgb = (c: number): V3 => [c >> 16, (c >> 8) & 255, c & 255];

/** RGBA bytes, PALETTE.length wide and TOP + 1 high: for each step and colour of the day, the colour shown at this night. */
export function nightTable(night: number, tone: Tone = "lamp"): Uint8Array<ArrayBuffer> {
  const n = Math.min(1, Math.max(0, night)), wide = PALETTE.length, colours = [...PALETTE, ...NIGHT_COLOURS];
  const labs = colours.map((c) => toOklab(...rgb(c))), out = new Uint8Array(wide * (TOP + 1) * 4);
  STEPS[tone].forEach((step, s) =>
    PALETTE.forEach((c, i) => {
      const [L, a, b] = toOklab(...rgb(c).map((v, k) => Math.min(255, Math.round(v * (1 + (step[k] - 1) * n)))) as V3);
      let best = 0, most = Infinity;
      labs.forEach(([l, p, q], at) => {
        // the hue counts more than the lightness
        const d = (L - l) ** 2 + (1.7 * (a - p)) ** 2 + (1.7 * (b - q)) ** 2;
        if (d < most) most = d, best = at;
      });
      out.set([...rgb(colours[best]), 255], (s * wide + i) * 4);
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
