/**
 * The stone viaduct of a long or high bridge: on each tile one arch between two
 * half piers (two tiles make a whole one), a parapet with its little pillars, and
 * the rails or the roadway on top; 0 to 5 levels above the water. Facing +x, sheet px. Pure.
 */
import { bar, box, type Poly } from "../solid.ts";
import { GAUGE } from "./track.ts";

const SHADOW = 0x6b6358, STONE = 0xc3b9a6, STONE_B = 0xb3a893, DARK_STONE = 0x8f8575, CAP = 0xdcd4c2, WOOD_DARK = 0x6b4a30, STEEL = 0xdfe4ec;
/** Where the piers stand, below the bank of level 0. */
const FOOT = -18;
/** Half the length of a tile, half the width of the deck, half a pier at each end. */
const END = 45.5, SIDE = 41, PIER = 10;

const both = (f: (side: number) => Poly[]): Poly[] => [...f(1), ...f(-1)];

/** The wall of one side over the arch: slices from the curve of the arch to the deck, the ring of stones under them. */
function arch(y: number, top: number): Poly[] {
  const half = END - PIER, rise = Math.min(half, Math.max(6, top - FOOT - 9)), spring = top - 6 - rise, slices = 10, step = (2 * half) / slices;
  const curve = (x: number) => spring + rise * Math.sqrt(Math.max(0, 1 - (x / half) ** 2));
  return Array.from({ length: slices }, (_, i) => {
    const x = -half + step * (i + 0.5), low = curve(x);
    return [
      ...box([x, y, (low + 3 + top) / 2], [step, 7, Math.max(1, top - low - 3)], i % 2 ? STONE : STONE_B),
      ...bar([x - step / 2, y, curve(x - step / 2) + 1.5], [x + step / 2, y, curve(x + step / 2) + 1.5], 4.2, 4.2, i % 2 ? CAP : DARK_STONE, 4),
    ];
  }).flat();
}

/** The roadway at `z`: the setts of a paved path (track.ts), every other row shifted, on their joints. */
function paving(z: number): Poly[] {
  const rows = 6, long = (2 * END) / 6, wide = (2 * SIDE - 4) / rows, tones = [0xb0b3bb, 0x9da1ab, 0xc1c3c9];
  return [
    ...box([0, 0, z], [2 * END, 2 * SIDE, 1], 0x7b7e88),
    ...Array.from({ length: rows }, (_, j) => {
      const y = -SIDE + 2 + wide * (j + 0.5), shift = j & 1 ? long / 2 : 0;
      return Array.from({ length: 7 }, (_, i) => {
        // cut at the ends of the tile, so two pieces meet on a joint
        const a = Math.max(-END, -END + long * i - shift), b = Math.min(END, -END + long * (i + 1) - shift);
        return b - a < 2 ? [] : box([(a + b) / 2, y, z + 1], [b - a - 1.6, wide - 1.6, 1], tones[(i * 2 + j) % 3]);
      }).flat();
    }).flat(),
  ];
}

/** The deck of level `n`: what the rails or the roadway lie on, and its parapet. */
function span(n: number, rails: boolean): Poly[] {
  // the rails stay at the level of the banks, the roadway a plank's thickness over them
  const top = 26 * n - (rails ? 6 : -4), high = 16;
  return [
    ...both((s) => [
      ...box([s * (END - PIER / 2), 0, (FOOT + top) / 2], [PIER, 2 * SIDE - 4, top - FOOT], DARK_STONE),
      ...box([s * (END - PIER / 2), 0, FOOT + 3], [PIER + 4, 2 * SIDE + 4, 6], STONE_B),
    ]),
    ...both((s) => arch(s * (SIDE - 4), top)),
    // the shade under the vault, so that the arch reads as one
    ...box([0, 0, (FOOT + top - 8) / 2], [2 * (END - PIER), 2, Math.max(1, top - 8 - FOOT)], SHADOW),
    ...rails ? box([0, 0, top + 1.5], [2 * END, 2 * SIDE, 3], 0x9a8e7a) : paving(top + 1.5),
    ...rails
      ? [
        ...[-33, -11, 11, 33].flatMap((x) => box([x, 0, top + 4], [9, 72, 2], WOOD_DARK)),
        ...both((s) => box([0, s * GAUGE * 90.5, top + 6.5], [2 * END, 5, 3], STEEL)),
      ]
      : [],
    // a ledge under the parapet: the deck stands apart from the arches
    ...both((s) => box([0, s * (SIDE + 2), top - 1], [2 * END, 9, 4], CAP)),
    ...both((s) => [
      ...box([0, s * (SIDE + 1), top + high / 2], [2 * END, 6, high], STONE),
      ...box([0, s * (SIDE + 1), top + high + 1.5], [2 * END, 9, 3], CAP),
      ...both((e) => [...box([e * (END - 4), s * (SIDE + 1), top + high / 2 + 4], [8, 10, high + 8], STONE_B), ...box([e * (END - 4), s * (SIDE + 1), top + high + 10], [10, 12, 4], CAP)]),
    ]),
  ];
}

/** `bridge_viaduct_rail` and `bridge_viaduct_mid` (a roadway), then `..._up1` to `_up5`. */
export const VIADUCTS: Record<string, () => Poly[]> = Object.fromEntries(
  ["rail", "mid"].flatMap((part) => [0, 1, 2, 3, 4, 5].map((n) => [`bridge_viaduct_${part}${n ? `_up${n}` : ""}`, () => span(n, part === "rail")])),
);
