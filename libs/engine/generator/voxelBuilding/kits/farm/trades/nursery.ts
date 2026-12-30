/** The tree nursery of the harvest camp: an arbour of laths with no solid wall, leaves growing through its roof, a young tree standing out of it. */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { wateringCan } from "../../harvest/harvest.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";
import type { SlimTrade } from "../../houses/slimHouse.ts";
import { bar } from "../../houses/slimParts.ts";
import { ribs, rows, surfaceZ } from "../../houses/slimRoofs.ts";
import { still } from "./houseParts.ts";

export const NURSERY_PALETTE: Record<string, string> = {
  lath: "#d9bf86", lathB: "#bd9f66", shade: "#5c7d38", sprout: "#86b542", sproutB: "#6a9a35", sproutPale: "#aed05c", potClay: "#c0693c", bedEarth: "#5a3f29", blossom: "#f0b7c4",
};

const pot = (x: number, y: number, z: number, k: number, i: number): Primitive[] => [
  cyl("potClay", 0.05 * k, 0.1 * k, x, y, z, 8, 0.07 * k), cyl("potClay", 0.078 * k, 0.025 * k, x, y, z + 0.09 * k, 8), rod([x, y, z + 0.1 * k], [x, y, z + 0.22 * k], 0.013 * k, 0.01 * k, "woodDark", 4),
  rock(i % 2 ? "sprout" : "sproutPale", x, y, z + 0.24 * k, 0.085 * k, 0.085 * k, (0.08 + (i % 3) * 0.025) * k, still, 0.22, 0),
];
/** A trellis along N over a bed of earth, climbing leaves on it. */
const trellis = (rng: Rng, climb: boolean): Primitive[] => {
  const out: Primitive[] = [
    box("lathB", 1, 0.16, 0.2, 0, -0.44, 0), box("bedEarth", 0.94, 0.1, 0.02, 0, -0.44, 0.19), box("lathB", 1, 0.07, 0.07, 0, -0.45, 0.93),
    ...[-0.47, 0.47].map((x) => box("lathB", 0.07, 0.07, 1, x, -0.45, 0)),
  ];
  // the crossed laths
  for (const d of [-0.32, 0, 0.32]) out.push(bar("lath", 0.025, [Math.max(-0.44, d - 0.36), 0.22 + Math.max(0, -0.44 - (d - 0.36))], [Math.min(0.44, d + 0.36), 0.94 - Math.max(0, d + 0.36 - 0.44)], 0.035, -0.45), bar("lath", 0.025, [Math.max(-0.44, d - 0.36), 0.94 - Math.max(0, -0.44 - (d - 0.36))], [Math.min(0.44, d + 0.36), 0.22 + Math.max(0, d + 0.36 - 0.44)], 0.035, -0.47));
  for (let i = 0; i < 6; i++) out.push(rock(i % 2 ? "sprout" : "sproutB", -0.4 + i * 0.16, -0.46, 0.25, 0.08, 0.075, 0.07 + rng() * 0.04, rng, 0.25, 0));
  if (climb) for (let i = 0; i < 6; i++) out.push(rock(["sproutB", "sprout", "sproutPale"][i % 3], -0.36 + rng() * 0.72, -0.48, 0.35 + i * 0.1, 0.09, 0.05, 0.08, rng, 0.25, 0));
  return out;
};
/** Shelves of pots in an open bay. */
const shelves = (): Primitive[] => [
  ...[-0.47, 0.47].map((x) => box("lathB", 0.07, 0.07, 1, x, -0.45, 0)), box("lathB", 1, 0.07, 0.07, 0, -0.45, 0.93),
  ...[[0.05, -0.56, 0.24], [0.36, -0.46, 0.2]].flatMap(([z, y, d], j) => [box("lath", 0.86, d, 0.04, 0, y, z + 0.06), ...[-0.4, 0.4].map((x) => box("lathB", 0.05, 0.14, z + 0.07, x, y, 0)), ...[-0.32, -0.11, 0.11, 0.32].flatMap((x, i) => pot(x, y, z + 0.1, 1.05, i + j))]),
];

export const NURSERY: Partial<SlimTrade> = {
  look: {
    base: "shade",
    cover: (t) => [...rows(t, "lath", [0.02, 0.26, 0.5, 0.74], 0.07, 0.03), ...ribs(t, "lath", 5, 0.045, 0.05)],
    trim: { band: "lathB", gutter: "lath", ridge: "lathB", thick: 0.045 },
  },
  wall: (how, rng) => how === "door"
    ? [
      // an arch grown over
      box("lathB", 1, 0.07, 0.07, 0, -0.45, 0.93), ...[-0.47, -0.27, 0.27, 0.47].map((x) => box("lathB", 0.06, 0.07, 1, x, -0.45, 0)), ...[-0.37, 0.37].flatMap((x) => [0.25, 0.45, 0.65].map((z) => box("lath", 0.16, 0.03, 0.03, x, -0.45, z))),
      ...[-0.37, 0.37].flatMap((x, j) => [0.1, 0.34, 0.58, 0.8].map((z, i) => rock(["sproutB", "sprout", "sproutPale"][(i + j) % 3], x, -0.48, z, 0.12, 0.08, 0.13, rng, 0.22, 0))), ...[-0.17, 0, 0.17].map((x, i) => rock(i % 2 ? "sproutPale" : "sprout", x, -0.5, 0.92, 0.12, 0.08, 0.08, rng, 0.22, 0)),
      ...[-0.3, 0.32, 0.05].map((x, i) => rock("blossom", x, -0.57, [0.5, 0.74, 0.95][i], 0.035, 0.03, 0.035, rng, 0.2, 0)), box("bedEarth", 0.44, 0.34, 0.02, 0, -0.5, 0),
    ]
    : trellis(rng, how === "window"),
  open: () => shelves(),
  corner: () => [box("lathB", 0.12, 0.12, 1.02, -0.46, -0.46, 0)],
  stall: (rng) => [
    ...shelves(), cyl("wTimber", 0.1, 0.16, 0.33, -0.66, 0, 10, 0.13), rod([0.33, -0.66, 0.16], [0.33, -0.66, 0.42], 0.028, 0.02, "woodDark", 5), rock("sprout", 0.33, -0.66, 0.5, 0.14, 0.13, 0.15, rng, 0.22, 1), ...wateringCan(-0.12, -0.7),
    // laths for an awning, half shade
    ...[-0.45, 0.45].map((x) => box("lathB", 0.045, 0.045, 0.8, x, -0.7, 0)), box("lathB", 0.98, 0.04, 0.05, 0, -0.7, 0.78), ...Array.from({ length: 7 }, (_, i) => box("lath", 0.07, 0.32, 0.03, -0.42 + i * 0.14, -0.57, 0.82, 0, 0.35)),
  ],
  // the leaves that come through between the laths
  top: (cell, t, rng) => {
    const at: [number, number][] = cell === 7 ? [[0.3, 0.3], [0.05, 0.35], [0.38, 0.0]] : cell < 4 ? [[-0.36, 0.1], [0.12, -0.36], [-0.1, -0.12], [0.3, 0.05], [0.02, 0.32], [-0.4, 0.4], [0.42, -0.4]] : [[-0.3, -0.35], [0.05, -0.2], [0.34, -0.32], [-0.18, 0.12], [0.25, 0.1]];
    // the corners are drawn with their outer sides N and W, or N and E
    return [box("bedEarth", 1, 1, 0.015, 0, 0, 0), ...at.map(([x, y], i) => {
      const u = cell === 1 || cell === 3 ? -x : x, r = 0.1 + (i % 3) * 0.025;
      return rock(["sprout", "sproutB", "sproutPale"][i % 3], u, y, surfaceZ(t, u, y) + 0.03, r * 1.2, r * 1.1, r * 0.75, rng, 0.24, 0);
    })];
  },
  // young trees in their tubs, tied to a stake
  feature: (rng) => [[-0.66, -0.2, 1], [-0.64, 0.24, 0.8]].flatMap(([x, y, k]) => [
    cyl("wTimber", 0.11 * k, 0.2 * k, x, y, 0, 10, 0.145 * k), cyl("bedEarth", 0.125 * k, 0.015, x, y, 0.19 * k, 10), rod([x, y, 0.2 * k], [x, y, 0.62 * k], 0.03, 0.022, "woodDark", 5), rock("sprout", x, y, 0.74 * k, 0.17 * k, 0.17 * k, 0.21 * k, rng, 0.2, 1), rock("sproutPale", x - 0.04, y - 0.05, 0.9 * k, 0.1 * k, 0.1 * k, 0.1 * k, rng, 0.2, 0),
  ]),
  tip: () => [
    cyl("lathB", 0.2, 0.08, 0, 0, -0.06, 8, 0.17), rod([0, 0, -0.3], [0.02, 0, 0.42], 0.075, 0.055, "woodDark", 7), rod([0.01, 0, 0.18], [-0.2, -0.05, 0.45], 0.035, 0.025, "woodDark", 5), rod([0.01, 0, 0.25], [0.2, 0.06, 0.5], 0.035, 0.025, "woodDark", 5),
    ...([["sproutB", 0, 0, 0.6, 0.33], ["sprout", -0.2, 0.02, 0.6, 0.22], ["sprout", 0.21, 0.02, 0.64, 0.21], ["sproutB", 0.02, 0.2, 0.62, 0.21], ["sprout", 0.0, -0.2, 0.68, 0.21], ["sprout", 0.03, 0.02, 0.88, 0.24], ["sproutPale", -0.06, -0.07, 1.02, 0.16], ["sproutPale", -0.2, -0.12, 0.76, 0.12]] as const).map(([role, x, y, z, r], i) => rock(role, x * 0.78, y * 0.78, z, r * 0.96, r * 0.96, r * 0.86, () => 0.1 + i * 0.11, 0.16, 1)),
    ...[[-0.24, -0.16, 0.62], [0.12, -0.27, 0.8], [-0.12, -0.18, 0.98], [0.3, -0.1, 0.68], [0.18, 0.2, 0.9], [-0.2, 0.2, 0.72]].map(([x, y, z]) => rock("blossom", x, y, z, 0.045, 0.045, 0.045, still, 0.2, 0)),
  ],
};
