/**
 * The seed house of age 4 (kind seed4): the city's clinker walls under a great glasshouse roof, shelves of seedlings in
 * pots all along the walls, trays in the bays, a water tank on the side, a giant sprout in its pot over the gable.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp.ts";
import { box, cyl, type Rng } from "../hameauOutils.ts";
import { bar, plate } from "../slimParts.ts";
import { ribs, type RoofTile, rows } from "../slimRoofs.ts";
import { hash } from "../harvestTrades/common.ts";
import { city4 } from "./city4.ts";

/** A pot of clay with its young plant at (x, y, z). */
const pot = (x: number, y: number, z: number, i: number, k = 1): Primitive[] => [
  { shape: "frustum", r0: 0.035 * k, r1: 0.055 * k, h: 0.085 * k, sides: 7, role: "sdClay", pos: [x, y, z] },
  rock(i % 2 ? "sdLeaf" : "sdLeafB", x, y, z + 0.13 * k, 0.065 * k, 0.05 * k, (0.05 + hash(i, 3) * 0.04) * k, () => 0.4, 0.25, 0),
];
/** A shelf of pots from x0 to x1 at z. */
const shelf = (x0: number, x1: number, z: number, y = -0.57): Primitive[] => {
  const n = Math.max(1, Math.round((x1 - x0) / 0.12)), w = (x1 - x0) / n;
  return [box("timberB", x1 - x0 + 0.03, 0.11, 0.025, (x0 + x1) / 2, y, z), ...Array.from({ length: n }, (_, i) => pot(x0 + (i + 0.5) * w, y - 0.005, z + 0.025, i)).flat()];
};
/** A flat tray of seedlings in rows. */
const tray = (x: number, y: number, z: number): Primitive[] => [
  box("timber", 0.34, 0.2, 0.06, x, y, z), box("sdSoil", 0.3, 0.16, 0.015, x, y, z + 0.055),
  ...Array.from({ length: 8 }, (_, i) => rock(i % 3 ? "sdLeaf" : "sdLeafB", x - 0.11 + (i % 4) * 0.074, y - 0.04 + Math.floor(i / 4) * 0.08, z + 0.1, 0.032, 0.032, 0.035, () => 0.4, 0.3, 0)),
];
const trays = (x: number): Primitive[] => [
  ...[-0.14, 0.14].flatMap((d) => [box("timberD", 0.035, 0.035, 0.5, x + d, -0.6, 0)]),
  ...tray(x, -0.62, 0.12), ...tray(x, -0.6, 0.34),
];

/** The glasshouse roof: pale panes, iron bars, a few panes opened to the air, leaves seen through. */
const glasshouse = (t: RoofTile): Primitive[] => [
  ...rows(t, "skyGB", [0.14, 0.62], 0.24, 0.012), ...rows(t, "sdFrame", [0.02, 0.4, 0.86], 0.05, 0.03), ...ribs(t, "sdFrame", 5, 0.028, 0.04),
];

/** The leaf of the sprout, from its stem at (0, z) out to the side `s`. */
const leaf = (s: number, z: number, k: number): Primitive[] => {
  const P = (...pts: [number, number][]) => pts.map(([u, v]) => [s * u * k, z + v * k] as const);
  const outline = s > 0 ? P([0, 0], [0.16, 0.3], [0.46, 0.46], [0.74, 0.44], [0.56, 0.18], [0.28, 0.02]) : P([0.28, 0.02], [0.56, 0.18], [0.74, 0.44], [0.46, 0.46], [0.16, 0.3], [0, 0]);
  return [plate("sdLeaf", 0.14, outline, 0), bar("sdLeafB", 0.17, [0, z], [s * 0.6 * k, z + 0.38 * k], 0.045 * k, 0)];
};

export const SEEDHOUSE = city4({
  kind: "seed4",
  palette: { tint_seed4: "#5b8f3e", sdClay: "#c4673c", sdClayD: "#9d4d2c", sdSoil: "#4a3324", sdLeaf: "#7ec63f", sdLeafB: "#4f9a34", sdFrame: "#386a5c", sdCan: "#8fa7b4" },
  glow: "sdLeaf",
  base: "skyG",
  cover: glasshouse,
  goods: () => [...shelf(-0.29, 0.29, 0.34, -0.55), ...tray(-0.14, -0.63, 0.06), ...tray(0.22, -0.63, 0.06)],
  works: (rng: Rng) => [
    ...trays(-0.2), ...tray(0.24, -0.62, 0.02),
    // the watering can and the sack of soil
    cyl("sdCan", 0.085, 0.15, 0.2, -0.66, 0.1, 9), rod([0.27, -0.66, 0.16], [0.4, -0.68, 0.3], 0.022, 0.016, "sdCan", 5), rock("sandYB", 0.38, -0.56, 0.14, 0.11, 0.1, 0.16, rng, 0.15, 1),
  ],
  wallThings: (how) => how === "door" ? [...shelf(-0.45, -0.25, 0.34), ...shelf(0.25, 0.45, 0.34), ...pot(-0.34, -0.6, 0, 1, 1.5), ...pot(0.34, -0.6, 0, 2, 1.5)]
    : how === "window" ? [...shelf(-0.45, 0.45, 0.14, -0.585)] : [...shelf(-0.44, 0.44, 0.22), ...shelf(-0.44, 0.44, 0.52)],
  upperThings: (how) => how === "blank" ? [...shelf(-0.4, 0.4, 0.98, -0.56), ...shelf(-0.4, 0.4, 1.19, -0.56)] : [...shelf(-0.42, -0.2, 1.06), ...shelf(0.2, 0.42, 1.06)],
  gableThings: (y, z) => [...[-1, 1].flatMap((s) => [box("timberB", 0.42, 0.1, 0.03, s * 0.6, y - 0.03, z + 0.08), ...[0.46, 0.62, 0.76].map((x, i) => box(i % 2 ? "sdLeafB" : "sdLeaf", 0.09, 0.08, 0.12 - i * 0.025, s * x, y - 0.03, z + 0.11))])],
  feature: (rng) => [
    // the rain tank on its stone foot against the side wall, its copper pipe up to the gutter
    box("basalt", 0.36, 0.56, 0.16, -0.68, 0.06, 0), { shape: "frustum", r0: 0.21, r1: 0.21, h: 0.62, sides: 12, role: "timberB", pos: [-0.68, 0.06, 0.16] },
    ...[0.24, 0.6].map((z) => cyl("iron4", 0.222, 0.045, -0.68, 0.06, z, 12)), cyl("water", 0.18, 0.012, -0.68, 0.06, 0.775, 12),
    rod([-0.62, 0.06, 0.78], [-0.58, 0.06, 1.55], 0.03, 0.03, "copperN", 6), ...tray(-0.66, 0.6, 0.06), rock("sdLeafB", -0.62, -0.3, 0.18, 0.13, 0.13, 0.18, rng, 0.2, 1),
  ],
  tip: () => {
    const out: Primitive[] = [
      // the great pot on its plinth astride the ridge
      box("basalt", 0.62, 0.62, 0.14, 0, 0, -0.1),
      { shape: "frustum", r0: 0.24, r1: 0.36, h: 0.42, sides: 12, role: "sdClay", pos: [0, 0, 0.04] },
      cyl("sdClayD", 0.4, 0.11, 0, 0, 0.44, 12), cyl("sdSoil", 0.33, 0.02, 0, 0, 0.55, 12),
      bar("sdLeafB", 0.13, [0, 0.55], [0.03, 1.12], 0.11, 0),
    ];
    out.push(...leaf(1, 1.02, 1.05), ...leaf(-1, 0.86, 0.92), plate("sdLeaf", 0.12, [[-0.05, 1.12], [-0.08, 1.3], [0.03, 1.46], [0.13, 1.28], [0.09, 1.12]], 0));
    return out;
  },
});
