/**
 * The electric milking parlour of age 6 (kind milk6): the ivory shell in azure enamel with the black patches of the herd,
 * churns and milk pipes all along the walls, a great tank on the side, a giant cow's head over the roof.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { box, cyl } from "../../drawing/hameauOutils.ts";
import { bar, plate, roundel } from "../../houses/slimParts.ts";
import { electric6 } from "./electric6.ts";

/** A milk churn at (x, y), from z, `k` its size. */
const churn = (x: number, y: number, z: number, k = 1): Primitive[] => [
  { shape: "lathe", sides: 9, role: "mkSteel", pos: [x, y, z], profile: [[0.075 * k, 0], [0.085 * k, 0.03 * k], [0.085 * k, 0.19 * k], [0.045 * k, 0.25 * k], [0.045 * k, 0.3 * k], [0.06 * k, 0.32 * k], [0, 0.33 * k]] },
  cyl("tint_milk6", 0.089 * k, 0.035 * k, x, y, z + 0.11 * k, 9),
];
/** A bottle of milk at (x, z) on a wall. */
const bottle = (x: number, z: number, y: number): Primitive[] => [box("mkMilk", 0.085, 0.06, 0.15, x, y, z), box("mkMilk", 0.045, 0.045, 0.06, x, y, z + 0.15), box("tint_milk6", 0.055, 0.055, 0.025, x, y, z + 0.21)];
/** The milk pipe along the wall and the cups hanging from it. */
const line = (z: number, cups: number[], y = -0.57): Primitive[] => [
  box("mkSteel", 1, 0.045, 0.045, 0, y, z), ...cups.flatMap((x) => [box("chr6B", 0.025, 0.035, 0.14, x, y, z - 0.14), ...[-0.035, 0.035].map((d) => box("nav6", 0.04, 0.045, 0.075, x + d, y, z - 0.21))]),
];

export const MILKING = electric6({
  kind: "milk6",
  palette: { tint_milk6: "#4a8fd4", mkSteel: "#c3d0d8", mkMilk: "#fbf8ef", mkBlack: "#2e2a30", mkPink: "#f0a0a4", mkPinkD: "#c96f7c", mkHorn: "#e8c98a", mkFur: "#f4efe4" },
  goods: () => [...line(0.64, [-0.18, 0.18], -0.56), ...churn(-0.2, -0.6, 0, 1.15), ...churn(0.03, -0.63, 0, 1.15), ...churn(0.24, -0.58, 0, 1.15)],
  works: () => [
    // the glass jars of the milking, their pipes, the churns full
    box("shell6C", 0.42, 0.14, 0.2, -0.16, -0.62, 0), ...[-0.27, -0.06].flatMap((x) => [cyl("mkMilk", 0.07, 0.14, x, -0.62, 0.2, 9), cyl("glass6C", 0.072, 0.1, x, -0.62, 0.34, 9), cyl("chr6", 0.08, 0.03, x, -0.62, 0.44, 9)]),
    ...line(0.62, [0.04], -0.56), ...churn(0.2, -0.66, 0), ...churn(0.37, -0.6, 0),
  ],
  wallThings: (how) => how === "door" ? [...churn(-0.34, -0.61, 0, 1.2), ...churn(0.34, -0.61, 0, 1.2), ...bottle(-0.33, 0.5, -0.56), ...bottle(0.33, 0.5, -0.56)]
    : how === "window" ? [...churn(-0.22, -0.64, 0, 0.9), ...churn(0.2, -0.64, 0, 0.9), ...line(0.8, [])] : [...line(0.66, [-0.25, 0.02, 0.29]), ...[-0.27, -0.09, 0.09, 0.27].flatMap((x) => churn(x, -0.58, 0.02))],
  upperThings: (how) => how === "blank" ? [...[-0.3, -0.1, 0.1, 0.3].flatMap((x) => bottle(x, 1.06, -0.56)), box("shell6C", 0.8, 0.1, 0.025, 0, -0.56, 1.035)] : [...bottle(-0.33, 1.1, -0.57), ...bottle(0.33, 1.1, -0.57)],
  gableThings: (y, z) => [...[-0.6, -0.4, 0.4, 0.6].flatMap((x) => bottle(x, z + 0.05, y)), roundel("mkMilk", 0.05, 0, z + 0.3, 0.22, y, 14), box("mkMilk", 0.13, 0.02, 0.18, 0, y - 0.035, z + 0.18), box("mkMilk", 0.07, 0.02, 0.07, 0, y - 0.035, z + 0.36), box("tint_milk6", 0.14, 0.03, 0.05, 0, y - 0.04, z + 0.24)],
  feature: () => [
    // the great tank of milk on its feet against the side wall
    ...[-0.14, 0.42].map((y) => box("chr6", 0.24, 0.07, 0.2, -0.69, y, 0)),
    rod([-0.69, -0.24, 0.42], [-0.69, 0.52, 0.42], 0.23, 0.23, "mkSteel", 14), ...[-0.08, 0.36].map((y) => rod([-0.69, y, 0.42], [-0.69, y + 0.05, 0.42], 0.245, 0.245, "tint_milk6", 14)),
    cyl("chr6", 0.08, 0.08, -0.69, 0.14, 0.63, 10), rod([-0.69, 0.14, 0.7], [-0.55, 0.14, 1.45], 0.028, 0.028, "mkSteel", 6), ...churn(-0.68, -0.44, 0, 1.3),
  ],
  tip: () => {
    const z = 0.02, out: Primitive[] = [box("shell6C", 0.6, 0.44, 0.1, 0, 0, -0.08), cyl("tint_milk6", 0.16, 0.22, 0, 0, 0, 10)];
    // the head facing front and back: white, a black patch, the pink muzzle, horns and ears
    out.push(plate("mkFur", 0.3, [[-0.3, z + 0.18], [-0.46, z + 0.72], [-0.34, z + 0.98], [0.34, z + 0.98], [0.46, z + 0.72], [0.3, z + 0.18]], 0));
    out.push(plate("mkBlack", 0.32, [[-0.45, z + 0.72], [-0.34, z + 0.97], [-0.06, z + 0.97], [-0.14, z + 0.6], [-0.4, z + 0.5]], 0));
    out.push(plate("mkPink", 0.46, [[-0.3, z + 0.12], [-0.38, z + 0.28], [-0.26, z + 0.46], [0.26, z + 0.46], [0.38, z + 0.28], [0.3, z + 0.12]], 0));
    for (const s of [-1, 1]) {
      out.push(roundel("mkPinkD", 0.5, s * 0.14, z + 0.3, 0.055, 0, 8), roundel("mkMilk", 0.34, s * 0.21, z + 0.66, 0.085, 0, 10), roundel("mkBlack", 0.37, s * 0.19, z + 0.65, 0.05, 0, 8));
      out.push(bar(s < 0 ? "mkBlack" : "mkFur", 0.14, [s * 0.34, z + 0.82], [s * 0.82, z + 0.72], 0.2, 0), bar("mkPink", 0.17, [s * 0.46, z + 0.79], [s * 0.72, z + 0.735], 0.09, 0));
      out.push(bar("mkHorn", 0.14, [s * 0.22, z + 0.94], [s * 0.46, z + 1.14], 0.14, 0), bar("mkHorn", 0.11, [s * 0.45, z + 1.11], [s * 0.42, z + 1.36], 0.085, 0));
    }
    return out;
  },
});
