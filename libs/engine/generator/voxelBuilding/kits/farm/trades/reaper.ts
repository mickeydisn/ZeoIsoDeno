/** The reapers' hall: a golden thatch on posts, full of sheaves, a rick leaning on its corner; a great sheaf and a sickle at its point. */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { stook } from "../farmThings.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";
import { arc, bay, greatSheaf } from "../../harvest/trades/logWalls.ts";
import { awning, type SlimTrade } from "../../houses/slimHouse.ts";
import { bar, plate } from "../../houses/slimParts.ts";
import { fringe, ragged } from "../../houses/slimRoofs.ts";
import { plankDoor } from "./houseParts.ts";

export const REAPER_PALETTE: Record<string, string> = {
  gold: "#e0ac35", goldB: "#c48f26", goldC: "#f0c75a", ochreWall: "#cf9a4d", ochreWallB: "#b6823a", hallPost: "#7b4f2b", straw: "#dfc277", earHead: "#f3cf4f", steel: "#cfd6da", steelB: "#98a2a9", sashRed: "#b8402c",
};
const SHEAF = ["straw", "goldB", "earHead", "sashRed"] as const;

/** Sheaves in rows, those behind stand on a rack. */
const stacked = (rng: Rng): Primitive[] => [...[-0.3, 0, 0.3].flatMap((x) => greatSheaf(x, -0.47, 0, 0.56 + rng() * 0.05, 0.15, SHEAF, 6))];
const scythe = (x: number, y: number, m = 1): Primitive[] => [
  rod([x, y - 0.08, 0], [x + 0.12 * m, y, 0.84], 0.024, 0.022, "hallPost", 6), rod([x + 0.06 * m, y - 0.04, 0.45], [x + 0.16 * m, y - 0.08, 0.45], 0.018, 0.018, "hallPost", 5),
  ...arc("steel", 0.03, [x - 0.12 * m, 0.42], 0.44, m > 0 ? 1.0 : 2.14, m > 0 ? 2.5 : 0.64, 0.1, 0.03, y - 0.02, 7),
];
const ochre = (): Primitive[] => [box("ochreWall", 1, 0.09, 1, 0, -0.43, 0), ...[-0.46, 0, 0.46].map((x) => box("hallPost", 0.08, 0.05, 1, x, -0.48, 0)), ...[0, 0.46, 0.92].map((z) => box("hallPost", 1, 0.045, 0.07, 0, -0.478, z))];

export const REAPER: Partial<SlimTrade> = {
  look: {
    base: "goldB",
    cover: (t) => [...ragged(t, ["goldB", "gold"], -0.04, 0.28, 0.06, 8, 0.1), ...ragged(t, ["goldC", "gold"], 0.3, 0.6, 0.045, 8, 0.11), ...ragged(t, ["gold", "goldC", "goldB"], 0.68, 1, 0.035, 8, 0.08), ...fringe(t, ["goldB", "goldC"], 14, 0.16)],
    trim: { band: "hallPost", gutter: "goldB", ridge: "goldC", thick: 0.075 },
  },
  wall: (how) => [
    ...ochre(), ...(how === "door" ? plankDoor("hallPost", "sashRed", "hallPost") : how === "window" ? scythe(0.02, -0.55) : [bar("hallPost", 0.04, [-0.42, 0.52], [-0.04, 0.92], 0.06, -0.478), bar("hallPost", 0.04, [0.04, 0.92], [0.42, 0.52], 0.06, -0.478)]),
  ],
  open: (rng) => [...bay("ochreWall", "hallPost"), ...stacked(rng)],
  corner: () => [box("hallPost", 0.14, 0.14, 1, -0.455, -0.455, 0)],
  stall: (rng) => [
    ...bay("ochreWall", "hallPost"), ...greatSheaf(-0.27, -0.52, 0, 0.6, 0.16, SHEAF, 7), ...greatSheaf(0.02, -0.5, 0, 0.56, 0.15, SHEAF, 7), ...scythe(0.3, -0.56), cyl("wicker", 0.1, 0.13, -0.05, -0.7, 0, 10, 0.13), cyl("earHead", 0.12, 0.03, -0.05, -0.7, 0.12, 10, 0.06),
    ...Array.from({ length: 6 }, () => box("earHead", 0.035, 0.1, 0.02, 0.1 + rng() * 0.3, -0.72 + rng() * 0.08, 0.01, rng() * 3)), ...awning(["gold", "sashRed"]),
  ],
  // the hall, open on its posts, the harvest standing in it
  head: (cell, rng) => {
    const m = cell === 0 ? 1 : -1, out: Primitive[] = [
      box("stubble", 1.04, 1.0, 0.02, -0.02 * m, -0.04, 0), box("ochreWall", 1, 0.08, 1, 0, 0.44, 0), ...[-0.3, 0, 0.3].map((x) => box("hallPost", 0.06, 0.03, 1, x, 0.39, 0)),
      ...[[-0.45, -0.45], [-0.45, 0.4], [0.44, -0.45]].map(([x, y]) => box("hallPost", 0.13, 0.13, 1, x * m, y, 0)), rod([-0.45 * m, -0.45, 0.62], [-0.12 * m, -0.45, 1], 0.045, 0.045, "hallPost", 4), rod([0.44 * m, -0.45, 0.62], [0.12 * m, -0.45, 1], 0.045, 0.045, "hallPost", 4), rod([-0.45 * m, -0.4, 0.62], [-0.45 * m, -0.08, 1], 0.045, 0.045, "hallPost", 4),
    ];
    for (const [x, y] of cell ? [[0.18, -0.22], [-0.14, -0.26], [0.0, 0.12], [0.28, 0.14], [-0.3, 0.12]] : [[0.18, -0.24], [-0.02, 0.12], [0.28, 0.14], [-0.14, -0.2]]) out.push(...greatSheaf(x, y, 0.02, 0.76 + rng() * 0.08, 0.17, SHEAF, 7));
    // sheaves thrown up under the roof
    for (const x of [-0.25, 0.05, 0.32]) out.push(rod([x, 0.28, 0.86], [x + 0.04, -0.12, 0.93], 0.06, 0.1, "straw", 7));
    return out;
  },
  // the rick against the corner, thatched, a fork in it
  feature: () => [
    { shape: "lathe", sides: 10, role: "gold", pos: [-0.62, 0.06, 0], profile: [[0.26, 0], [0.31, 0.3], [0.29, 0.52], [0.14, 0.86], [0, 0.98]] }, { shape: "lathe", sides: 10, role: "goldC", pos: [-0.62, 0.06, 0.54], profile: [[0.33, 0], [0.18, 0.28], [0.04, 0.5], [0, 0.52]] },
    ...Array.from({ length: 10 }, (_, i) => box(i % 2 ? "goldB" : "goldC", 0.07, 0.07, 0.12, -0.62 + Math.cos(i * 0.628) * 0.3, 0.06 + Math.sin(i * 0.628) * 0.3, 0.46 - (i % 3) * 0.03, i * 0.628)), cyl("sashRed", 0.05, 0.07, -0.62, 0.06, 1.0, 7),
    rod([-0.86, -0.3, 0], [-0.76, -0.12, 0.8], 0.02, 0.018, "hallPost", 5), ...stook(-0.66, -0.46, 1.1),
  ],
  tip: () => [
    cyl("goldB", 0.24, 0.1, 0, 0, -0.07, 10, 0.2), ...greatSheaf(0, 0.02, -0.05, 1.0, 0.31, SHEAF, 17),
    // the sickle hung round it
    ...arc("steel", 0.06, [0.02, 0.5], 0.4, -2.0, 1.15, 0.15, 0.03, -0.27, 13), ...arc("steelB", 0.07, [0.02, 0.5], 0.36, -2.0, 0.7, 0.05, 0.03, -0.27, 11), bar("hallPost", 0.1, [-0.42, -0.02], [-0.13, 0.15], 0.1, -0.27), plate("sashRed", 0.11, [[-0.2, 0.05], [-0.23, 0.13], [-0.15, 0.17], [-0.11, 0.09]], -0.27),
  ],
};
