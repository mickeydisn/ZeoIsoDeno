/**
 * The lumberjack's house (kind lumber): walls of logs between whole trunks, a gable stacked full of round wood, plates of
 * bark on the roof, the winter's logs piled against the wall, a felling axe stuck in the ridge.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { box, cyl } from "../../drawing/hameauOutils.ts";
import { bar, plate, roundel } from "../../houses/slimParts.ts";
import { fringe, ragged, ribs } from "../../houses/slimRoofs.ts";
import { bay, floor, gableZ, hash, type HarvestTrade, log, logWall, mast, tilted, woodpile } from "./logWalls.ts";

/** The chopping stump with its axe stuck in it. */
const stumpAxe = (x: number, y: number): Primitive[] => [
  cyl("bark", 0.16, 0.24, x, y, 0, 10, 0.14), cyl("cut", 0.13, 0.012, x, y, 0.24, 10), cyl("ring", 0.07, 0.016, x, y, 0.24, 10),
  box("iron", 0.17, 0.05, 0.13, x - 0.01, y, 0.25), box("ironHi", 0.035, 0.055, 0.15, x - 0.1, y, 0.24),
  rod([x + 0.03, y, 0.34], [x + 0.3, y - 0.04, 0.66], 0.028, 0.022, "polePale", 6),
];

/** Split billets thrown down: wedges of bark and pale wood. */
const billets = (at: [number, number, number][]): Primitive[] =>
  at.flatMap(([x, y, a]) => {
    const dx = Math.cos(a) * 0.1, dy = Math.sin(a) * 0.1;
    return [...log([x - dx, y - dy, 0.05], [x + dx, y + dy, 0.05], 0.05), rod([x - dx, y - dy, 0.085], [x + dx, y + dy, 0.085], 0.03, 0.03, "cut", 5)];
  });

/** The round end of a log that lies along y, its rings. */
const logEnd = (x: number, z: number, r: number, y: number): Primitive[] => [
  roundel("bark", 0.1, x, z, r, y, 10), roundel("cut", 0.05, x, z, r * 0.82, y - 0.04, 10), roundel("ring", 0.05, x, z, r * 0.42, y - 0.047, 8), roundel("cut", 0.05, x, z, r * 0.24, y - 0.053, 6),
];

export const LUMBER: HarvestTrade = {
  kind: "lumber",
  palette: { roof_lumber: "#7a4f30", sawdust: "#c9a672", barkRoof: "#7d5a3e", barkRoofB: "#68482f", barkRoofC: "#937050", axeRed: "#a8402c" },
  stripe: "cut",
  wall: logWall,
  goods: (rng) => {
    const out: Primitive[] = [];
    // the store of logs, end on, filling the bay
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 6 - (row % 2); i++) {
        const x = -0.35 + i * 0.14 + (row % 2) * 0.07, z = 0.07 + row * 0.12;
        out.push(...log([x, -0.5 - rng() * 0.04, z], [x, -0.34, z], 0.066));
      }
    }
    return out;
  },
  works: (rng) => {
    const out: Primitive[] = [floor("sawdust"), ...woodpile(0.18, -0.44, 4, 3, 0.2), ...stumpAxe(-0.24, -0.58)];
    out.push(...billets([[0.02, -0.64, 0.5], [0.3, -0.64, 1.7]]));
    for (let i = 0; i < 8; i++) out.push(box("cut", 0.04, 0.025, 0.012, -0.4 + rng() * 0.8, -0.67 + rng() * 0.2, 0.026, rng() * 3));
    return out;
  },
  emblem: mast,
  mark: () => [
    // a bow saw hung on the wall
    rod([0.18, -0.56, 0.62], [0.42, -0.56, 0.62], 0.014, 0.014, "ironHi", 4), rod([0.18, -0.56, 0.62], [0.3, -0.56, 0.82], 0.02, 0.02, "polePale", 5), rod([0.42, -0.56, 0.62], [0.3, -0.56, 0.82], 0.02, 0.02, "polePale", 5),
  ],
  own: {
    end: "gable",
    look: {
      base: "barkRoofB",
      cover: (t) => [
        ...ragged(t, ["barkRoof", "barkRoofB", "barkRoofC"], -0.03, 0.4, 0.05, 5, 0.09), ...ragged(t, ["barkRoofC", "barkRoof"], 0.42, 0.72, 0.035, 5, 0.09), ...ragged(t, ["barkRoof", "barkRoofC", "barkRoofB"], 0.76, 1, 0.03, 5, 0.05),
        ...ribs(t, "logA", 2, 0.06, 0.085), ...fringe(t, ["barkRoofB", "barkRoof"], 6, 0.08),
      ],
      trim: { band: "bark", gutter: "logB", ridge: "bark", thick: 0.075 },
      gable: { role: "bark" },
    },
    open: (rng) => [...bay("logB", "logA"), ...LUMBER.goods(rng)],
    stall: (rng) => [
      ...bay("logB", "logA"), ...LUMBER.works(rng),
      // slabs of bark for an awning, on two forked sticks
      ...[-0.44, 0.44].map((x) => rod([x, -0.68, 0], [x, -0.66, 0.78], 0.035, 0.028, "bark", 6)),
      ...[0, 1, 2, 3].map((i) => box(["barkRoof", "barkRoofC", "barkRoofB"][i % 3], 0.25, 0.32, 0.045, -0.375 + i * 0.25, -0.58, 0.79 + (i % 2) * 0.012, 0, 0.5)),
    ],
    // a whole trunk at each corner
    corner: () => [rod([-0.46, -0.46, 0], [-0.46, -0.46, 1.03], 0.125, 0.105, "bark", 8), ...[0.3, 0.7].map((z) => cyl("logA", 0.123, 0.05, -0.46, -0.46, z, 8))],
    front: () => {
      const out: Primitive[] = [box("logA", 2.1, 0.1, 0.1, 0, -0.52, 1.03)], r = 0.105;
      for (let row = 0; row < 5; row++) {
        const z = 1.2 + row * r * 1.72 + 0.02;
        for (let i = -5; i <= 5; i++) {
          const x = i * 2 * r + (row % 2) * r, k = r * (0.9 + hash(i + 9, row) * 0.12);
          if (z + r + 0.1 < gableZ("thatch", Math.abs(x) + r * 0.55)) out.push(...logEnd(x, z, k, -0.49 - hash(row, i + 9) * 0.04));
        }
      }
      return out;
    },
    // the year's wood against the side wall, held by two stakes
    feature: () => {
      const out: Primitive[] = [];
      for (let row = 0; row < 6; row++) {
        for (let i = 0; i < 5 - (row % 2); i++) {
          const y = -0.24 + i * 0.155 + (row % 2) * 0.078, z = 0.08 + row * 0.134;
          out.push(...log([-0.76 - hash(i, row) * 0.05, y, z], [-0.5, y, z], 0.076));
        }
      }
      for (const y of [-0.34, 0.47]) out.push(rod([-0.7, y, 0], [-0.7, y, 0.95], 0.035, 0.03, "logA", 6));
      return out;
    },
    tipAt: [0.5, -0.12],
    tip: () => {
      // the axe bites into a log laid on the ridge; its handle rises over the gable
      const at = tilted(0.6, -0.33, 0.53, 1.3), P = (...uv: [number, number][]) => uv.map(([u, v]) => at(u, v));
      return [
        ...log([0, -0.32, 0.03], [0, 0.32, 0.03], 0.13),
        plate("iron", 0.13, P([-0.13, 0.11], [0.13, 0.11], [0.13, -0.1], [-0.13, -0.1])),
        plate("iron", 0.09, P([-0.12, -0.02], [0.12, -0.02], [0.22, -0.3], [-0.22, -0.3])), plate("ironHi", 0.05, P([-0.22, -0.29], [0.22, -0.29], [0.25, -0.41], [-0.25, -0.41])),
        bar("polePale", 0.1, at(-0.17, 0.0), at(0.62, 0.0), 0.11), bar("axeRed", 0.115, at(0.6, 0.0), at(0.8, 0.02), 0.135),
      ];
    },
  },
};
