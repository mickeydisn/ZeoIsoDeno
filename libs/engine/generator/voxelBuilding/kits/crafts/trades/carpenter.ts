/**
 * The carpenter's house (kind carpenter): a timber hall under orange shingles, its end an open sawing bay under a bare
 * truss, logs against its side, a giant saw biting the ridge.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { box } from "../../drawing/hameauOutils.ts";
import { bigLog } from "../craftHouse.ts";
import { type AtelierTrade } from "./walls.ts";
import { bar, plate } from "../../houses/slimParts.ts";
import { roofPatch } from "../../houses/slimRoofs.ts";

export const CARPENTER: AtelierTrade = {
  kind: "carpenter",
  group: "timber2",
  palette: { planksPale: "#d6ad6e", sawdust: "#d9bd84", sawSteel: "#c9d2d6", tint_carpenter: "#9c5a30", wSawn: "#d9b274", wEnd: "#e8cb94" },
  goods: (rng) => {
    const out = [];
    for (let i = 0; i < 6; i++) out.push(box(i % 3 ? "wEnd" : "wSawn", 0.1, 0.05, 0.6 + (rng() - 0.5) * 0.14, -0.32 + i * 0.13, -0.38, 0));
    out.push(box("wSawn", 0.66, 0.2, 0.07, 0, -0.6, 0.3), ...[-0.27, 0.27].map((x) => box("wTimber", 0.06, 0.16, 0.3, x, -0.6, 0)));
    out.push(box("wIronHi", 0.3, 0.02, 0.09, 0.05, -0.6, 0.37));
    return out;
  },
  works: () => [
    // a saw horse with its plank and saw, a stack of logs beside
    ...[-0.34, 0.02].flatMap((x) => [rod([x, -0.68, 0], [x, -0.58, 0.3], 0.025, 0.025, "wTimber", 5), rod([x, -0.48, 0], [x, -0.58, 0.3], 0.025, 0.025, "wTimber", 5)]),
    box("wSawn", 0.56, 0.16, 0.06, -0.16, -0.58, 0.3), box("wIronHi", 0.22, 0.015, 0.12, -0.14, -0.58, 0.36), box("wTimber", 0.07, 0.035, 0.1, -0.01, -0.58, 0.38),
    ...[[0.2, 0.08], [0.36, 0.08], [0.28, 0.22]].flatMap(([x, z]) => bigLog(x, -0.62, -0.38, z, 0.08)),
  ],
  mark: () => [
    box("wEnd", 0.36, 0.03, 0.07, 0.24, -0.53, 0.58), box("wIronHi", 0.28, 0.035, 0.035, 0.2, -0.56, 0.56),
  ],
  own: {
    // the timber hall: steep shingles, its end an open sawing bay under a great truss, the frame saw biting the gable
    end: "gable",
    look: { trim: { band: "beamDark", gutter: "wOchre", ridge: "shingleDark", thick: 0.05 }, gable: { role: "planksPale", y: -0.28 } },
    head: (cell) => {
      const m = cell === 0 ? 1 : -1, out: Primitive[] = [
        box("sawdust", 1.04, 1.02, 0.025, -0.02 * m, -0.05, 0), box("planksPale", 1, 0.08, 1, 0, 0.44, 0), ...[-0.38, -0.13, 0.13, 0.38].map((x) => box("beamDark", 0.02, 0.02, 1, x, 0.39, 0)),
        // the squared posts with their braces
        ...[[-0.46, -0.46], [-0.46, 0.4], [0.43, -0.46]].map(([x, y]) => box("beamDark", 0.13, 0.13, 1, x * m, y, 0)),
        rod([-0.46 * m, -0.46, 0.62], [-0.14 * m, -0.46, 1], 0.045, 0.045, "beamDark", 4), rod([0.43 * m, -0.46, 0.62], [0.14 * m, -0.46, 1], 0.045, 0.045, "beamDark", 4), rod([-0.46 * m, -0.4, 0.62], [-0.46 * m, -0.08, 1], 0.045, 0.045, "beamDark", 4),
      ];
      if (cell === 0) {
        // a trunk on its trestles, sawn along its length, the saw standing in the cut
        for (const y of [-0.42, 0.12]) out.push(rod([-0.36, y, 0], [-0.12, y, 0.42], 0.035, 0.035, "wTimber", 4), rod([0.2, y, 0], [-0.04, y, 0.42], 0.035, 0.035, "wTimber", 4));
        out.push(...bigLog(-0.08, -0.62, 0.3, 0.5, 0.14), box("wIronHi", 0.015, 0.34, 0.5, -0.08, -0.2, 0.42), ...[0.4, 0.92].map((z) => box("wOchre", 0.05, 0.4, 0.05, -0.08, -0.2, z)));
        for (let i = 0; i < 6; i++) out.push(box("wSawn", 0.05, 0.03, 0.012, -0.4 + ((i * 37) % 70) / 100, -0.6 + ((i * 53) % 40) / 100, 0.026, i));
      } else {
        // planks piled on their laths, boards standing against the wall
        for (let i = 0; i < 5; i++) out.push(box(i % 2 ? "wSawn" : "wEnd", 0.5, 0.74, 0.05, -0.02, -0.18, 0.05 + i * 0.09), ...[-0.4, 0.04].map((y) => box("beamDark", 0.5, 0.04, 0.035, -0.02, y, 0.1 + i * 0.09 - 0.085)));
        out.push(...[0, 1, 2].map((i) => ({ ...box(i % 2 ? "wSawn" : "wEnd", 0.12, 0.03, 0.86, -0.36 + i * 0.13, 0.28, 0.02), rot: [-0.12, 0, 0] } as Primitive)));
      }
      return out;
    },
    front: (tail) => {
      const y = -0.52, out: Primitive[] = [box("beamDark", 2.1, 0.12, 0.13, 0, y + 0.02, 1.02)];
      if (tail) return [...out, box("beamDark", 0.1, 0.06, 0.95, 0, -0.3, 1.1), box("beamDark", 1.0, 0.06, 0.08, 0, -0.3, 1.6)];
      // the truss: king post, principals and struts, bare in front of the planks
      out.push(box("beamDark", 0.13, 0.1, 0.96, 0, y, 1.12), bar("beamDark", 0.1, [-0.96, 1.14], [-0.02, 2.08], 0.11, y), bar("beamDark", 0.1, [0.02, 2.08], [0.96, 1.14], 0.11, y), bar("wOchre", 0.09, [-0.5, 1.56], [-0.03, 1.2], 0.09, y), bar("wOchre", 0.09, [0.03, 1.2], [0.5, 1.56], 0.09, y));
      return out;
    },
    // logs waiting against the side wall
    feature: () => [0.09, 0.27].flatMap((z) => [rod([-0.6, -0.3, z], [-0.6, 0.44, z], 0.085, 0.085, "wTimberB", 9), rod([-0.6, -0.315, z], [-0.6, -0.3, z], 0.07, 0.07, "wEnd", 9)]),
    top: (cell, t) => cell !== 5 ? [] : [...roofPatch(t, "beamDark", [-0.18, 0.18, -0.7, 0.7], 0.32, 0.72, 0.04), ...roofPatch(t, "glass", [-0.13, 0.13, -0.7, 0.7], 0.37, 0.67, 0.055)],
    tipAt: [0.5, -0.36],
    tip: () => {
      // a great saw planted aslant in the ridge: its blade, its teeth, its handle
      const at = (u: number, v: number): [number, number] => [0.06 + u * 0.4 - v * 0.917, 0.08 + u * 0.917 + v * 0.4], poly = (role: string, k: number, pts: [number, number][]) => plate(role, k, pts.map(([u, v]) => at(u, v)));
      return [
        poly("sawSteel", 0.07, [[-0.3, 0.08], [-0.3, 0.15], [0.9, 0.34], [0.9, 0]]), poly("wIronHi", 0.085, [[-0.3, 0.115], [-0.3, 0.165], [0.9, 0.355], [0.9, 0.29]]),
        ...Array.from({ length: 8 }, (_, i) => poly("sawSteel", 0.065, [[0.04 + i * 0.105, 0.055 - i * 0.006], [0.14 + i * 0.105, 0.05 - i * 0.006], [0.05 + i * 0.105, -0.055 - i * 0.006]])),
        poly("tint_carpenter", 0.15, [[0.86, -0.05], [0.86, 0.38], [1.02, 0.42], [1.14, 0.3], [1.14, 0.06], [1.02, -0.07]]), poly("beamDark", 0.16, [[0.95, 0.09], [0.95, 0.26], [1.05, 0.26], [1.05, 0.09]]),
      ];
    },
  },
};
