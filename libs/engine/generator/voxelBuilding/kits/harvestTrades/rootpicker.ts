/**
 * The rootpicker's house: a roof of turf, brown earth and green sods with tufts, root baskets and pulled roots in the
 * open corner, hanging roots in the opening, a big root on the mast.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp.ts";
import { box, cyl, type Rng } from "../hameauOutils.ts";
import { blade, floor, fringe, hash, type HarvestTrade, logWall, mast, onRoof, pent, raggedCourse, roofCrown } from "./common.ts";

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

export const ROOTPICKER: HarvestTrade = {
  kind: "rootpicker",
  palette: {
    roof_rootpicker: "#5e4a33", sod: "#5f7a3a", sodB: "#6f8f45", earth: "#6b4a2f", earthB: "#7a5a3a",
    leaf: "#5d7a34", leafB: "#77913f", root: "#c4702c", rootB: "#a4512f", dirt: "#4f3826",
    wicker: "#9a7544", wickerDark: "#735431", stone: "#a7a39a", stoneHi: "#c2beb4", stoneDark: "#85817a", pole: "#8a6b47",
  },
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
    floor("dirt"), ...pent("roof_rootpicker", "sodB", rng),
    ...rootBasket(-0.3, -0.36, rng), ...rootBasket(0.2, -0.42, rng),
    ...root(-0.05, -0.2, 0.04, 0.6, rng), ...root(0.12, -0.24, 0.04, 2.2, rng),
    // the digging stick leaning on the wall of the corner
    rod([0.28, -0.5, 0], [0.42, -0.2, 0.62], 0.024, 0.016, "pole", 6),
    ...[[-0.42, -0.2], [-0.1, -0.5], [0.05, -0.3]].map(([x, y]) => rock("earth", x, y, 0.03, 0.05, 0.04, 0.03, rng, 0.2, 0)),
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
  roofTop: (_params, shape) => [
    ...raggedCourse(shape, ["earth", "earthB"], -0.02, 0.12, 0.05),
    ...raggedCourse(shape, ["sod", "sodB", "earth"], 0.14, 0.3, 0.035),
    ...raggedCourse(shape, ["earthB", "sod", "earth"], 0.3, 0.44, 0.035),
    ...roofCrown(shape, "earthB"),
    ...fringe(shape, ["sod", "earthB"]),
    // tufts and a few leaves, small stones here and there
    ...onRoof(shape, 16, 21).map(([x, y, z], i) =>
      i % 4 === 0 ? box("leaf", 0.05, 0.02, 0.035, x, y, z + 0.01, hash(i, 2) * 3) : box(i % 2 ? "sodB" : "earth", 0.05, 0.04, 0.025, x, y, z, hash(i, 4) * 3)),
    ...onRoof(shape, 5, 27).map(([x, y, z]) => box("stone", 0.05, 0.045, 0.035, x, y, z + 0.01)),
  ],
};
