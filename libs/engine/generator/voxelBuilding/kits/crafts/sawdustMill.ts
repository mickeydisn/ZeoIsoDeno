/**
 * The sawdust mill of age 3 (grow_craft3): a small mill tower of the research kit, two tiles by two, glued by its back to
 * a workshop house. A toothed wheel and its door in front, a hopper over its roof, planks leaning, sawdust at its foot.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rod } from "../camp/camp.ts";
import { box, cyl, gable, heap, type Rng } from "../drawing/hameauOutils.ts";
import { bar, plate } from "../houses/slimParts.ts";
import type { Model } from "../research/researchTools.ts";

export const SAWDUST_PALETTE: Record<string, string> = {
  smBrick: "#96503c", smBrickPale: "#b4735a", smCut: "#c2bdae", smWood: "#e0ae68", smWoodMid: "#c48e4c", smWoodEnd: "#f2d49c",
  smWoodDark: "#4a3222", smRoof: "#3f4956", smRoofDark: "#2b323c", smIron: "#3a3a40", smGlass: "#ffd98a", smDust: "#efd08c", smDustPale: "#fbe6b0",
};

/** A toothed wheel standing along the wall, its centre at (x, z). */
const wheel = (x: number, z: number, r: number, y: number): Primitive[] => {
  const at = (a: number, d: number): [number, number] => [x + d * Math.cos(a), z + d * Math.sin(a)];
  const ring = (d: number): [number, number][] => Array.from({ length: 12 }, (_, i) => at(-i * Math.PI / 6, d));
  return [
    ...Array.from({ length: 10 }, (_, i) => bar("smWoodDark", 0.08, at(i * Math.PI / 5, r * 0.85), at(i * Math.PI / 5, r * 1.24), r * 0.27, y)),
    plate("smWoodDark", 0.09, ring(r), y), plate("smWoodEnd", 0.03, ring(r * 0.72), y - 0.055),
    ...[0, 1, 2].map((i) => bar("smWoodDark", 0.03, at(i * Math.PI / 3, r * 0.7), at(i * Math.PI / 3 + Math.PI, r * 0.7), 0.07, y - 0.075)),
    plate("smIron", 0.06, ring(r * 0.2), y - 0.095),
  ];
};
const dust = (x: number, y: number, r: number, h: number, rng: Rng): Primitive[] => [
  cyl("smDust", r, h, x, y, 0, 12, 0.02), ...heap(["smDust", "smDustPale"], x, y, r * 0.95, r * 0.9, 16, 0.08, h * 0.8, rng),
];

const draw = (rng: Rng): Primitive[] => {
  const X = 0.16, W = 1.26, D = 1.36, Y = 0.24, front = Y - D / 2, side = X - W / 2;
  const out: Primitive[] = [
    // the brick foot, its stone courses and its door
    box("smBrick", W, D, 0.95, X, Y, 0), box("smCut", W + 0.08, D + 0.08, 0.1, X, Y, 0.93),
    box("smCut", 0.5, 0.06, 0.82, X + 0.3, front - 0.02, 0), box("smWoodDark", 0.38, 0.06, 0.74, X + 0.3, front - 0.05, 0),
    ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box("smBrickPale", 0.14, 0.14, 0.93, X + a * W / 2, Y + b * D / 2, 0))),
    // the timber storeys, narrower
    box("smWood", W - 0.14, D - 0.14, 1.35, X, Y, 1.03),
    ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box("smWoodDark", 0.11, 0.11, 1.35, X + a * (W - 0.14) / 2, Y + b * (D - 0.14) / 2, 1.03))),
    ...[1.68, 2.34].flatMap((z) => [box("smWoodDark", W - 0.1, D - 0.1, 0.08, X, Y, z)]),
    box("smGlass", 0.22, 0.04, 0.26, X + 0.28, front + 0.05, 1.95), box("smGlass", 0.04, 0.24, 0.26, side + 0.05, Y, 1.95),
    ...gable("smRoof", "smRoofDark", "smWoodMid", X, Y, 2.4, W + 0.04, D + 0.04, 0.55),
    // the hopper over the ridge: a square funnel of boards, planks fed into its mouth
    cyl("smWoodMid", 0.13, 0.5, X, Y, 2.95, 4, 0.56), cyl("smWoodDark", 0.58, 0.09, X, Y, 3.44, 4), cyl("smDust", 0.49, 0.12, X, Y, 3.5, 4, 0.06),
    ...[[-0.14, 0.55], [0.06, 0.72], [0.22, 0.46]].map(([d, h]) => rod([X + d * 0.4, Y, 3.4], [X + d * 1.5, Y - 0.05, 3.45 + h], 0.045, 0.045, "smWoodEnd", 4)),
    // the wheel on the front wall, driving a smaller one
    ...wheel(X - 0.22, 1.22, 0.43, front - 0.04), ...wheel(X + 0.34, 1.34, 0.18, front - 0.03),
    // planks leaning against the side, a pile laid flat before it
    ...[0.05, 0.25, 0.45, 0.64].map((y, i) => rod([side - 0.3, y, 0], [side - 0.02, y, 1.25 + 0.08 * (i % 2)], 0.075, 0.075, i % 2 ? "smWood" : "smWoodEnd", 4)),
    ...[0, 1, 2, 3].map((i) => box(i % 2 ? "smWood" : "smWoodMid", 0.26, 0.56, 0.07, -0.72, -0.2, i * 0.085)),
    // the sawdust the mill throws out, and its spout
    rod([side + 0.1, front - 0.02, 0.75], [-0.6, -0.68, 0.5], 0.08, 0.07, "smWoodDark", 4), ...dust(-0.6, -0.7, 0.3, 0.44, rng),
  ];
  return out;
};

export const SAWDUST_MODELS: Record<string, Model> = { sawdustmill: { w: 2, d: 2, parts: { a: draw } } };
