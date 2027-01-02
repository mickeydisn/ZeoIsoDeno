/** The sheep house: white field stone and violet doors, wool rolled along the eaves, an open shearing porch, a round sheep at its point. */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { hay, sheep } from "../farmThings.ts";
import { box, cyl, grown, moved, turned } from "../../drawing/hameauOutils.ts";
import { bay, dryStone } from "../../harvest/trades/logWalls.ts";
import { awning, type SlimTrade } from "../../houses/slimHouse.ts";
import { NORMAL, outers, ragged, surfaceZ } from "../../houses/slimRoofs.ts";
import { plankDoor, shuttered, still } from "./houseParts.ts";

export const SHEEP_PALETTE: Record<string, string> = {
  chalk: "#ece6d8", chalkB: "#d9d1c0", chalkC: "#c9c0ae", mortar: "#a89f90", plum: "#8a5a86", plumB: "#6d4369", plumPale: "#b98bb4", paleBoard: "#cbb491", paleBoardB: "#b59d7a", paleBoardC: "#dcc8a6", fleece: "#f7f1e2", fleeceB: "#e8dfca", faceDark: "#3d332d", yarnRed: "#c9503c",
};
const STONES = ["chalk", "chalkB", "chalk", "chalkC", "chalkB"];
const bale = (x: number, y: number, z: number, w = 0.26): Primitive[] => [rock("fleece", x, y, z + w * 0.36, w * 0.62, w * 0.46, w * 0.42, still, 0.12, 1), box("plum", 0.03, w * 0.96, w * 0.82, x - w * 0.2, y, z), box("plum", 0.03, w * 0.96, w * 0.82, x + w * 0.2, y, z)];
const yarn = (x: number, y: number, z: number, r: number, role: string): Primitive[] => [rock(role, x, y, z + r, r, r, r, still, 0.02, 1)];

/** A round sheep facing +x, `k` its size, its hoofs on z = 0. */
const roundSheep = (k: number): Primitive[] => {
  const out: Primitive[] = [];
  for (const [x, y] of [[-0.16, -0.1], [0.14, -0.1], [-0.16, 0.1], [0.14, 0.1]]) out.push(rod([x * k, y * k, 0], [x * k, y * k, 0.2 * k], 0.038 * k, 0.045 * k, "faceDark", 6));
  out.push(rock("fleece", 0, 0, 0.38 * k, 0.31 * k, 0.26 * k, 0.25 * k, still, 0.05, 1));
  // the curls
  for (let i = 0; i < 26; i++) {
    const h = 1 - (2 * (i + 0.5)) / 26, r = Math.sqrt(1 - h * h), a = i * 2.4;
    if (h < -0.75) continue;
    out.push(rock(i % 3 ? "fleece" : "fleeceB", Math.cos(a) * r * 0.29 * k, Math.sin(a) * r * 0.24 * k, (0.39 + h * 0.23) * k, 0.1 * k, 0.1 * k, 0.09 * k, () => (i % 7) / 7, 0.12, 0));
  }
  out.push(rod([0.27 * k, 0, 0.53 * k], [0.47 * k, 0, 0.42 * k], 0.105 * k, 0.07 * k, "faceDark", 8), rock("fleece", 0.27 * k, 0, 0.63 * k, 0.12 * k, 0.12 * k, 0.09 * k, still, 0.14, 0));
  for (const s of [-1, 1]) out.push(rod([0.28 * k, s * 0.09 * k, 0.56 * k], [0.24 * k, s * 0.22 * k, 0.51 * k], 0.045 * k, 0.02 * k, "faceDark", 5), rock("fleece", 0.38 * k, s * 0.075 * k, 0.52 * k, 0.024 * k, 0.02 * k, 0.026 * k, still, 0, 0));
  return out;
};

export const SHEEP: Partial<SlimTrade> = {
  look: {
    base: "paleBoardB",
    cover: (t) => [
      ...ragged(t, ["paleBoard", "paleBoardC", "paleBoardB"], -0.03, 0.4, 0.04, 6, 0.04), ...ragged(t, ["paleBoardC", "paleBoard"], 0.43, 0.7, 0.03, 6, 0.04), ...ragged(t, ["paleBoard", "paleBoardC", "paleBoardB"], 0.74, 1, 0.025, 6, 0.03),
      // the wool laid along the eaves
      ...outers(t.shape).flatMap((s) => [-0.44, -0.33, -0.22, -0.11, 0, 0.11, 0.22, 0.33, 0.44].map((u, i) => rock(i % 2 ? "fleece" : "fleeceB", NORMAL[s][0] * 0.57 - NORMAL[s][1] * u, NORMAL[s][1] * 0.57 + NORMAL[s][0] * u, t.z1 + 0.06, 0.085, 0.085, 0.075, () => (i * 0.23) % 1, 0.15, 0))),
    ],
    trim: { band: "plumB", gutter: "plum", ridge: "plum", thick: 0.055 },
  },
  wall: (how) => [
    ...dryStone(STONES, "mortar", 0, 0, how === "door" ? [-0.27, 0.27, 0.84] : undefined),
    ...(how === "door" ? plankDoor("chalkC", "plum", "plumB", -0.51) : how === "window" ? shuttered("chalkC", "plum", 0.38, 0.28, 0.32, -0.545) : []),
  ],
  open: (rng) => [
    ...bay("chalk", "plumB"), box("plum", 0.8, 0.05, 0.26, 0, -0.5, 0), box("plumPale", 0.84, 0.07, 0.045, 0, -0.5, 0.26), ...moved(grown(turned(sheep(0, 0, 0, still), -Math.PI / 2), 1.35), -0.17, -0.36, 0.08), ...moved(grown(turned(sheep(0, 0, 0, still), -Math.PI / 2), 1.2), 0.2, -0.34, 0.1), ...hay(0.36, -0.62, 0.09, 0.14, rng),
  ],
  corner: () => [0, 1, 2, 3].map((i) => box(i % 2 ? "chalkB" : "chalk", i % 2 ? 0.24 : 0.17, i % 2 ? 0.17 : 0.24, 0.24, i % 2 ? -0.43 : -0.465, i % 2 ? -0.465 : -0.43, i * 0.25)),
  stall: () => [
    ...bay("chalk", "plumB"),
    // the bales, the wheel where the wool is spun, its balls
    ...bale(-0.25, -0.52, 0), ...bale(-0.27, -0.5, 0.2, 0.22), box("wSawn", 0.36, 0.2, 0.04, 0.22, -0.54, 0.24), ...[0.08, 0.36].map((x) => box("wTimber", 0.04, 0.16, 0.24, x, -0.54, 0)), ...yarn(0.12, -0.55, 0.28, 0.06, "plum"), ...yarn(0.24, -0.56, 0.28, 0.065, "yarnRed"), ...yarn(0.35, -0.54, 0.28, 0.055, "fleece"), ...yarn(0.0, -0.68, 0, 0.055, "plumPale"),
    ...awning(["plum", "fleece"]),
  ],
  // the shearing porch: posts, a half wall, a sheep half shorn on its stand, the fleece on the ground
  head: (cell, rng) => {
    const m = cell === 0 ? 1 : -1, out: Primitive[] = [
      box("paleBoard", 1.02, 1.0, 0.04, -0.02 * m, -0.03, 0), ...dryStone(STONES, "mortar").map((p) => ({ ...p, pos: [p.pos?.[0] ?? 0, (p.pos?.[1] ?? 0) + 0.84, p.pos?.[2] ?? 0] as [number, number, number] })),
      ...[[-0.45, -0.45], [-0.45, 0.4], [0.44, -0.45]].flatMap(([x, y]) => [box("plumB", 0.11, 0.11, 0.86, x * m, y, 0.14), box("chalk", 0.19, 0.19, 0.16, x * m, y, 0)]), rod([-0.45 * m, -0.45, 0.68], [-0.18 * m, -0.45, 1], 0.04, 0.04, "plumB", 4), rod([0.44 * m, -0.45, 0.68], [0.17 * m, -0.45, 1], 0.04, 0.04, "plumB", 4), rod([-0.45 * m, -0.4, 0.68], [-0.45 * m, -0.13, 1], 0.04, 0.04, "plumB", 4),
    ];
    if (cell) return [...out, ...bale(-0.05, -0.28, 0.04, 0.32), ...bale(-0.3, -0.12, 0.04, 0.32), ...bale(-0.16, -0.2, 0.32, 0.28), ...bale(0.22, 0.12, 0.04, 0.32), ...[0.26, 0.42].map((z) => box("plumPale", 0.05, 0.76, 0.05, 0.45, -0.02, z)), rock("fleeceB", 0.22, -0.5, 0.06, 0.13, 0.1, 0.05, rng, 0.2, 0)];
    return [
      ...out, box("wSawn", 0.62, 0.36, 0.1, -0.02, -0.2, 0.04), ...moved(grown(sheep(0, 0, 0, still), 1.35), -0.04, -0.2, 0.14),
      ...[0.26, 0.42].map((z) => box("plumPale", 0.05, 0.76, 0.05, -0.45, -0.02, z)), rock("fleece", 0.24, -0.5, 0.08, 0.15, 0.12, 0.06, rng, 0.2, 0), rock("fleeceB", -0.2, -0.54, 0.07, 0.12, 0.09, 0.05, rng, 0.2, 0),
      // fleeces hung to dry on the back wall
      ...[-0.2, 0.18].map((x) => rock("fleece", x, 0.26, 0.66, 0.15, 0.05, 0.17, rng, 0.14, 1)),
    ];
  },
  // rolls of wool along the slopes of the straight walls
  top: (cell, t) => cell !== 4 && cell !== 5 ? [] : [-0.24, 0.24].flatMap((x) => [rock("fleece", x, -0.02, surfaceZ(t, x, -0.02) + 0.05, 0.12, 0.1, 0.07, still, 0.16, 0)]),
  tip: () => [cyl("plum", 0.24, 0.1, 0, 0, -0.07, 10, 0.2), ...moved(turned(roundSheep(1.03), Math.PI), -0.02, -0.02, 0)],
};
