/**
 * The seed house of age 4 (kind seed4): the city's clinker walls low under walls, gables and
 * a roof all of glass on green iron; the seedlings in rows behind the panes, trays in the bays, a water tank on the side,
 * a sprout in its pot over the gable.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, grown, type Rng } from "../../drawing/hameauOutils.ts";
import { bar, plate } from "../../houses/slimParts.ts";
import { ribs, type RoofTile, rows } from "../../houses/slimRoofs.ts";
import { hash } from "../../harvest/trades/logWalls.ts";
import { city4 } from "./city4.ts";
import type { AtelierTrade } from "./walls.ts";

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

/** The wall in glass along N: clinker to the knee, then panes from floor to eave on green iron, the green behind them. */
const glassWall = (z0: number, z1: number, low: number): Primitive[] => {
  const n = 5, w = 1 / n, out: Primitive[] = [box("skyGB", 1, 0.08, z1 - z0, 0, -0.455, z0)];
  if (low) out.push(box("basalt", 1.02, 0.14, 0.13, 0, -0.46, 0), box("clinker", 1, 0.13, low - 0.13, 0, -0.46, 0.13), box("ochreS", 1.03, 0.16, 0.05, 0, -0.47, low));
  for (let i = 0; i < n; i++) {
    const x = -0.5 + (i + 0.5) * w, foot = Math.max(z0, low + 0.05), h = z1 - foot;
    out.push(box(i % 2 ? "skyG" : "skyGB", w - 0.02, 0.03, h, x, -0.495, foot), box(["sdLeafB", "sdLeaf", "sdLeafB"][i % 3], w - 0.05, 0.02, h * (0.3 + hash(i, 7) * 0.28), x, -0.503, foot));
  }
  for (let i = 0; i <= n; i++) out.push(box("sdFrame", i % n ? 0.03 : 0.06, 0.05, z1 - Math.max(z0, low), -0.5 + i * w, -0.505, Math.max(z0, low)));
  return [...out, box("sdFrame", 1, 0.05, 0.03, 0, -0.505, (Math.max(z0, low) + z1) / 2), box("sdFrame", 1.02, 0.09, 0.06, 0, -0.49, z1 - 0.06)];
};
/** An iron door of glass in it. */
const glassDoor = (): Primitive[] => [box("ochreS", 0.46, 0.1, 0.8, 0, -0.5, 0), box("sdFrame", 0.38, 0.1, 0.74, 0, -0.515, 0), ...[-0.08, 0.08].map((x) => box("skyG", 0.12, 0.1, 0.42, x, -0.525, 0.25)), box("basaltB", 0.56, 0.2, 0.04, 0, -0.6, 0)];

const HOUSE = city4({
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
    return grown(out, 0.72);
  },
});
const own = HOUSE.own!;
/** The house of the city with its walls and its gables in glass; its bays stay of brick, under their arches. */
export const SEEDHOUSE: AtelierTrade = {
  ...HOUSE,
  own: {
    ...own,
    look: { ...own.look, gable: { role: "skyGB", y: -0.47 } },
    wall: (how) => how === "door" ? [...glassWall(0, 0.88, 0.22), ...glassDoor()] : [...glassWall(0, 0.88, 0.22), ...(how === "blank" ? tray(-0.2, -0.64, 0.02).concat(tray(0.2, -0.64, 0.02)) : shelf(-0.4, 0.4, 0.12, -0.6))],
    upper: () => glassWall(0.86, 1.56, 0),
    corner: () => [box("sdFrame", 0.11, 0.11, 1.56, -0.5, -0.5, 0), box("basalt", 0.2, 0.2, 0.14, -0.5, -0.5, 0), box("ochreS", 0.18, 0.18, 0.07, -0.5, -0.5, 0.21)],
    front: (tail) => {
      const y = -0.56, z = 1.56, peak = z + 0.78, slope = (x: number) => 0.78 * (1 - Math.abs(x) / 1.06);
      return [
        plate("skyGB", 0.14, [[-1.06, z], [0, peak], [1.06, z]], y), plate("skyG", 0.16, [[-0.72, z + 0.02], [-0.4, z + slope(0.4) - 0.04], [-0.06, z + slope(0.06) - 0.06], [-0.06, z + 0.02]], y), plate("skyG", 0.16, [[0.4, z + 0.02], [0.4, z + slope(0.4) - 0.04], [0.72, z + slope(0.72) - 0.03], [0.72, z + 0.02]], y),
        ...[-0.72, -0.4, 0, 0.4, 0.72].map((x) => box("sdFrame", 0.035, 0.19, slope(x) - 0.01, x, y, z)), box("sdFrame", 1.3, 0.19, 0.035, 0, y, z + 0.3), box("sdFrame", 2.14, 0.2, 0.07, 0, y, z - 0.04),
        bar("sdFrame", 0.22, [-1.1, z + 0.02], [0, peak + 0.03], 0.08, y), bar("sdFrame", 0.23, [0, peak + 0.03], [1.1, z + 0.02], 0.08, y),
        ...(tail ? [] : [box("sdFrame", 2.18, 0.24, 0.04, 0, y, z - 0.09)]),
      ];
    },
  },
};
