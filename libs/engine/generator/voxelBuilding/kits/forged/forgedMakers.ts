/** The warm craft houses of the caravans, part 1 (3 x 3): cheese, orchard, maps, compasses. Each tool giant, outside. */
import { count } from "../industry/worksParts.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp/camp.ts";
import { bay, beam, block, heap, pipe, rivets, stain, tagged, wheel } from "./forgedParts.ts";
import { bag, chest, court, dial, house, keg, vat } from "./forgedCraftParts.ts";
import { CHEESE, COMPASS, GLOBE, PRESS, ROCK, TURN } from "./forgedMoving.ts";
import { ring } from "./forgedRound.ts";
import { box, cyl, type Rng } from "../drawing/hameauOutils.ts";

/** The cheese house: a great copper cauldron being stirred, milk churns in, yellow wheels ripening out. */
export function cheeseHouse(_rng: Rng, fill: number): Primitive[] {
  const [x, y] = CHEESE;
  const out: Primitive[] = [...court(3, 301), ...house(-0.65, -0.9, 1.4, 0.8, 301, "wIns"), ...vat("wCopper", "wIns", x, y, 0.14, 0.62, 0.42)];
  out.push(...[0, 1, 2, 3, 4].map((i) => cyl("wGlow", 0.08, 0.05, x - 0.4 + i * 0.2, y + 0.62, 0.09, 6)));
  out.push(...tagged(TURN, [rod([x - 0.54, y, 0.66], [x + 0.54, y, 0.66], 0.055, 0.055, "wTimberHi", 6), cyl("wIron", 0.09, 0.25, x, y, 0.45, 8), box("wSawn", 0.08, 0.3, 0.24, x - 0.4, y, 0.46), box("wSawn", 0.08, 0.3, 0.24, x + 0.4, y, 0.46)]));
  for (const [cx, cy] of [[0.45, -1.15], [0.75, -1.1], [1.05, -1.15], [0.9, -0.82]]) out.push(...keg("wPlateHi", cx, cy, 0.08, 0.13, 0.4), cyl("wIron", 0.07, 0.09, cx, cy, 0.48, 8));
  // the ripening rack on the west, its wheels seen from above
  out.push(...block("wTimber", 0.62, 1.2, 0.08, -1.05, 0.35, 0.3, "wTimberHi"), ...[-0.15, 0.85].flatMap((dy) => beam([-1.05, dy, 0.08], [-1.05, dy, 0.32], 0.06)));
  for (let i = 0; i < count(fill, 8); i++) out.push(cyl("wOchre", 0.14, 0.11, -1.2 + (i % 2) * 0.3, -0.08 + Math.floor(i / 2) * 0.3, 0.39, 10), cyl("wEnd", 0.09, 0.012, -1.2 + (i % 2) * 0.3, -0.08 + Math.floor(i / 2) * 0.3, 0.5, 10));
  out.push(...bay(0.2, 1.2, 1.3));
  for (let i = 0; i < count(fill, 4); i++) out.push(cyl("wOchre", 0.15, 0.13, -0.27 + i * 0.32, 1.2, 0.13, 10));
  return out;
}

/** The orchard: a great screw press turned by its bar, fruit trees behind, apples in and cider casks out. */
export function orchardPress(rng: Rng, fill: number): Primitive[] {
  const [x, y] = PRESS;
  const out: Primitive[] = [...court(3, 302), ...stain("wRust", 0.5, x, y + 0.5, 0.09, 4)];
  for (const [tx, ty, k] of [[-0.95, -0.95, 0.44], [0.0, -1.05, 0.38], [0.95, -0.95, 0.42]]) {
    out.push(rod([tx, ty, 0.08], [tx, ty, 0.7], 0.08, 0.06, "wTimberB", 7), { shape: "blob", detail: 1, role: "wSage", jitter: 0.16, seed: Math.round(tx * 9) + 20, pos: [tx, ty, 0.95], rot: [0, 0, 1], scale: [k, k * 0.85, k * 0.75] });
    for (let i = 0; i < 6; i++) out.push(rock("wRed", tx + Math.cos(i * 1.1) * k * 0.7, ty + Math.sin(i * 1.1) * k * 0.55, 1.0 + k * 0.5, 0.06, 0.06, 0.06, rng, 0.1, 0));
  }
  out.push(...vat("wTimber", "wRust", x, y, 0.1, 0.55, 0.42), ...[-0.68, 0.68].flatMap((dx) => beam([x + dx, y, 0.08], [x + dx, y, 1.2], 0.085)), ...beam([x - 0.76, y, 1.2], [x + 0.76, y, 1.2], 0.09));
  out.push(cyl("wIronHi", 0.07, 0.85, x, y, 0.52, 8));
  out.push(...tagged(TURN, [rod([x - 0.6, y, 1.4], [x + 0.6, y, 1.4], 0.055, 0.055, "wTimberHi", 6), rod([x, y - 0.6, 1.4], [x, y + 0.6, 1.4], 0.055, 0.055, "wTimberHi", 6), cyl("wRed", 0.13, 0.12, x, y, 1.36, 8)]));
  // the apples waiting, in baskets
  for (const [bx, by] of [[-1.05, 0.05], [-1.05, 0.55]]) {
    out.push(cyl("wRope", 0.2, 0.18, bx, by, 0.08, 10, 0.24));
    for (let i = 0; i < 7; i++) out.push(rock(i % 3 ? "wRed" : "wOchre", bx + Math.cos(i) * 0.12, by + Math.sin(i * 1.7) * 0.12, 0.29, 0.07, 0.07, 0.07, rng, 0.1, 0));
  }
  out.push(...bay(0.3, 1.2, 1.5));
  for (let i = 0; i < count(fill, 5); i++) out.push(...keg("wTimber", -0.3 + i * 0.3, 1.15, 0.12, 0.13, 0.3));
  return out;
}

/** The map maker: a giant globe turning in its brass ring, a great unrolled map, rolled maps out. */
export function mapHouse(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = GLOBE;
  const out: Primitive[] = [...court(3, 303), ...house(-0.6, -0.92, 1.5, 0.8, 303, "wIns", ["wRed", "wRustB", "wRust"])];
  out.push(cyl("wTimberB", 0.3, 0.14, x, y, 0.08, 10), rod([x, y, 0.2], [x, y, 0.45], 0.08, 0.06, "wBrass", 8), ...ring("wBrassHi", x, y, z, 0.6, 0.04, 20));
  const globe: Primitive[] = [{ shape: "blob", detail: 2, role: "wBlue", jitter: 0, seed: 1, pos: [x, y, z], rot: [0, 0, 0], scale: [0.5, 0.5, 0.5] }];
  for (const [a, h, k] of [[0.2, 0.25, 0.22], [2.2, 0.05, 0.25], [4.1, 0.3, 0.18], [1.2, 0.46, 0.2], [5.3, 0.0, 0.16]]) {
    const r = Math.sqrt(Math.max(0, 0.25 - h * h)) * 0.95;
    globe.push({ shape: "blob", detail: 1, role: "wSage", jitter: 0.3, seed: Math.round(a * 10), pos: [x + Math.cos(a) * r, y + Math.sin(a) * r, z + h * 0.95], rot: [0, 0, a], scale: [k, k * 0.8, k * 0.35] });
  }
  out.push(...tagged(TURN, globe));
  // the great map on its table, weighted by two stones, with a route drawn on it
  out.push(...block("wTimber", 1.25, 0.85, 0.22, -0.55, 0.5, 0.08, "wTimberHi"), box("wEnd", 1.12, 0.72, 0.015, -0.55, 0.5, 0.3), box("wSage", 0.34, 0.26, 0.008, -0.8, 0.38, 0.315, 0.4), box("wSage", 0.28, 0.2, 0.008, -0.25, 0.62, 0.315, -0.5));
  out.push(rod([-0.95, 0.7, 0.33], [-0.6, 0.45, 0.33], 0.014, 0.014, "wRed", 4), rod([-0.6, 0.45, 0.33], [-0.2, 0.3, 0.33], 0.014, 0.014, "wRed", 4), ...dial(-0.12, 0.25, 0.3, 0.1), rock("wStoneB", -1.05, 0.2, 0.34, 0.08, 0.08, 0.06, _rng, 0.2, 0));
  for (const [sx, sy] of [[1.15, -0.95], [0.75, -1.15]]) out.push(...chest(sx, sy, 0.08, 0.32), rod([sx - 0.12, sy, 0.34], [sx + 0.1, sy + 0.08, 0.75], 0.05, 0.05, "wIns", 7));
  out.push(...bay(0.25, 1.2, 1.3));
  for (let i = 0; i < count(fill, 8); i++) out.push(rod([-0.25 + (i % 4) * 0.3, 1.05, 0.18 + Math.floor(i / 4) * 0.12], [-0.25 + (i % 4) * 0.3, 1.33, 0.18 + Math.floor(i / 4) * 0.12], 0.065, 0.065, "wIns", 8), cyl("wRed", 0.07, 0.03, -0.25 + (i % 4) * 0.3, 1.19, 0.23 + Math.floor(i / 4) * 0.12, 8));
  return out;
}

/** The compass maker: a giant compass laid in the yard, its needle swinging; lodestone in, brass compasses out. */
export function compassHouse(rng: Rng, fill: number): Primitive[] {
  const [x, y] = COMPASS;
  const out: Primitive[] = [...court(3, 304), ...house(-0.7, -0.95, 1.3, 0.75, 304, "wStone", ["wSlate", "wSlateB", "wSlateHi"]), ...dial(x, y, 0.1, 0.78)];
  out.push(...[[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => box(dy < 0 ? "wRed" : "wIron", 0.11, 0.11, 0.02, x + dx * 0.55, y + dy * 0.55, 0.19, Math.PI / 4)));
  const tip = (dy: number, role: string): Primitive => rod([x, y, 0.27], [x, y + dy, 0.27], 0.11, 0.008, role, 4);
  out.push(...tagged(ROCK, [tip(-0.64, "wRed"), tip(0.64, "wIron"), cyl("wBrassHi", 0.11, 0.1, x, y, 0.27, 10)]));
  // the lodestone and the little anvil with a brass case
  out.push(...heap(["wSoot", "wIron", "wRustB"], 9, 0.95, -0.95, 0.34, 0.16, rng), ...pipe([[0.55, -1.2, 0.5], [0.55, -0.85, 0.5]], 0.05, "wBrass", "wBrassHi"));
  out.push(cyl("wTimberB", 0.16, 0.22, -1.15, 0.1, 0.08, 8), ...block("wPlate", 0.34, 0.2, 0.12, -1.15, 0.1, 0.3, "wPlateHi"), cyl("wBrass", 0.08, 0.07, -1.15, 0.1, 0.42, 10), ...wheel(-1.15, 0.55, 0.4, 0.26, "wTimber", "wTimberHi"), ...rivets([-1.3, 0.55, 0.1], [-1.0, 0.55, 0.1], 3));
  out.push(...bay(0.25, 1.22, 1.4), ...bag("wHide", -1.1, 1.0, 0.08, 0.13, 5));
  for (let i = 0; i < count(fill, 5); i++) out.push(...dial(-0.27 + i * 0.3, 1.22, 0.13, 0.11));
  return out;
}
