/**
 * The ropewalk (kind ropewalk): a long tarred shed under hemp thatch lashed down with ropes, its end open on the strands
 * being laid; the great twisting wheel on its side, a giant reel of rope astride the ridge.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { wheel } from "../../forged/forgedParts.ts";
import { box, cyl } from "../../drawing/hameauOutils.ts";
import { turnPrim } from "../../../model/parts.ts";
import { bar, roundel } from "../../houses/slimParts.ts";
import { fringe, ragged, ribs, rows } from "../../houses/slimRoofs.ts";
import { type AtelierTrade, groundWall } from "./walls.ts";
import { bay, dyed } from "./shapes.ts";

/** A coil of rope lying flat: its turns in two tones, its dark eye. */
const coil = (x: number, y: number, z: number, r: number, turns: number): Primitive[] => [
  ...Array.from({ length: turns }, (_, i) => cyl(i % 2 ? "cordage" : "cordageDark", r - (i % 2) * 0.012, 0.075, x, y, z + i * 0.072, 12)),
  cyl("tarred", r * 0.42, 0.012, x, y, z + turns * 0.072 + 0.003, 10),
];
/** A hank hung from a peg on a wall along N. */
const hank = (x: number, z: number, role = "cordage"): Primitive[] => [box("tarredPale", 0.05, 0.12, 0.05, x, -0.52, z), box(role, 0.13, 0.07, 0.4, x, -0.55, z - 0.38), box("clothRed", 0.15, 0.085, 0.05, x, -0.55, z - 0.13)];
const wall = (how: "door" | "window" | "blank", rng: () => number): Primitive[] => dyed(groundWall("timber2", how, rng), { wall_timber2: "tarredPale", beamDark: "tarred", door: "cordageDark" });

export const ROPEWALK: AtelierTrade = {
  kind: "ropewalk",
  group: "timber2",
  palette: {
    tint_ropewalk: "#a8873c", hemp: "#cfc294", hempMid: "#b5a673", hempDark: "#8a7b4c", lashing: "#6d5230", tarred: "#38291f", tarredPale: "#5d4635", cordage: "#e3cd97", cordageDark: "#c0a263", reel: "#a35f33", reelDark: "#7d4524",
  },
  goods: () => [...coil(-0.24, -0.5, 0, 0.17, 3), ...coil(0.2, -0.5, 0, 0.19, 2), ...coil(0.2, -0.5, 0.15, 0.15, 2), rod([-0.42, -0.42, 0.62], [0.42, -0.42, 0.62], 0.02, 0.02, "tarredPale", 4), ...[-0.3, -0.1].map((x) => box("cordage", 0.1, 0.06, 0.3, x, -0.42, 0.34))],
  works: () => [
    // a small reel on its stand, the hemp waiting in bundles
    ...[-0.36, 0.0].map((x) => box("tarred", 0.05, 0.2, 0.32, x, -0.6, 0)), rod([-0.32, -0.6, 0.3], [-0.04, -0.6, 0.3], 0.12, 0.12, "cordage", 10), ...[-0.32, -0.04].map((x) => rod([x - 0.02, -0.6, 0.3], [x + 0.02, -0.6, 0.3], 0.19, 0.19, "reel", 12)),
    ...coil(0.26, -0.6, 0, 0.14, 3),
  ],
  mark: () => [...hank(0.28, 0.82), ...hank(-0.28, 0.82, "cordageDark")],
  own: {
    end: "gable",
    look: {
      base: "hempMid", gable: { role: "tarredPale", y: -0.3 }, trim: { band: "tarred", gutter: "cordageDark", ridge: "hempDark", thick: 0.06 },
      // hemp stalks, and over them the net of ropes that holds them
      cover: (t) => [
        ...ragged(t, ["hempDark"], -0.02, 0.22, 0.04), ...ragged(t, ["hemp", "hempMid"], 0.3, 0.55, 0.035), ...ragged(t, ["hemp", "hempDark"], 0.66, 0.92, 0.03), ...fringe(t, ["hempDark", "hemp"], 12, 0.1),
        ...rows(t, "lashing", [0.25, 0.6], 0.04, 0.085), ...ribs(t, "lashing", 2, 0.035, 0.08),
      ],
    },
    wall,
    open: (rng) => [...bay("tarredPale", "tarred"), ...ROPEWALK.goods(rng)],
    corner: () => [box("tarred", 0.15, 0.15, 1, -0.45, -0.45, 0)],
    head: (cell) => {
      const m = cell === 0 ? 1 : -1, out: Primitive[] = [
        box("sawdust", 1.04, 1.02, 0.025, -0.02 * m, -0.05, 0), box("tarredPale", 1, 0.08, 1, 0, 0.44, 0), ...[-0.38, -0.13, 0.13, 0.38].map((x) => box("tarred", 0.02, 0.02, 1, x, 0.39, 0)),
        ...[[-0.46, -0.46], [-0.46, 0.4], [0.44, -0.46]].map(([x, y]) => box("tarred", 0.13, 0.13, 1, x * m, y, 0)),
      ];
      if (cell === 0) {
        // the strands, from the hooks of the back wall to the sledge by the front
        out.push(box("reel", 0.62, 0.07, 0.3, 0.02, 0.36, 0.42), box("reelDark", 0.6, 0.16, 0.09, 0.02, -0.34, 0.06), box("reel", 0.52, 0.07, 0.56, 0.02, -0.34, 0.12));
        for (const [x, z] of [[-0.16, 0.5], [0.02, 0.62], [0.2, 0.5]]) out.push(rod([x, 0.34, z], [x, -0.42, z], 0.04, 0.04, "cordage", 6));
      } else out.push(...coil(0.1, -0.24, 0.02, 0.25, 5), ...coil(-0.27, 0.12, 0.02, 0.19, 7));
      return out;
    },
    front: (tail) => {
      const y = -0.52, out: Primitive[] = [box("tarred", 2.1, 0.12, 0.13, 0, y + 0.02, 1.02)];
      if (tail) return [...out, ...[-0.5, 0, 0.5].map((x) => box("tarred", 0.07, 0.06, x ? 0.5 : 0.95, x, -0.32, 1.1))];
      // a giant coil hung in the gable
      out.push(box("tarred", 0.09, 0.09, 0.3, 0, y, 1.84), bar("tarred", 0.09, [-0.72, 1.14], [-0.4, 1.66], 0.08, y), bar("tarred", 0.09, [0.4, 1.66], [0.72, 1.14], 0.08, y));
      out.push(roundel("cordageDark", 0.12, 0, 1.52, 0.34, y - 0.02, 16), roundel("cordage", 0.15, 0, 1.52, 0.29, y - 0.02, 16), roundel("cordageDark", 0.17, 0, 1.52, 0.21, y - 0.02, 14), roundel("tarred", 0.19, 0, 1.52, 0.13, y - 0.02, 12));
      return out;
    },
    // the twisting wheel, flat against the side
    feature: () => [...wheel(0, -0.66, 0.56, 0.44, "reel", "tarred", { thick: 0.055, spokes: 8 }), rod([0, -0.44, 0.56], [0, -0.78, 0.56], 0.06, 0.06, "tarred", 8), rod([0, -0.76, 0.56], [0.2, -0.76, 0.72], 0.03, 0.03, "reelDark", 5)].map((p) => turnPrim(p, 3)),
    tipAt: [0.5, -0.24],
    // the giant reel: two flanges, the rope wound between them, its end running down the slope
    tip: () => [
      rod([-0.23, 0, 0.32], [0.23, 0, 0.32], 0.3, 0.3, "cordageDark", 14), ...[-0.17, -0.055, 0.06, 0.175].map((x) => rod([x - 0.045, 0, 0.32], [x + 0.045, 0, 0.32], 0.325, 0.325, "cordage", 14)),
      ...[-0.27, 0.27].flatMap((x) => [rod([x - 0.035, 0, 0.32], [x + 0.035, 0, 0.32], 0.43, 0.43, "reel", 14), rod([x - 0.045, 0, 0.32], [x + 0.045, 0, 0.32], 0.17, 0.17, "reelDark", 10)]),
      rod([-0.4, 0, 0.32], [0.4, 0, 0.32], 0.06, 0.06, "tarred", 8),
    ],
  },
};
