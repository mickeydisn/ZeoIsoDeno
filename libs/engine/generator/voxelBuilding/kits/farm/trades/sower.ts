/** The sowers' granary: boarded walls raised on mushroom stones, a ladder and sacks at its corner, a great sack that pours its grain at the point. */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, ladder, moved, type Rng, turned } from "../../drawing/hameauOutils.ts";
import { awning, type SlimTrade } from "../../houses/slimHouse.ts";
import { bar, plate } from "../../houses/slimParts.ts";
import { ragged } from "../../houses/slimRoofs.ts";
import { plankDoor, planks, still } from "./houseParts.ts";

export const SOWER_PALETTE: Record<string, string> = {
  granary: "#d7a852", granaryB: "#c3933f", granaryC: "#e3bb6c", granaryDark: "#6e4a28", shingleBrown: "#8a5a35", shingleBrownB: "#724726", shingleBrownC: "#a26d42", seedGreen: "#5f8a3c", seedGreenB: "#48702c", jute: "#d9c193", juteB: "#c1a673", grain: "#f2c640", grainB: "#dba92b", staddle: "#b5aea2",
};
/** How high the floor stands. */
const UP = 0.26;
const BOARDS = ["granary", "granaryB", "granaryC", "granary", "granaryC", "granaryB"];
const staddle = (x: number, y: number): Primitive[] => [cyl("staddle", 0.09, UP - 0.08, x, y, 0, 8, 0.055), cyl("staddle", 0.12, 0.08, x, y, UP - 0.1, 9, 0.08)];
const raised = (): Primitive[] => [box("wPit", 1, 0.03, UP, 0, -0.18, 0), ...staddle(0, -0.42), box("granaryDark", 1, 0.14, 0.09, 0, -0.43, UP - 0.02), ...planks(BOARDS, "granaryDark", UP + 0.05), box("granaryDark", 1, 0.03, 0.06, 0, -0.505, 0.93)];
const sackOf = (x: number, y: number, z: number, k: number, open = false): Primitive[] => [
  { shape: "lathe", sides: 9, role: "jute", pos: [x, y, z], profile: open ? [[0.13 * k, 0], [0.17 * k, 0.1 * k], [0.155 * k, 0.26 * k], [0.15 * k, 0.3 * k]] : [[0.13 * k, 0], [0.17 * k, 0.1 * k], [0.15 * k, 0.26 * k], [0.05 * k, 0.34 * k], [0.09 * k, 0.42 * k]] },
  ...(open ? [cyl("grain", 0.14 * k, 0.05 * k, x, y, z + 0.28 * k, 9, 0.04 * k), cyl("juteB", 0.165 * k, 0.035 * k, x, y, z + 0.26 * k, 9)] : [cyl("seedGreen", 0.06 * k, 0.03 * k, x, y, z + 0.325 * k, 7)]),
];

export const SOWER: Partial<SlimTrade> = {
  end: "gable",
  look: {
    base: "shingleBrownB",
    cover: (t) => [...ragged(t, ["shingleBrown", "shingleBrownC"], -0.02, 0.2, 0.05, 8, 0.04), ...ragged(t, ["shingleBrownC", "shingleBrown", "shingleBrownB"], 0.24, 0.46, 0.04, 8, 0.04), ...ragged(t, ["shingleBrown", "shingleBrownC"], 0.5, 0.72, 0.03, 8, 0.04), ...ragged(t, ["shingleBrownC", "shingleBrownB", "shingleBrown"], 0.76, 1, 0.025, 8, 0.03)],
    trim: { band: "granaryDark", gutter: "seedGreen", ridge: "seedGreenB", thick: 0.05 },
    gable: { role: "granary" },
  },
  wall: (how) => [
    ...raised(), ...(how === "door" ? [...plankDoor("granaryDark", "seedGreen", "seedGreenB", -0.51, 0.36, 0.6, UP + 0.04), ...[0, 1].map((i) => box("granaryDark", 0.42, 0.14, 0.1 + i * 0.1, 0, -0.68 + i * 0.12, 0))] : how === "window" ? [box("granaryDark", 0.34, 0.05, 0.34, 0, -0.51, 0.46), ...[0, 1, 2].map((i) => box("seedGreen", 0.26, 0.035, 0.065, 0, -0.535, 0.5 + i * 0.09))] : []),
  ],
  mark: () => [],
  // the bin of seed behind its hatch, the grain running into a sack
  open: () => [
    ...raised(), box("granaryDark", 0.72, 0.06, 0.52, 0, -0.51, UP + 0.1), box("grain", 0.6, 0.05, 0.26, 0, -0.53, UP + 0.14), box("wPit", 0.6, 0.045, 0.17, 0, -0.53, UP + 0.4), ...[-0.15, 0.15].map((x) => box("granaryDark", 0.04, 0.07, 0.44, x, -0.53, UP + 0.12)),
    ...sackOf(-0.24, -0.6, 0, 0.95, true), ...sackOf(0.08, -0.6, 0, 0.9), ...sackOf(0.33, -0.58, 0, 0.8, true),
  ],
  corner: () => [...staddle(-0.43, -0.43), box("granaryDark", 0.14, 0.14, 1 - UP + 0.02, -0.455, -0.455, UP - 0.02)],
  stall: (rng: Rng) => [
    ...raised(), box("granaryDark", 0.84, 0.05, 0.5, 0, -0.5, UP + 0.12), box("wPit", 0.76, 0.05, 0.42, 0, -0.515, UP + 0.16), box("wSawn", 0.84, 0.22, 0.045, 0, -0.58, UP + 0.1),
    ...sackOf(-0.27, -0.58, UP + 0.14, 0.8, true), ...sackOf(0.02, -0.57, UP + 0.14, 0.85, true), ...sackOf(0.28, -0.58, UP + 0.14, 0.75), ...sackOf(-0.18, -0.7, 0, 0.6), cyl("wicker", 0.09, 0.12, 0.22, -0.7, 0, 10, 0.12), cyl("seedGreen", 0.1, 0.03, 0.22, -0.7, 0.12, 9, 0.05),
    ...Array.from({ length: 5 }, () => box("grain", 0.035, 0.03, 0.015, -0.05 + rng() * 0.2, -0.72 + rng() * 0.05, 0.005, rng() * 3)), ...awning(["seedGreen", "granaryC"]),
  ],
  front: (tail) => [
    box("granaryDark", 2.04, 0.05, 0.08, 0, -0.5, 1.0), ...[-0.75, -0.5, -0.25, 0.25, 0.5, 0.75].map((x) => box("granaryB", 0.03, 0.02, 1.0 - Math.abs(x) * 0.95, x, -0.485, 1.08)),
    // the hoist door, its beam, a sack going up
    box("granaryDark", 0.5, 0.05, 0.56, 0, -0.49, 1.14), box("seedGreen", 0.4, 0.05, 0.48, 0, -0.505, 1.18), bar("seedGreenB", 0.03, [-0.2, 1.18], [0.2, 1.66], 0.05, -0.54), bar("seedGreenB", 0.03, [-0.2, 1.66], [0.2, 1.18], 0.05, -0.54),
    ...(tail ? [] : [box("granaryDark", 0.09, 0.42, 0.09, 0, -0.66, 1.8), box("wRope", 0.022, 0.022, 0.34, 0, -0.82, 1.48), box("jute", 0.2, 0.17, 0.2, 0, -0.82, 1.22), box("juteB", 0.09, 0.08, 0.07, 0, -0.82, 1.42)]),
  ],
  // the ladder to the loft and the sacks waiting at its foot
  feature: () => [
    ...moved(turned(ladder([0, -0.32, 0], [0, 0, 1.12], 0.24, 6), -Math.PI / 2), -0.52, -0.26), ...sackOf(-0.68, 0.16, 0, 1.05), ...sackOf(-0.66, 0.44, 0, 0.95, true), ...sackOf(-0.64, 0.3, 0.32, 0.85),
  ].map((p) => (p.role === "polePale" ? { ...p, role: "granaryC" } : p)),
  tipAt: [0.5, -0.05],
  tip: () => {
    // the sack held in a cradle, tilted: the grain falls in a heap on the ridge
    const at = (u: number): [number, number, number] => [0.36 - u * 0.62, 0, 0.92 - u * 0.44];
    return [
      ...[-0.17, 0.17].flatMap((y) => [rod([0.4, y, -0.45], [0.2, y, 0.62], 0.04, 0.035, "granaryDark", 6), rod([-0.12, y, -0.35], [0.24, y, 0.6], 0.035, 0.03, "granaryDark", 6)]), rod([0.14, -0.24, 0.5], [0.14, 0.24, 0.5], 0.04, 0.04, "granaryDark", 6),
      rock("jute", 0.28, 0, 0.88, 0.25, 0.25, 0.27, still, 0.05, 1), rod(at(0.12), at(0.5), 0.265, 0.25, "jute", 10), rod(at(0.5), at(0.78), 0.25, 0.125, "jute", 10), rod(at(0.76), at(0.83), 0.135, 0.135, "seedGreen", 10), rod(at(0.82), at(1.0), 0.12, 0.175, "juteB", 10), rod(at(0.93), at(1.015), 0.14, 0.15, "grain", 10),
      ...[-1, 1].map((s) => plate("seedGreen", 0.03, [[0.04, 0.72], [0.1, 0.86], [0.24, 0.9], [0.2, 0.76]], s * 0.255)),
      rod([-0.27, 0, 0.46], [-0.32, 0, 0.02], 0.11, 0.075, "grain", 8), cyl("grainB", 0.24, 0.17, -0.3, 0, -0.1, 10, 0.07), cyl("grain", 0.17, 0.14, -0.3, 0, -0.02, 9, 0.03),
      ...[[-0.45, 0.12], [-0.2, -0.17], [-0.42, -0.12]].map(([x, y]) => box("grain", 0.05, 0.05, 0.04, x, y, 0.0)),
    ];
  },
};
