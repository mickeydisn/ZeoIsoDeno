/**
 * The style of the valley orchards: brick pigeon house, vine trellis fence, green ground. Handed the near style by
 * outposts.ts (types only from there: a value would make a cycle). Pure.
 */
import type { OutpostStyle } from "../outposts.ts";
import { box, cyl, flat, type Primitive, rod } from "../../homes/homesTools.ts";
import { cone, dot, range } from "../cut/outpostsCutShell.ts";

export const ORCHARD_PALETTE: Record<string, string> = {
  orBrick: "#b5603f", orBrickB: "#96492f", orPlaster: "#e8d9b6", orStone: "#c2b59c", orWood: "#a2703f", orWoodB: "#5e3c22", orSlate: "#5d6470", orSlateB: "#4b525e",
  orDoor: "#4f7a4a", orFrame: "#3f6b55", orWhite: "#f2efe4", orGlass: "#bcdcc6", orGlassB: "#9fc9b4", orGlow: "#ffd98a", orAwn: "#b8432f",
  orRed: "#d2362b", orGold: "#f0b429", orPear: "#c6cf3f", orPlum: "#6d3b73", orLeaf: "#3f7a2c", orLeafB: "#2f6325", orLeafC: "#62973a",
  orStraw: "#e0bd62", orStrawB: "#c49c45", orCopper: "#c46a35", orCider: "#d99021", orPomace: "#c98a3c", orSoil: "#86a84e", orSoilB: "#769843", orSoilC: "#b0a070",
};

export const orchardStyle = (_near: OutpostStyle): OutpostStyle => {
  const post = (): Primitive[] => [box("orBrick", 0.22, 0.22, 0.58, 0, 0, 0), box("orStone", 0.29, 0.29, 0.07, 0, 0, 0.58), dot("orRed", 0, 0, 0.73, 0.09)];
  const fence = (_rng: unknown, x0: number, x1: number): Primitive[] => {
    const n = Math.max(1, Math.round((x1 - x0) / 0.2)), w = (x1 - x0) / n;
    return [...range(n).flatMap((i) => [box("orWhite", 0.045, 0.045, 0.46, x0 + (i + 0.5) * w, 0, 0), dot(i % 3 ? "orLeaf" : "orLeafB", x0 + (i + 0.5) * w, 0, 0.16 + (i % 3) * 0.1, w * 0.62, 0.09), ...i % 4 === 2 ? [dot("orRed", x0 + (i + 0.5) * w, -0.09, 0.3, 0.04)] : []]),
      ...[0.18, 0.4].map((z) => box("orWhite", x1 - x0, 0.035, 0.035, (x0 + x1) / 2, 0, z))];
  };
  return {
    turret: () => [cyl("orStone", 0.46, 0.16, 0, 0, 0, 8), cyl("orBrick", 0.4, 1.15, 0, 0, 0.14, 8), cyl("orStone", 0.45, 0.07, 0, 0, 0.82, 8), box("dark", 0.22, 0.08, 0.42, 0, -0.35, 0), ...[-0.14, 0.14].flatMap((x) => [box("dark", 0.09, 0.06, 0.12, x, -0.37, 0.98), dot("orWhite", x, -0.42, 0.98, 0.045)]),
      cyl("orStone", 0.46, 0.07, 0, 0, 1.29, 8), ...cone(["orSlate", "orSlateB"], 0, 0, 1.36, 0.55, 0.62, 8, "orBrickB"), cyl("orWhite", 0.13, 0.2, 0, 0, 1.86, 8), ...cone(["orSlate", "orSlateB"], 0, 0, 2.06, 0.2, 0.24, 8, "orBrickB"), dot("orGold", 0, 0, 2.34, 0.05)],
    soil: "orSoil",
    spots: ["orSoilB", "orSoilB", "orLeafC", "orSoil"],
    open(rng, roll, spot) {
      if (roll < 0.06) return [rod([0, 0, 0], [0, 0, 0.3], 0.03, 0.025, "orWoodB", 5), dot("orLeaf", 0, 0, 0.42, 0.19, 0.17), ...[0, 1, 2, 3].map((i) => dot("orRed", Math.cos(i * 1.7) * 0.16, Math.sin(i * 1.7) * 0.16, 0.44, 0.035))];
      return roll < 0.24 ? [0, 1, 2, 3].map((i) => dot(["orWhite", "orGold", "orLeafC"][i % 3], spot(), spot(), 0.03 + rng() * 0.02, 0.03)) : [];
    },
    way(rng, square, spot) {
      const out: Primitive[] = [box("orSoilC", 1, 1, 0.01, 0, 0, 0.004)];
      if (square) out.push(...range(16).map((i) => box((i + (i >> 2)) % 2 ? "orStone" : "orPlaster", 0.23, 0.23, 0.012, -0.375 + (i % 4) * 0.25, -0.375 + Math.floor(i / 4) * 0.25, 0.012)));
      else out.push(...range(7).map((i) => flat(rng() < 0.5 ? "orStone" : "orPlaster", 0.08, 0.015 + i * 0.0002, 0.007, 7, spot(), spot())));
      return out;
    },
    fence,
    post,
    gate(rng) {
      const arc = (i: number): [number, number, number] => [-Math.cos(i / 10 * Math.PI) * 0.66, 0, 0.98 + Math.sin(i / 10 * Math.PI) * 0.46];
      return [...fence(rng, -1, -0.78), ...fence(rng, 0.78, 1), ...[-0.66, 0.66].flatMap((x) => [box("orStone", 0.34, 0.34, 0.14, x, 0, 0), box("orBrick", 0.27, 0.27, 0.86, x, 0, 0.12), box("orStone", 0.35, 0.35, 0.08, x, 0, 0.96), box("orGlow", 0.09, 0.05, 0.13, x, -0.16, 0.62)]),
        ...range(10).map((i) => rod(arc(i), arc(i + 1), 0.05, 0.05, "orWoodB", 5)), ...range(11).map((i) => dot(i % 2 ? "orLeaf" : "orLeafB", arc(i)[0], 0, arc(i)[2] + 0.03, 0.11, 0.09)), ...[2, 5, 8].map((i) => dot("orRed", arc(i)[0], -0.11, arc(i)[2], 0.065)),
        rod([0, 0, 1.44], [0, 0, 1.24], 0.008, 0.008, "iron", 4), box("orWood", 0.5, 0.06, 0.27, 0, 0, 0.98), dot("orRed", 0, -0.05, 1.11, 0.09)];
    },
  };
};
