/**
 * The night of pixel art, pure: each colour of the palette at each step of light, from the blue of the night (0) to the
 * heart of a lamp (TOP), taken among the colours of the palette and a few of the night. Read by nightPass.ts.
 */
import { LEVELS, PALETTE, paletteTable, toOklab } from "./pixelPalette.ts";
import { NIGHT_COLOURS } from "./pixelNightColours.ts";

export { NIGHT_COLOURS };

/** What a full night without a lamp multiplies the colours by, fine pictures and pixel art. */
export const DARK: readonly [number, number, number] = [.17, .22, .42];

/** The most light at night, part of daylight's, however many lamps: bent from KNEE on, never over CEIL. */
export const KNEE = 0.74, CEIL = 0.8;
export const bent = (x: number): number => x <= KNEE ? x : KNEE + (CEIL - KNEE) * (x - KNEE) / (x - KNEE + CEIL - KNEE);

/** The step of the most light: there are TOP + 1. */
export const TOP = 12;
type V3 = [number, number, number];
/** At full night, what a colour is multiplied by: the blue of the night, then the amber of a lamp; the steps lie between. */
const MAIN: V3[] = [[...DARK], [.70, .66, .68], [.93, .83, .69], [1.18, 1.06, .80], [1.42, 1.26, .92]];
/** The same under an open fire, orange, and under a white or blue lamp. */
const FIRE: V3[] = [[...DARK], [.76, .50, .52], [1.06, .60, .44], [1.34, .70, .42], [1.56, .84, .48]];
const COLD: V3[] = [[...DARK], [.52, .70, 1.00], [.62, .88, 1.30], [.78, 1.08, 1.65], [.98, 1.30, 1.90]];
/** The lights of the night, in the order of their tables on the card (nightPass.ts), and the colour of each: a lamp takes the nearest. */
export const TONES = {
  lamp: [1, .76, .48], fire: [1, .42, .18], cold: [.87, .94, 1], red: [1, .31, .28], yellow: [1, .89, .29], green: [.35, 1, .5],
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
/** An open fire and the orange of the homes: embers from the edge to the heart, one every third step, over the ground's own colour. */
const EMBER = [0x7a3a22, 0xa04420, 0xc85424, 0xf0a830], EMBER_DIM = [.5, .66, .84, 1], EMBER_PART = .68;
/** The lightness of bare earth: what is paler or darker than it stays so under the embers. */
const EARTH = 118;
/** No ember is redder than this: past it, pale straw turned salmon. */
const EMBER_MOST = 204;
/** The moon on a place no lamp reaches, added in pixel art: under it the dark greens of the lawns fell on one. */
const MOON: V3 = [5, 11, 15];
const rgb = (c: number): V3 => [c >> 16, (c >> 8) & 255, c & 255];
const lum = ([r, g, b]: readonly number[]) => .3 * r + .59 * g + .11 * b;

/** Every colour a night may show, as bytes and in OKLab side by side: a table looks each of its colours up among them. */
const KNOWN = [...PALETTE, ...NIGHT_COLOURS];
const LABS = new Float64Array(KNOWN.flatMap((c) => toOklab(...rgb(c))));

/** A colour of the day at this height of the embers (1 to EMBER.length); `dark`: the same without a lamp. */
function embers(day: V3, dark: V3, at: number, night: number): number[] {
  const i = Math.max(0, Math.min(EMBER.length - 2, Math.floor(at - 1))), t = Math.max(0, at - 1 - i), seen = Math.min(1, at);
  const own = Math.min(1.12, Math.max(.7, Math.sqrt(lum(day) / EARTH)));
  const from = rgb(EMBER[i]), to = rgb(EMBER[i + 1]), dim = EMBER_DIM[i] + (EMBER_DIM[i + 1] - EMBER_DIM[i]) * t;
  const under = day.map((v, c) => v * dim * (1 - EMBER_PART) + (from[c] + (to[c] - from[c]) * t) * own * EMBER_PART);
  const most = at < EMBER.length ? Math.min(1, EMBER_MOST / Math.max(...under)) : 1;
  return day.map((v, c) => {
    const lit = under[c] * most;
    return Math.min(255, Math.round(v + (dark[c] + (lit - dark[c]) * seen - v) * night));
  });
}

/** The colour of the day `c` under this light at step `s`, before it is taken among the colours known. */
export function nightColour(c: number, tone: Tone, s: number, n: number, step: V3 = stepsOfTone(tone)[s]): V3 {
  const own = OWN[tone], light = TONES[tone];
  // a coloured light is seen on the grass too: near it, part of each colour gives way to the light's
  const [r, g, u] = rgb(c), grey = lum([r, g, u]) * 1.35;
  const part = (own ? 0 : TINT) * n * s / TOP;
  const of = (v: number, k: number) => Math.min(255, Math.round(v * (1 + (step[k] - 1) * n) * (1 - part) + grey * light[k] * part + MOON[k] * n * (1 - s / TOP)));
  let o = [of(r, 0), of(g, 1), of(u, 2)], k = 1;
  if (tone === "fire" && s) o = embers([r, g, u], o as V3, s / TOP * EMBER.length, n);
  else {
    const x = Math.max(...o) / Math.max(r, g, u, 1), held = x > KNEE ? bent(x) : x;
    if (s && x) k = 1 + (held / x - 1) * n;
  }
  return o.map((v) => Math.round(v * k)) as V3;
}
const stepsOfTone = (tone: Tone): V3[] => stepsOf(OWN[tone] ?? under(TONES[tone]));

/** RGBA bytes, PALETTE.length wide and TOP + 1 high: for each step and colour of the day, the colour shown at this night. */
export function nightTable(night: number, tone: Tone = "lamp"): Uint8Array<ArrayBuffer> {
  const n = Math.min(1, Math.max(0, night)), wide = PALETTE.length, out = new Uint8Array(wide * (TOP + 1) * 4);
  stepsOfTone(tone).forEach((step, s) =>
    PALETTE.forEach((c, i) => {
      const [L, a, b] = toOklab(...nightColour(c, tone, s, n, step));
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
