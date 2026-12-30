/** The smokehouse: tall and charred, louvres in its gable and along its ridge, the smoke coming out of them; a great fish and a ham hung over it. */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { bay } from "../../harvest/trades/logWalls.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl } from "../../drawing/hameauOutils.ts";
import { awning, type SlimTrade } from "../../houses/slimHouse.ts";
import { bar, plate, roundel } from "../../houses/slimParts.ts";
import { ragged, ridgeZ } from "../../houses/slimRoofs.ts";
import { plankDoor, planks, puffs } from "./houseParts.ts";

export const SMOKEHOUSE_PALETTE: Record<string, string> = {
  char: "#57463c", charB: "#42352e", charC: "#6b574a", rust: "#a4532a", rustB: "#c06a35", tarBoard: "#39322f", tarBoardB: "#2d2725", tarBoardC: "#4b423d", smokePuff: "#c9c4bb", trout: "#c9d0cc", troutB: "#8fa3a0", troutBelly: "#efe6d2", troutFin: "#d0713f", hamRed: "#b5482f", hamFat: "#edd3b0", hamBone: "#f1e9d6",
};

/** A fish hung head up from (x, z), `k` long. */
const troutAt = (x: number, z: number, k: number, y: number, t = 0.1): Primitive[] => {
  const P = (...uv: [number, number][]) => uv.map(([u, v]) => [x + u * k, z + v * k] as [number, number]);
  return [
    plate("trout", t, P([-0.11, -0.62], [-0.19, -0.36], [-0.15, -0.12], [-0.04, 0], [0.04, 0], [0.13, -0.14], [0.15, -0.38], [0.07, -0.64]), y), plate("troutB", t * 1.05, P([0.07, -0.64], [0.0, -0.64], [0.05, -0.36], [0.05, -0.02], [0.13, -0.14], [0.15, -0.38]), y),
    plate("troutFin", t * 0.6, P([-0.2, -0.88], [-0.04, -0.58], [0.05, -0.58], [0.2, -0.88], [0, -0.78]), y), plate("troutFin", t * 0.5, P([0.12, -0.24], [0.27, -0.42], [0.12, -0.46]), y), plate("troutFin", t * 0.5, P([-0.28, -0.5], [-0.16, -0.3], [-0.14, -0.46]), y),
    roundel("charB", t * 1.12, x - 0.045 * k, z - 0.12 * k, 0.028 * k, y, 7), bar("troutB", t * 1.08, P([-0.14, -0.2])[0], P([0.05, -0.2])[0], 0.018 * k, y),
  ];
};
const hamAt = (x: number, y: number, z: number, k: number): Primitive[] => [
  { shape: "lathe", sides: 9, role: "hamRed", pos: [x, y, z - 0.62 * k], profile: [[0.08 * k, 0], [0.2 * k, 0.1 * k], [0.21 * k, 0.24 * k], [0.1 * k, 0.46 * k], [0.06 * k, 0.52 * k]] }, cyl("hamFat", 0.1 * k, 0.03 * k, x, y, z - 0.645 * k, 9, 0.12 * k), cyl("hamFat", 0.085 * k, 0.05 * k, x, y, z - 0.17 * k, 8, 0.07 * k), cyl("hamBone", 0.035 * k, 0.14 * k, x, y, z - 0.12 * k, 7),
];
/** Slats set aslant in a frame, dark behind. */
const louvre = (x: number, z: number, w: number, h: number, y: number, n = 4): Primitive[] => [
  box("rust", w + 0.09, 0.06, h + 0.09, x, y, z - 0.045), box("wPit", w, 0.05, h, x, y - 0.015, z), ...Array.from({ length: n }, (_, i) => box("charC", w, 0.03, (h / n) * 0.55, x, y - 0.045, z + (i + 0.25) * (h / n))),
];

export const SMOKEHOUSE: Partial<SlimTrade> = {
  end: "gable",
  look: {
    base: "tarBoardB",
    cover: (t) => [...ragged(t, ["tarBoard", "tarBoardC", "tarBoardB"], -0.03, 0.34, 0.045, 7, 0.05), ...ragged(t, ["tarBoardC", "tarBoard"], 0.36, 0.66, 0.035, 7, 0.05), ...ragged(t, ["tarBoard", "tarBoardB", "tarBoardC"], 0.7, 1, 0.025, 7, 0.04)],
    trim: { band: "charB", gutter: "rust", ridge: "tarBoardB", thick: 0.05 },
    gable: { role: "char" },
  },
  wall: (how) => [
    ...planks(["char", "charB", "charC"], "charB"), box("rust", 1, 0.03, 0.06, 0, -0.5, 0.92), box("wStoneB", 1, 0.14, 0.13, 0, -0.45, 0),
    ...(how === "door" ? plankDoor("rust", "charC", "tarBoardB", -0.51) : how === "window" ? louvre(0, 0.4, 0.34, 0.34, -0.51) : [box("rust", 0.6, 0.03, 0.04, 0, -0.505, 0.68), ...[-0.2, 0, 0.2].flatMap((x) => troutAt(x, 0.68, 0.36, -0.53, 0.05))]),
  ],
  open: () => [
    ...bay("char", "rust"), rod([-0.42, -0.52, 0.64], [0.42, -0.52, 0.64], 0.02, 0.02, "wTimber", 5), ...troutAt(-0.3, 0.63, 0.44, -0.52, 0.06), ...hamAt(-0.1, -0.52, 0.64, 0.5), ...troutAt(0.1, 0.63, 0.44, -0.52, 0.06), ...hamAt(0.3, -0.52, 0.64, 0.5),
    box("ember", 0.7, 0.03, 0.08, 0, -0.33, 0.01),
  ],
  corner: () => [box("charB", 0.14, 0.14, 1, -0.455, -0.455, 0), ...[0.12, 0.8].map((z) => box("rust", 0.16, 0.16, 0.05, -0.455, -0.455, z))],
  stall: (rng) => [
    ...bay("char", "rust"),
    // the rack over its fire
    ...[-0.4, 0.4].map((x) => box("charB", 0.05, 0.05, 0.68, x, -0.58, 0)), rod([-0.44, -0.58, 0.67], [0.44, -0.58, 0.67], 0.022, 0.022, "wTimber", 5), ...troutAt(-0.27, 0.66, 0.44, -0.58, 0.06), ...hamAt(0, -0.58, 0.67, 0.45), ...troutAt(0.24, 0.66, 0.44, -0.58, 0.06),
    cyl("wStoneB", 0.17, 0.08, 0, -0.6, 0, 10), cyl("ember", 0.09, 0.17, 0, -0.6, 0.07, 6, 0.01), cyl("emberPale", 0.05, 0.13, 0.02, -0.62, 0.07, 5, 0.005), rock("smokePuff", -0.2, -0.62, 0.2, 0.07, 0.06, 0.06, rng, 0.2, 0),
    ...awning(["rust", "charC"]),
  ],
  front: (tail) => [box("rust", 2.06, 0.07, 0.08, 0, -0.5, 1.02), ...louvre(0, 1.22, 0.62, 0.46, -0.49, 5), ...(tail ? [] : [-0.5, 0.5].flatMap((x) => louvre(x, 1.18, 0.2, 0.2, -0.49, 3)))],
  // a raised vent along the ridge: each side of the house draws its half
  top: (cell) => {
    if (cell !== 4 && cell !== 5) return [];
    const z = ridgeZ("hearth");
    return [box("charB", 0.62, 0.17, 0.32, 0, 0.415, z - 0.14), ...[0.0, 0.08].map((d) => box("rustB", 0.56, 0.02, 0.04, 0, 0.325, z + d - 0.0)), { shape: "hull", role: "tarBoardC", planes: [[1, 0, 0, 0.38], [-1, 0, 0, 0.38], [0, 1, 0, 0.5], [0, -1, 0, -0.27], [0, 0, -1, -z - 0.15], [0, -0.6, 1, z + 0.34 - 0.3]] }, ...puffs(0.05, 0.4, z + 0.4, 0.075, 2, "smokePuff")];
  },
  // the fire pit of dry stone and its flue, against the corner
  feature: () => [
    { shape: "lathe", sides: 9, role: "cragB", pos: [-0.43, -0.43, 0], profile: [[0.4, 0], [0.38, 0.34], [0.24, 0.7], [0.18, 0.98], [0.16, 1.3], [0.2, 1.32], [0.2, 1.41], [0.12, 1.41]] },
    ...[[-0.75, -0.56, 0.14, 0.09], [-0.7, -0.62, 0.32, 0.075], [-0.29, -0.76, 0.12, 0.09], [-0.74, -0.32, 0.3, 0.08], [-0.6, -0.76, 0.1, 0.06], [-0.35, -0.74, 0.4, 0.075], [-0.66, -0.5, 0.62, 0.06], [-0.46, -0.66, 0.74, 0.055]].map(([x, y, z, r], i) => rock(i % 2 ? "stonePale" : "stoneMid", x, y, z, r, r, r * 0.7, () => i * 0.12, 0.15, 0)),
    // the mouth, on the front
    { shape: "hull", role: "wPit", pos: [-0.43, -0.43, 0], planes: [[1, 1, 0, 0.1], [-1, -1, 0, 0.59], [1, -1, 0, 0.24], [-1, 1, 0, 0.24], [0, 0, 1, 0.34], [0, 0, -1, 0]] }, { shape: "hull", role: "ember", pos: [-0.43, -0.43, 0], planes: [[1, 1, 0, 0.1], [-1, -1, 0, 0.6], [1, -1, 0.5, 0.24], [-1, 1, 0.5, 0.24], [0, 0, 1, 0.24], [0, 0, -1, 0]] }, { shape: "hull", role: "emberPale", pos: [-0.43, -0.43, 0], planes: [[1, 1, 0, 0.1], [-1, -1, 0, 0.6], [1, -1, 0.5, 0.12], [-1, 1, 0.5, 0.12], [0, 0, 1, 0.16], [0, 0, -1, 0]] },
    ...puffs(-0.43, -0.43, 1.52, 0.085, 2, "smokePuff"),
  ],
  tipAt: [0.5, 0.1],
  tip: () => [
    // the gallows on the ridge
    ...[-0.46, 0.46].flatMap((x) => [box("rust", 0.075, 0.09, 1.55, x, 0, -0.5)]), box("rust", 1.06, 0.1, 0.085, 0, 0, 1.02), box("tarBoardC", 1.1, 0.2, 0.035, 0, 0, 1.1),
    ...troutAt(-0.17, 1.02, 1.0, 0, 0.14), ...hamAt(0.23, 0, 1.03, 0.95),
  ],
};
