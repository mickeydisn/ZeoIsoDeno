/**
 * The style of the ridge shepherds: stone watch hut, dry-stone wall, grass ground. Handed the near style by outposts.ts
 * (types only from there: a value would make a cycle). Pure.
 */
import type { OutpostStyle } from "../outposts.ts";
import { box, cyl, flat, type Primitive, rod } from "../../homes/homesTools.ts";
import { cone, dot } from "../cut/outpostsCutShell.ts";
import { drywall, sheep, stone } from "../cut/outpostsCutRidge.ts";

export const RIDGE_PALETTE: Record<string, string> = {
  rgStone: "#a9a79c", rgStoneB: "#8f8d83", rgStoneC: "#c6c3b4", rgTurf: "#6f8f3c", rgTurfB: "#5f7c33", rgTurfC: "#86a24a", rgSlate: "#666a70", rgSlateB: "#54585e",
  rgWood: "#6e4a2a", rgDoor: "#8a5a32", rgPlaster: "#e2dcc8", rgWool: "#f3efe2", rgWoolB: "#d8d0ba", rgFace: "#332b24", rgHay: "#d9b54a", rgHayB: "#c29a35",
  rgCheese: "#f0c64e", rgCheeseB: "#cf8f2e", rgDye: "#a8453a", rgDyeB: "#4a6a8c", rgSail: "#efe7cf", rgSoil: "#97a864", rgSoilB: "#879957", rgSoilC: "#a89a6c",
};

export const ridgeStyle = (_near: OutpostStyle): OutpostStyle => {
  const fence = (_rng: unknown, x0: number, x1: number): Primitive[] => drywall(x0, x1, 0, 0.36);
  const post = (): Primitive[] => [box("rgStoneB", 0.26, 0.26, 0.44, 0, 0, 0), box("rgStone", 0.2, 0.2, 0.2, 0, 0, 0.44), dot("rgStoneC", 0, 0, 0.66, 0.13, 0.08)];
  return {
    turret: () => [cyl("rgStoneB", 0.44, 1.2, 0, 0, 0, 12, 0.36), ...[0, 1, 2, 3, 4].flatMap((j) => [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i * 0.9 + j * 0.45, r = 0.43 - j * 0.015; return stone(Math.cos(a) * r, Math.sin(a) * r, 0.14 + j * 0.23, 0.09, 0.09, 0.07, i + j); })),
      box("dark", 0.22, 0.05, 0.44, 0, -0.42, 0), box("flameB", 0.12, 0.05, 0.14, 0, -0.38, 0.8), cyl("rgWood", 0.44, 0.07, 0, 0, 1.2, 12), ...cone(["rgTurf", "rgTurfB", "rgTurfC"], 0, 0, 1.27, 0.54, 0.6, 10, "rgWood"), rod([0, 0, 1.85], [0, 0, 2.15], 0.02, 0.015, "rgWood", 4), dot("rgWool", 0, 0, 2.18, 0.07)],
    soil: "rgSoil",
    spots: ["rgSoilB", "rgSoilB", "rgTurfC", "rgSoil"],
    open(rng, roll, spot) {
      if (roll < 0.07) return [stone(spot(), spot(), 0.06, 0.16, 0.13, 0.12, Math.floor(rng() * 9))];
      if (roll < 0.11) return sheep(spot() * 0.6, spot() * 0.6, rng() * 6);
      return roll < 0.3 ? [0, 1, 2, 3].map(() => cyl("rgTurfB", 0.03, 0.08 + rng() * 0.07, spot(), spot(), 0, 4, 0.004)) : [];
    },
    way(rng, square, spot) {
      const out: Primitive[] = [box("rgSoilC", 1, 1, 0.01, 0, 0, 0.004)];
      for (let i = 0; i < (square ? 9 : 6); i++) out.push(flat(rng() < 0.5 ? "rgStone" : "rgStoneC", square ? 0.17 : 0.11, 0.015 + i * 0.0002, 0.008, 7, square ? (i % 3 - 1) * 0.33 + spot() * 0.04 : spot(), square ? (Math.floor(i / 3) - 1) * 0.33 + spot() * 0.04 : spot()));
      return out;
    },
    fence,
    post,
    gate(rng) {
      return [...fence(rng, -1, -0.78), ...fence(rng, 0.78, 1), ...[-0.66, 0.66].flatMap((x) => [box("rgStoneB", 0.3, 0.3, 0.9, x, 0, 0), ...[0.2, 0.46, 0.72].map((z) => box("rgStoneC", 0.34, 0.34, 0.07, x, 0, z)), dot("rgStoneC", x, 0, 0.98, 0.17, 0.11)]),
        box("rgWood", 1.62, 0.16, 0.13, 0, 0, 1.12), ...[-0.62, 0.62].map((x) => box("rgWood", 0.1, 0.1, 0.24, x, 0, 0.92)), dot("rgWoolB", 0, -0.11, 1.18, 0.09),
        ...[-1, 1].flatMap((k) => [rod([k * 0.06, -0.12, 1.2], [k * 0.24, -0.12, 1.28], 0.03, 0.024, "rgWool", 5), rod([k * 0.24, -0.12, 1.28], [k * 0.22, -0.12, 1.12], 0.024, 0.01, "rgWool", 5)])];
    },
  };
};
