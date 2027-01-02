/**
 * The grinder's house (kind grinder): a terrace of dark rubble blackened by soot, its corner a round grinding tower that
 * bears a giant mortar and its pestle; a tilt hammer works on the roof, bowls of soot in the openings.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { box, cyl } from "../../drawing/hameauOutils.ts";
import { flags } from "../../houses/slimRoofs.ts";
import { awning } from "../../houses/slimHouse.ts";
import { type AtelierTrade, floor } from "../trades/walls.ts";
import { arch } from "../trades/industry.ts";
import { pot, roundWall, rubble, toCorner } from "../trades/shapes.ts";

const STONES = ["rubbleA", "rubbleB", "rubbleC"];
/** The tower's middle and radius. */
const TOWER = { x: -0.13, y: -0.13, r: 0.5, top: 1.78 };
const wall = (how: "door" | "window" | "blank"): Primitive[] => [
  ...rubble(STONES, 1.01, how.length, "rubbleB"),
  ...(how === "door" ? [...arch(0, 0, 0.42, 0.78, "rubbleTop", -0.5, "beamDark", 6), ...[0.2, 0.46].map((z) => box("wIron", 0.36, 0.02, 0.04, 0, -0.525, z))] : how === "window" ? [...arch(0, 0.36, 0.28, 0.42, "rubbleTop", -0.5, "glass", 6), box("rubbleTop", 0.42, 0.1, 0.05, 0, -0.52, 0.31)] : []),
];

export const GRINDER: AtelierTrade = {
  kind: "grinder",
  group: "stone2",
  palette: { tint_grinder: "#5a5552", rubbleA: "#7d7672", rubbleB: "#625c5a", rubbleC: "#8f8781", rubbleTop: "#a59c92", sootDeck: "#45413f", sootDeckPale: "#57524f", mortarBowl: "#cfc6b4", mortarBowlB: "#b5ab98", pestle: "#a8622c", pestleHead: "#e2d8c4" },
  goods: () => [box("wTimber", 0.7, 0.2, 0.06, 0, -0.56, 0.26), ...[-0.26, 0.22].map((x) => box("beamDark", 0.07, 0.16, 0.26, x, -0.56, 0)), ...pot("mortarBowl", "soot", -0.2, -0.57, 0.32, 0.13, 0.13), ...pot("mortarBowlB", "soot", 0.13, -0.57, 0.32, 0.12, 0.12)],
  works: () => [
    ...pot("mortarBowl", "soot", -0.22, -0.6, 0, 0.19, 0.24, 0.5), rod([-0.2, -0.6, 0.3], [-0.04, -0.66, 0.62], 0.035, 0.045, "pestle", 6),
    ...pot("mortarBowlB", "soot", 0.16, -0.62, 0, 0.12, 0.14), ...pot("mortarBowl", "soot", 0.36, -0.56, 0, 0.1, 0.12), ...pot("mortarBowlB", "soot", 0.28, -0.42, 0.14, 0.1, 0.12),
  ],
  own: {
    look: { base: "sootDeck", parapet: ["rubbleA", "rubbleTop"], trim: { band: "rubbleTop", gutter: "rubbleTop", ridge: "rubbleTop" }, cover: (t) => flags(t, ["sootDeck", "sootDeckPale"], 3) },
    wall,
    upper: () => [box("rubbleC", 1, 0.09, 0.13, 0, -0.43, 1)],
    open: (rng) => [...rubble(STONES, 1.01, 3, "rubbleB"), ...arch(0, 0, 0.72, 0.84, "rubbleTop", -0.5, "wPit", 8), ...GRINDER.goods(rng).map((p) => ({ ...p, pos: [p.pos![0] * 0.85, p.pos![1] - 0.08, p.pos![2]] as [number, number, number] }))],
    stall: (rng) => [...rubble(STONES, 1.01, 3, "rubbleB"), ...arch(0, 0, 0.74, 0.7, "rubbleTop", -0.5, "wPit", 8), floor("trodden"), ...GRINDER.works(rng), ...awning(["tint_grinder", "linen"])],
    corner: () => [0, 1, 2, 3, 4].map((i) => box(i % 2 ? "rubbleTop" : "rubbleC", 0.27 - i * 0.012, 0.27 - i * 0.012, 0.21, -0.46, -0.46, i * 0.222)),
    head: (cell) => {
      if (cell === 1) return null;
      const { x, y, r, top } = TOWER;
      // the round tower, its mouth to the corner with the bowls of ground soot in it
      return [
        ...rubble(STONES, 1.01, 1, "rubbleB"), box("rubbleB", 0.09, 1, 1.01, -0.43, 0, 0), ...roundWall(["rubbleB", "rubbleA", "rubbleC", "rubbleA"], x, y, r + 0.05, r, 0, top), cyl("rubbleC", r + 0.02, 0.24, x, y, 1.02, 14, 0.665), cyl("rubbleA", 0.665, 0.26, x, y, 1.26, 14), cyl("rubbleTop", 0.69, 0.06, x, y, 1.52, 14), cyl("rubbleTop", r + 0.07, 0.08, x, y, top, 14),
        ...toCorner([
          box("rubbleA", 0.72, 0.14, 0.84, 0, -r + 0.03, 0),
          ...arch(0, 0, 0.5, 0.78, "rubbleTop", -r - 0.05, "wPit", 8),
          ...pot("mortarBowl", "soot", 0, -r - 0.12, 0, 0.18, 0.22, 0.5),
        ], x, y),
      ];
    },
    top: (cell, t) => {
      const z = t.z1 + 0.05;
      // the tilt hammer: its trestle, the beam, the head over the stone; bowls drying further on
      if (cell === 1) return [
        ...[-0.14, 0.14].map((d) => box("wTimber", 0.08, 0.08, 0.42, 0.02, 0.12 + d, z)), rod([0.02, -0.08, z + 0.4], [0.02, 0.32, z + 0.4], 0.035, 0.035, "beamDark", 6),
        rod([-0.36, 0.12, z + 0.26], [0.36, 0.12, z + 0.52], 0.05, 0.05, "wTimberHi", 5), box("wIron", 0.15, 0.17, 0.26, 0.32, 0.12, z + 0.3), cyl("rubbleTop", 0.16, 0.14, 0.3, 0.12, z, 10), cyl("soot", 0.12, 0.02, 0.3, 0.12, z + 0.14, 10),
      ];
      if (cell === 2 || cell === 4) return [...pot("mortarBowl", "soot", -0.18, 0.04, z, 0.17, 0.17, 0.5), ...pot("mortarBowlB", "soot", 0.2, -0.08, z, 0.14, 0.14, 0.5), ...pot("mortarBowl", "soot", 0.14, 0.24, z, 0.12, 0.12, 0.5)];
      if (cell === 3) return [box("rubbleA", 0.3, 0.3, 0.42, 0.05, 0.1, z), box("rubbleTop", 0.37, 0.37, 0.06, 0.05, 0.1, z + 0.42), cyl("soot", 0.1, 0.02, 0.05, 0.1, z + 0.48, 8)];
      return [];
    },
    tipAt: [TOWER.x, TOWER.y],
    // the mortar on the tower (its top is `up` over the deck), the pestle standing in it
    tip: () => {
      const up = TOWER.top + 0.08 - 1.33;
      return [
        { shape: "lathe", sides: 14, role: "mortarBowl", pos: [0, 0, up], profile: [[0.3, 0], [0.3, 0.07], [0.19, 0.14], [0.24, 0.24], [0.38, 0.4], [0.43, 0.62], [0.47, 0.64], [0.47, 0.72], [0, 0.72]] },
        cyl("mortarBowlB", 0.425, 0.05, 0, 0, up + 0.47, 14, 0.435), cyl("soot", 0.38, 0.02, 0, 0, up + 0.715, 14), cyl("sootHi", 0.26, 0.09, -0.03, 0.03, up + 0.73, 9, 0.1),
        rod([0.02, 0.02, up + 0.62], [0.3, -0.2, up + 1.32], 0.075, 0.1, "pestle", 9), rod([0.3, -0.2, up + 1.32], [0.35, -0.24, up + 1.44], 0.125, 0.1, "pestleHead", 9),
      ];
    },
  },
};
