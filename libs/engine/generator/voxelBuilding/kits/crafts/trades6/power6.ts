/**
 * The electric tool works of age 6 (kind power6): the ivory shell in yellow enamel, chainsaws and drills all along the
 * walls, the posts that charge them, their battery on the side, a giant chainsaw and its bolt of current over the roof.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { box, cyl } from "../../drawing/hameauOutils.ts";
import { bar, plate, roundel } from "../../houses/slimParts.ts";
import { electric6 } from "./electric6.ts";

/** A chainsaw at (x, z), `k` its size, its blade to the side `s`. */
const saw = (x: number, z: number, k: number, y: number, s: number): Primitive[] => [
  box("pwBody", 0.16 * k, 0.09 * k, 0.12 * k, x - s * 0.05 * k, y, z), box("nav6", 0.09 * k, 0.05 * k, 0.04 * k, x - s * 0.06 * k, y, z + 0.14 * k), box("nav6", 0.025 * k, 0.05 * k, 0.05 * k, x - s * 0.09 * k, y, z + 0.11 * k),
  box("chr6", 0.22 * k, 0.035 * k, 0.06 * k, x + s * 0.13 * k, y, z + 0.03 * k), box("nav6", 0.22 * k, 0.05 * k, 0.016 * k, x + s * 0.13 * k, y, z + 0.09 * k),
];
/** A drill at (x, z) pointing to the side `s`. */
const drill = (x: number, z: number, y: number, s: number): Primitive[] => [
  box("azu6", 0.13, 0.07, 0.07, x, y, z + 0.08), box("nav6", 0.05, 0.06, 0.1, x - s * 0.03, y, z - 0.01), box("chr6", 0.1, 0.025, 0.025, x + s * 0.11, y, z + 0.1),
];
/** A post that charges, its cable and its green light. */
const post = (x: number, y: number): Primitive[] => [box("shell6C", 0.11, 0.09, 0.4, x, y, 0), box("tint_power6", 0.13, 0.11, 0.07, x, y, 0.4), box("glow6", 0.06, 0.015, 0.06, x, y - 0.05, 0.27), rod([x + 0.05, y - 0.04, 0.3], [x + 0.14, y - 0.06, 0.04], 0.012, 0.012, "nav6", 5)];
/** A bolt of current from (x, z) down, `h` high. */
const bolt = (x: number, z: number, h: number, y: number, t = 0.05): Primitive[] => [
  plate("pwBolt", t, [[x - 0.02 * h, z - 0.55 * h], [x + 0.08 * h, z], [x + 0.36 * h, z], [x + 0.1 * h, z - 0.55 * h]], y),
  plate("pwBolt", t + 0.006, [[x - 0.14 * h, z - h], [x - 0.04 * h, z - 0.46 * h], [x + 0.26 * h, z - 0.46 * h]], y),
];

export const TOOLSHOP = electric6({
  kind: "power6",
  palette: { tint_power6: "#e8a92c", pwBody: "#e8702c", pwBodyD: "#c2551c", pwBolt: "#ffe14a" },
  goods: () => [
    box("wood6", 0.6, 0.14, 0.04, 0, -0.59, 0.26), ...[-0.26, 0.26].map((x) => box("wood6B", 0.05, 0.1, 0.26, x, -0.59, 0)),
    ...saw(-0.13, 0.3, 1.2, -0.6, 1), ...drill(0.2, 0.31, -0.6, -1), ...saw(0, 0.5, 1.1, -0.55, -1), ...saw(0.05, 0.03, 1, -0.64, 1),
  ],
  works: () => [
    ...post(-0.32, -0.62), box("wood6", 0.4, 0.2, 0.05, 0.08, -0.64, 0.24), ...[-0.08, 0.24].map((x) => box("wood6B", 0.05, 0.16, 0.24, x, -0.64, 0)),
    ...saw(0.07, 0.29, 1.35, -0.65, 1), ...drill(0.34, 0.06, -0.66, -1), ...post(0.36, -0.57),
  ],
  wallThings: (how) => how === "door" ? [...post(-0.33, -0.6), ...post(0.33, -0.6), ...drill(-0.33, 0.56, -0.57, 1)]
    : how === "window" ? [...saw(-0.2, 0.04, 1.1, -0.59, 1), ...saw(0.22, 0.04, 1.1, -0.59, -1)] : [...saw(-0.16, 0.55, 1.3, -0.56, 1), ...saw(0.16, 0.34, 1.3, -0.575, -1), ...saw(-0.14, 0.13, 1.3, -0.56, 1)],
  upperThings: (how) => how === "blank" ? [...saw(-0.14, 1.2, 1.4, -0.56, 1), ...bolt(0.2, 1.46, 0.42, -0.55)] : [...drill(-0.33, 1.17, -0.57, 1), ...drill(0.33, 1.17, -0.57, -1)],
  gableThings: (y, z) => [roundel("tint_power6", 0.05, 0, z + 0.3, 0.24, y, 14), roundel("nav6", 0.07, 0, z + 0.3, 0.18, y, 14), ...bolt(-0.03, z + 0.47, 0.34, y - 0.05, 0.02)],
  feature: () => [
    // the great battery against the side wall, its copper coils and cable
    box("slab6D", 0.34, 0.72, 0.09, -0.69, 0.12, 0), box("shell6C", 0.28, 0.66, 0.66, -0.69, 0.12, 0.09), box("tint_power6", 0.3, 0.68, 0.14, -0.69, 0.12, 0.34),
    ...[0.62, 0.7, 0.78].map((z) => box("glow6", 0.02, 0.4, 0.04, -0.84, 0.12, z - 0.5)),
    ...[-0.08, 0.32].map((y) => cyl("cop6", 0.08, 0.14, -0.69, y, 0.75, 10)), rod([-0.69, 0.32, 0.88], [-0.55, 0.45, 1.6], 0.03, 0.03, "nav6", 6),
  ],
  tip: () => {
    const out: Primitive[] = [
      // the mount astride the ridge
      box("shell6C", 0.56, 0.34, 0.1, -0.12, 0, -0.08), box("cop6", 0.2, 0.18, 0.28, -0.12, 0, 0),
      // the motor in its orange shell, the handles
      plate("pwBody", 0.36, [[-0.62, 0.24], [-0.56, 0.66], [-0.3, 0.76], [0.12, 0.7], [0.18, 0.26]], 0), box("pwBodyD", 0.5, 0.4, 0.09, -0.22, 0, 0.24),
      bar("nav6", 0.12, [-0.5, 0.66], [-0.44, 0.94], 0.09, 0), bar("nav6", 0.13, [-0.46, 0.92], [0, 0.95], 0.09, 0), bar("nav6", 0.12, [-0.04, 0.96], [0.04, 0.66], 0.09, 0),
      bar("nav6", 0.14, [-0.6, 0.56], [-0.86, 0.6], 0.09, 0), bar("nav6", 0.14, [-0.84, 0.64], [-0.8, 0.3], 0.09, 0), bar("nav6", 0.13, [-0.82, 0.32], [-0.58, 0.32], 0.09, 0),
      roundel("nav6", 0.4, -0.16, 0.48, 0.13, 0, 12), roundel("pwBolt", 0.43, -0.16, 0.48, 0.055, 0, 8),
      // the long blade and its chain
      plate("chr6", 0.1, [[0.14, 0.32], [0.14, 0.6], [1.02, 0.62], [1.14, 0.54], [1.14, 0.42], [1.02, 0.34]], 0),
      plate("chr6B", 0.12, [[0.2, 0.43], [0.2, 0.51], [0.98, 0.52], [0.98, 0.44]], 0),
    ];
    for (let i = 0; i < 9; i++) {
      const x = 0.2 + i * 0.105;
      out.push(plate("nav6", 0.13, [[x, 0.6], [x + 0.015, 0.7], [x + 0.08, 0.61]], 0), plate("nav6", 0.13, [[x + 0.015, 0.34], [x + 0.07, 0.25], [x + 0.085, 0.34]], 0));
    }
    return out;
  },
});
