/**
 * The heated glasshouse of age 6 (kind glass6): the ivory shell all in glass on ribs of copper, tomato plants along the
 * walls under the red pipes of its heat, its boiler on the side, a giant tomato over the roof.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";
import { bar, plate, roundel } from "../../houses/slimParts.ts";
import { ribs, type RoofTile, rows } from "../../houses/slimRoofs.ts";
import { hash } from "../../harvest/trades/logWalls.ts";
import { electric6 } from "./electric6.ts";

/** A tomato plant on its stake at (x, y), from z0, `h` high. */
const plant = (x: number, y: number, z0: number, h: number, i: number): Primitive[] => [
  box("wood6B", 0.022, 0.022, h, x, y, z0),
  ...[0.3, 0.6, 0.92].map((t, k) => rock((i + k) % 2 ? "gsLeaf" : "gsLeafB", x + (k - 1) * 0.025, y, z0 + h * t, 0.085, 0.06, 0.07, () => 0.4, 0.3, 0)),
  ...[0.22, 0.52, 0.76].map((t, k) => rock(hash(i, k) > 0.25 ? "gsRed" : "gsOrange", x + (k % 2 ? 0.055 : -0.055), y - 0.055, z0 + h * t, 0.035, 0.035, 0.035, () => 0.5, 0, 1)),
];
const bed = (x0: number, x1: number, y: number, z: number, h: number): Primitive[] => {
  const n = Math.max(1, Math.round((x1 - x0) / 0.19)), w = (x1 - x0) / n;
  return [box("shell6C", x1 - x0, 0.13, 0.11, (x0 + x1) / 2, y, z), box("soil6", x1 - x0 - 0.04, 0.09, 0.015, (x0 + x1) / 2, y, z + 0.105), ...Array.from({ length: n }, (_, i) => plant(x0 + (i + 0.5) * w, y, z + 0.11, h, i + Math.round(x0 * 10))).flat()];
};
/** The red pipe of the heat along the wall, its collars. */
const pipe = (z: number, y = -0.57): Primitive[] => [box("tint_glass6", 1, 0.055, 0.055, 0, y, z), ...[-0.3, 0.3].map((x) => box("cop6", 0.05, 0.08, 0.08, x, y, z - 0.012))];

/** The shell in glass: clear panes, the copper ribs, the chrome purlins. */
const panes = (t: RoofTile): Primitive[] => [...rows(t, "glass6C", [0.3], 0.3, 0.015), ...rows(t, "chr6", [0.02, 0.3, 0.6, 0.92], 0.035, 0.03), ...ribs(t, "cop6", 4, 0.035, 0.04)];

export const HOTHOUSE = electric6({
  kind: "glass6",
  palette: { tint_glass6: "#d8422f", gsRed: "#e63a28", gsRedD: "#b82a1c", gsRedHi: "#ff7a5c", gsOrange: "#f08a2a", gsLeaf: "#6cb83c", gsLeafB: "#3f8a30", gsHeat: "#ffb545" },
  base: "glass6",
  cover: panes,
  goods: () => [...bed(-0.34, 0.34, -0.59, 0.02, 0.52), box("gsHeat", 0.66, 0.03, 0.04, 0, -0.55, 0.66)],
  works: (rng: Rng) => [
    ...bed(-0.4, 0.06, -0.64, 0.02, 0.48),
    // the crates of the harvest
    ...[[0.25, -0.64, 0], [0.3, -0.62, 0.14]].flatMap(([x, y, z]) => [box("wood6", 0.24, 0.18, 0.11, x, y, z), ...[-0.07, 0, 0.07].map((d) => rock("gsRed", x + d, y, z + 0.13, 0.045, 0.045, 0.042, rng, 0.1, 1))]),
  ],
  wallThings: (how) => how === "door" ? [...bed(-0.46, -0.27, -0.6, 0, 0.55), ...bed(0.27, 0.46, -0.6, 0, 0.55)] : how === "window" ? [...bed(-0.4, 0.4, -0.61, 0, 0.3), ...pipe(0.75)] : [...bed(-0.4, 0.4, -0.59, 0, 0.55), ...pipe(0.72, -0.56)],
  upperThings: (how) => how === "blank" ? [...bed(-0.4, 0.4, -0.58, 0.94, 0.4), ...pipe(1.45)] : pipe(1.45, -0.58),
  gableThings: (y, z) => [...[-1, 1].flatMap((s) => [bar("gsLeafB", 0.03, [s * 0.5, z + 0.06], [s * 0.5, z + 0.36], 0.035, y), ...[0.14, 0.27].map((h, i) => roundel("gsRed", 0.045, s * (0.5 + (i ? 0.08 : -0.08)), z + h, 0.075, y, 8))]), roundel("gsRed", 0.05, 0, z + 0.3, 0.14, y, 10)],
  feature: (rng) => [
    // the boiler and its pipes against the side wall
    box("slab6D", 0.34, 0.6, 0.09, -0.69, 0.14, 0), cyl("shell6C", 0.19, 0.72, -0.69, 0.14, 0.09, 14), ...[0.2, 0.66].map((z) => cyl("cop6", 0.2, 0.05, -0.69, 0.14, z, 14)), cyl("shell6B", 0.19, 0.12, -0.69, 0.14, 0.81, 14, 0.06),
    box("gsHeat", 0.02, 0.16, 0.12, -0.885, 0.14, 0.34), rod([-0.69, 0.14, 0.9], [-0.69, 0.14, 1.2], 0.035, 0.035, "tint_glass6", 6), rod([-0.69, 0.14, 1.2], [-0.54, 0.14, 1.45], 0.035, 0.035, "tint_glass6", 6),
    ...plant(-0.68, -0.34, 0, 0.6, 7), rock("gsLeafB", -0.66, 0.6, 0.14, 0.14, 0.14, 0.16, rng, 0.25, 1),
  ],
  tip: () => [
    // the great tomato on its collar, astride the ridge
    cyl("cop6", 0.3, 0.16, 0, 0, -0.08, 12), cyl("shell6C", 0.34, 0.07, 0, 0, 0.08, 12),
    { shape: "lathe", sides: 14, role: "gsRed", pos: [0, 0, 0.13], profile: [[0.16, 0], [0.42, 0.08], [0.55, 0.28], [0.54, 0.54], [0.4, 0.74], [0.18, 0.82], [0, 0.78]] },
    rock("gsRedHi", -0.3, -0.3, 0.64, 0.1, 0.1, 0.13, () => 0.5, 0, 1),
    // its green star and its stalk
    ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return rod([0, 0, 0.99], [Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.85 + (i % 2) * 0.05], 0.085, 0.01, i % 2 ? "gsLeaf" : "gsLeafB", 4); }),
    rod([0, 0, 0.94], [0.06, 0, 1.24], 0.055, 0.04, "gsLeafB", 6), plate("gsLeaf", 0.05, [[0.06, 1.14], [0.18, 1.32], [0.44, 1.36], [0.32, 1.18]], 0),
  ],
});
