/**
 * The rootpicker's house: root baskets and pulled roots in its stall, a digging stick, roots hanging in the
 * opening and on the wall, a big root on the mast.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp.ts";
import { box, cyl, type Rng } from "../hameauOutils.ts";
import { blade, floor, type HarvestTrade, logWall, mast } from "./common.ts";
import { bar, plate, roundel } from "../slimParts.ts";
import { ragged, roofPatch, surfaceZ } from "../slimRoofs.ts";

/** A point of the sign's plane (x = -y): u to the right, z up. */
const p = (u: number, z: number): Vec3 => [u * Math.SQRT1_2, -u * Math.SQRT1_2, z];

/** A basket of wicker, its rim and its bands. */
function basket(x: number, y: number, r: number, h: number, inside: string): Primitive[] {
  const out: Primitive[] = [cyl("wicker", r * 0.78, h, x, y, 0, 12, r), cyl(inside, r * 0.86, 0.02, x, y, h - 0.015, 12)];
  for (const [z, k] of [[h, 1.02], [h * 0.55, 0.93]] as const) {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6, b = ((i + 1) * Math.PI) / 6;
      out.push(rod([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, z], [x + Math.cos(b) * r * k, y + Math.sin(b) * r * k, z], 0.022, 0.022, "wickerDark", 4));
    }
  }
  return out;
}

/** A root lying: an orange taper, a tuft of leaves at its head. */
const root = (x: number, y: number, z: number, a: number, rng: Rng): Primitive[] => [
  rod([x, y, z], [x + Math.cos(a) * 0.15, y + Math.sin(a) * 0.15, z], 0.04, 0.008, rng() < 0.35 ? "rootB" : "root", 6),
  rock("leaf", x - Math.cos(a) * 0.02, y - Math.sin(a) * 0.02, z + 0.015, 0.035, 0.035, 0.03, rng, 0.3, 0),
];

/** A basket heaped with roots. */
const rootBasket = (x: number, y: number, rng: Rng): Primitive[] => [
  ...basket(x, y, 0.16, 0.18, "dirt"),
  ...Array.from({ length: 7 }, (_, i) => root(x - 0.05 + (rng() - 0.5) * 0.1, y + (rng() - 0.5) * 0.14, 0.2 + i * 0.008, rng() * 6.28, rng)).flat(),
];

/** The bunch of leaves of a root, `k` times its size. */
const tops = (x: number, y: number, z: number, k: number): Primitive[] => [
  rod([x, y, z - 0.02 * k], [x, y, z + 0.26 * k], 0.05 * k, 0.012 * k, "leafB", 5),
  ...[0.3, 1.55, 2.8, 4.1, 5.35].map((a, i) => rod([x, y, z], [x + Math.cos(a) * 0.15 * k, y + Math.sin(a) * 0.15 * k, z + (0.17 + (i % 2) * 0.05) * k], 0.02 * k, 0.05 * k, i % 2 ? "leafB" : "leaf", 5)),
];
const stones = (at: [number, number, number, number][]): Primitive[] => at.map(([x, y, z, r], i) => rock(i % 2 ? "stoneHi" : "stoneDark", x, y, z, r, r * 0.8, r * 0.75, () => 0.35, 0.2, 0));
/** A wall along N of field stones banked with earth and turf, leaning on the house. */
const bank = (closed = true): Primitive[] => [
  { shape: "hull", role: "earth", planes: [[1, 0, 0, 0.5], [-1, 0, 0, 0.5], [0, 1, 0, -0.38], [0, 0, -1, 0], [0, 0, 1, 1.02], [0, -1, 0.14, 0.62]] },
  { shape: "hull", role: "turfDark", planes: [[1, 0, 0, 0.5], [-1, 0, 0, 0.5], [0, 1, 0, -0.38], [0, 0, -1, 0], [0, 0, 1, 0.2], [0, -1, 0.3, 0.66]] },
  ...(closed ? [[-0.34, 0.34], [-0.12, 0.28], [0.13, 0.33], [0.36, 0.29], [-0.24, 0.52], [0.02, 0.5], [0.27, 0.53], [-0.37, 0.72], [0.4, 0.74]] : []).map(([x, z], i) => rock(i % 3 ? "stoneHi" : "stoneDark", x, -0.6 + z * 0.14, z, 0.11, 0.05, 0.085, () => 0.3 + (i % 4) * 0.12, 0.18, 0)),
];
/** The round door of the cellar in its ring of wood. */
const burrow = (): Primitive[] => [
  roundel("cut", 0.12, 0, 0.42, 0.42, -0.62, 14), roundel("doorGreen", 0.06, 0, 0.42, 0.34, -0.67, 14), ...[-0.12, 0.06].map((x) => bar("earthDark", 0.02, [x, 0.12], [x + 0.001, 0.72], 0.018, -0.705)),
  box("earthDark", 0.05, 0.05, 0.05, 0.2, -0.71, 0.4), plate("stoneHi", 0.22, [[-0.34, 0], [-0.3, 0.06], [0.3, 0.06], [0.34, 0]], -0.72),
];
const porthole = (): Primitive[] => [roundel("cut", 0.1, 0, 0.55, 0.23, -0.58), roundel("glass", 0.05, 0, 0.55, 0.17, -0.63), bar("cut", 0.02, [-0.17, 0.55], [0.17, 0.55], 0.03, -0.66), bar("cut", 0.02, [0, 0.38], [0.001, 0.72], 0.03, -0.66)];

export const ROOTPICKER: HarvestTrade = {
  kind: "rootpicker",
  palette: { turf: "#6f9440", turfDark: "#54752f", turfPale: "#8bab4e", earthDark: "#4a3524", doorGreen: "#c98a2f",
    roof_rootpicker: "#5e4a33", sodB: "#6f8f45", earth: "#6b4a2f",
    leaf: "#5d7a34", leafB: "#77913f", root: "#c4702c", rootB: "#a4512f", dirt: "#4f3826",
    wicker: "#9a7544", wickerDark: "#735431", stoneHi: "#c2beb4", stoneDark: "#85817a", pole: "#8a6b47",
  },
  stripe: "sodB",
  wall: logWall,
  goods: (rng) => [
    // the pole the roots hang from, and the roots with their leaves at the tips
    rod([-0.42, -0.5, 0.66], [0.42, -0.5, 0.66], 0.018, 0.018, "polePale", 5),
    ...[-0.34, -0.2, -0.06, 0.08, 0.22, 0.36].flatMap((x) => {
      const len = 0.26 + rng() * 0.16;
      return [rod([x, -0.5, 0.66], [x + 0.02, -0.48, 0.66 - len], 0.02, 0.012, "rootB", 5), rock("leaf", x + 0.02, -0.48, 0.66 - len, 0.035, 0.035, 0.03, rng, 0.3, 0)];
    }),
    ...rootBasket(-0.24, -0.46, rng),
    ...basket(0.3, -0.44, 0.13, 0.14, "dirt"),
  ],
  works: (rng) => [
    floor("dirt"),
    ...rootBasket(-0.24, -0.53, rng), ...rootBasket(0.16, -0.55, rng),
    ...root(-0.06, -0.66, 0.05, 0.3, rng), ...root(0.28, -0.66, 0.05, 2.8, rng),
    // the digging stick leaning on the frame of the bay
    rod([0.32, -0.6, 0], [0.41, -0.47, 0.66], 0.024, 0.016, "pole", 6),
    ...[[-0.4, -0.65], [-0.02, -0.5], [0.34, -0.5]].map(([x, y]) => rock("earth", x, y, 0.04, 0.05, 0.04, 0.03, rng, 0.2, 0)),
  ],
  emblem: () => [
    ...mast(),
    // a great orange root, point down, under its bunch of leaves
    blade("root", 0.095, [[-0.19, 2.3], [-0.08, 2.36], [0.08, 2.36], [0.19, 2.3], [0.02, 1.82], [-0.02, 1.82]]),
    ...[2.2, 2.05].map((z, i) => blade("rootB", 0.1, [[-0.1 + i * 0.03, z + 0.02], [0.03, z + 0.02], [0.03, z - 0.01], [-0.1 + i * 0.03, z - 0.01]])),
    blade("leaf", 0.06, [[-0.05, 2.35], [-0.3, 2.5], [-0.32, 2.64], [-0.14, 2.58]]),
    blade("leafB", 0.07, [[-0.05, 2.35], [-0.09, 2.62], [0, 2.74], [0.09, 2.62], [0.05, 2.35]]),
    blade("leaf", 0.06, [[0.05, 2.35], [0.14, 2.58], [0.32, 2.64], [0.3, 2.5]]),
  ],
  // a peg on the wall, a bunch of roots hung from it, their leaves at the tips
  mark: () => [
    rod([0.15, -0.56, 0.96], [0.45, -0.56, 0.96], 0.012, 0.012, "pole", 5),
    ...[0.2, 0.28, 0.36, 0.43].flatMap((x, i) => {
      const tip = 0.8 + (i % 2) * 0.04;
      return [rod([x, -0.56, 0.95], [x + 0.01, -0.565, tip], 0.014, 0.008, i % 2 ? "rootB" : "root", 5), box("leaf", 0.04, 0.02, 0.03, x + 0.01, -0.565, tip + 0.01)];
    }),
  ],
  own: {
    // a mound of turf over walls banked with earth: a cellar one walks into
    look: {
      base: "turf",
      cover: (t) => [
        ...ragged(t, ["turfDark", "turf"], -0.04, 0.24, 0.05, 6), ...ragged(t, ["turfPale", "turf"], 0.32, 0.6, 0.03, 6), ...ragged(t, ["turf", "turfPale"], 0.72, 0.97, 0.025, 6),
      ],
      trim: { band: "earthDark", gutter: "earth", ridge: "turfDark", thick: 0.05 },
    },
    wall: (how) => [...bank(), ...(how === "door" ? burrow() : how === "window" ? porthole() : [])],
    open: (rng) => [
      ...bank(false), box("wPit", 0.82, 0.04, 0.64, 0, -0.575, 0.05), box("cut", 0.98, 0.18, 0.1, 0, -0.58, 0.68), ...[-0.43, 0.43].map((x) => box("logA", 0.1, 0.16, 0.7, x, -0.58, 0)),
      ...ROOTPICKER.goods(rng).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1] - 0.14, p.pos![2]] as Vec3 })),
    ],
    corner: () => [{ shape: "lathe", sides: 7, role: "earth", pos: [-0.46, -0.46, 0], profile: [[0.24, 0], [0.19, 0.5], [0.13, 1.02], [0, 1.02]] }, ...stones([[-0.6, -0.56, 0.05, 0.11], [-0.64, -0.36, 0.04, 0.08], [-0.4, -0.66, 0.04, 0.08]])],
    // what grows on the roof: rows of leaves with the head of a root under them
    top: (cell, t) => {
      const spots: [number, number][] = cell === 7 ? [[0.1, 0.3], [0.3, 0.05]] : cell === 0 ? [[-0.25, 0.2], [0.2, -0.22], [0.1, 0.32]] : [[-0.28, -0.14], [0.24, -0.06], [-0.05, 0.2]];
      return spots.flatMap(([x, y]) => [rod([x, y, surfaceZ(t, x, y) - 0.06], [x, y, surfaceZ(t, x, y) + 0.07], 0.045, 0.06, "root", 6), ...tops(x, y, surfaceZ(t, x, y) + 0.05, 0.6)]);
    },
    // the root itself, as big as a man, pulled half out of the roof
    tip: () => [
      rock("earthDark", 0, 0, -0.02, 0.31, 0.31, 0.14, () => 0.4, 0.2, 1),
      { shape: "lathe", sides: 9, role: "root", pos: [0, 0, -0.4], profile: [[0.1, 0], [0.17, 0.4], [0.27, 0.9], [0.22, 1.05], [0.08, 1.1], [0, 1.1]] },
      ...[0.14, 0.3, 0.44].map((z, i) => cyl("rootB", 0.206 + i * 0.03, 0.025, 0, 0, z, 9)), ...tops(0, 0, 0.67, 1.8),
    ],
  },
};
