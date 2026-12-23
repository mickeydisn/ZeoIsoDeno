/**
 * The belts and their arms: a frame of dark timber or worn iron on feet, rollers, a leather or rubber band,
 * end pulleys, what rides on it, and the arm with its claw. Frame of the train kits: x across, y along the
 * line, z up, in tiles. The top of the band is at BED, 0.45 of a person; an object is about 0.3 of a person.
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { rod } from "./camp.ts";
import { box, cyl } from "./hameauOutils.ts";

export type BeltKind = "strap" | "belt";
export type PieceShape = "heap" | "ingots" | "planks" | "crate";

export const BED = 0.27;
/** The length of one section of frame: four to a tile, so that a curve is turned properly. */
export const SECTION = 0.25;
const LOOK = {
  strap: { beam: "wTar", cap: "wTimber", leg: "wTimberB", band: "wLeather", edge: "wRustB" },
  belt: { beam: "wIron", cap: "wIronHi", leg: "wPlateB", band: "wSoot", edge: "wPit" },
};

/** One quarter of a tile of line: two side beams with rivets, the band over a roller. */
export function section(kind: BeltKind): Primitive[] {
  const l = LOOK[kind], out: Primitive[] = [box(l.band, 0.36, SECTION + 0.015, 0.02, 0, 0, BED - 0.02), rod([-0.21, 0, BED - 0.055], [0.21, 0, BED - 0.055], 0.032, 0.032, "wIronHi", 8)];
  for (const s of [-1, 1]) {
    out.push(box(l.beam, 0.05, SECTION + 0.02, 0.085, s * 0.215, 0, BED - 0.075), box(l.cap, 0.062, SECTION + 0.02, 0.018, s * 0.215, 0, BED + 0.008));
    out.push(box("wRust", 0.012, 0.05, 0.03, s * 0.243, 0.05, BED - 0.055), box("wBrass", 0.016, 0.018, 0.018, s * 0.245, -0.07, BED - 0.04), cyl("wRustB", 0.026, 0.02, s * 0.255, 0, BED - 0.065, 7));
  }
  return out;
}

/** The pair of legs under a tile: feet, a brace across, a drip of oil. */
export function legs(kind: BeltKind): Primitive[] {
  const l = LOOK[kind], out: Primitive[] = [rod([-0.2, 0, 0.09], [0.2, 0, 0.09], 0.016, 0.016, "wRust", 5), cyl("wOil", 0.08, 0.006, 0.07, 0.09, 0.002, 9)];
  for (const s of [-1, 1]) out.push(box(l.leg, 0.055, 0.065, BED - 0.085, s * 0.215, 0, 0.02), box("wIron", 0.11, 0.12, 0.025, s * 0.22, 0, 0), rod([s * 0.21, -0.11, BED - 0.08], [s * 0.21, 0, 0.08], 0.012, 0.012, "wRust", 4));
  return out;
}

/** The drum at an end of a line, with its cheeks and its axle. */
export function pulley(kind: BeltKind): Primitive[] {
  const l = LOOK[kind], z = BED - 0.06, out: Primitive[] = [rod([-0.19, 0, z], [0.19, 0, z], 0.065, 0.065, l.band, 10), rod([-0.28, 0, z], [0.28, 0, z], 0.018, 0.018, "wIronHi", 6)];
  for (const s of [-1, 1]) out.push(box(l.beam, 0.05, 0.16, 0.12, s * 0.22, 0, z - 0.06), rod([s * 0.245, 0, z], [s * 0.27, 0, z], 0.05, 0.05, "wBrass", 8));
  return out;
}

/** The stitched seam that shows the band moving. */
export const seam = (kind: BeltKind): Primitive[] => [box(LOOK[kind].edge, 0.35, 0.024, 0.008, 0, 0, BED), ...[-0.12, -0.04, 0.04, 0.12].map((x) => box("wIronHi", 0.014, 0.034, 0.01, x, 0, BED))];

/** What rides, in pale matter: the item's colour tints it. Standing on z = 0. */
export function piece(shape: PieceShape): Primitive[] {
  if (shape === "heap") {
    const lump = (x: number, y: number, z: number, r: number, a: number) => [cyl("wSlabHi", r, r * 1.1, x, y, z, 5, r * 0.45), box("wSlab", r * 1.1, r * 1.3, r, x + r * 0.3, y - r * 0.2, z + r * 0.15, a, 0.4)];
    return [...lump(-0.04, -0.035, 0, 0.055, 0.5), ...lump(0.045, -0.02, 0, 0.05, 1.9), ...lump(-0.005, 0.05, 0, 0.052, 2.8), ...lump(0.002, 0, 0.055, 0.048, 1.1)];
  }
  if (shape === "ingots") {
    const bar = (x: number, z: number, a = 0) => [box("wPlate", 0.07, 0.17, 0.03, x, 0, z, a), box("wPlateHi", 0.048, 0.145, 0.022, x, 0, z + 0.03, a)];
    return [...bar(-0.042, 0), ...bar(0.042, 0), ...bar(0, 0.052, 0.18)];
  }
  if (shape === "planks") {
    const board = (x: number, z: number, y = 0) => [box("wSawn", 0.058, 0.2, 0.028, x, y, z), box("wEnd", 0.05, 0.008, 0.022, x, y + 0.101, z + 0.003), box("wEnd", 0.05, 0.008, 0.022, x, y - 0.101, z + 0.003)];
    return [...board(-0.062, 0), ...board(0, 0, 0.012), ...board(0.062, 0), ...board(-0.03, 0.03, -0.01), ...board(0.035, 0.03)];
  }
  return [box("wSawn", 0.15, 0.15, 0.11, 0, 0, 0), box("wEnd", 0.17, 0.17, 0.022, 0, 0, 0.11), box("wTimberB", 0.17, 0.028, 0.115, 0, 0.062, 0), box("wTimberB", 0.17, 0.028, 0.115, 0, -0.062, 0), box("wIron", 0.028, 0.175, 0.012, 0, 0, 0.133)];
}

/** Which shape an item takes on a belt. */
export function shapeOf(item: string): PieceShape {
  if (/ore|coal|stone|sand|clay|gravel|flint|salt|grain|wheat|earth/.test(item)) return "heap";
  if (/^(iron|steel|copper|bronze|tin|gold|aluminium|glass|brick)/.test(item) || /ingot|plate/.test(item)) return "ingots";
  if (/wood|plank|beam|log/.test(item)) return "planks";
  return "crate";
}

/**
 * One mouth of an underground belt, over the forward half of its tile (+y: into the ground): timber cheeks, a
 * plank hood with iron straps over a dark hole, a brass chevron that points the way the pieces go. The way out
 * is the same hood turned round, its chevron the other way.
 */
export function mouth(kind: BeltKind, way: "in" | "out"): Primitive[] {
  const l = LOOK[kind], top = BED + 0.2;
  const out: Primitive[] = [box("wPit", 0.38, 0.04, 0.22, 0, 0.47, BED - 0.01), box("wSlab", 0.66, 0.5, 0.035, 0, 0.26, 0)];
  for (const s of [-1, 1]) {
    out.push(box(l.beam, 0.08, 0.42, top - 0.035, s * 0.26, 0.29, 0.035));
    // the posts of the doorway, shod with iron, and the rivets of the straps
    for (const y of [0.08, 0.47]) out.push(box("wTimber", 0.11, 0.08, top, s * 0.265, y, 0.02), box("wIron", 0.13, 0.1, 0.05, s * 0.265, y, 0.02), box("wBrass", 0.022, 0.022, 0.022, s * 0.325, y, top - 0.04));
  }
  // the hood: planks that step up toward the back, two iron straps over them
  for (let i = 0; i < 5; i++) out.push(box(i % 2 ? "wSawn" : "wTimber", 0.68, 0.086, 0.05, 0, 0.09 + i * 0.088, top + i * 0.014));
  for (const y of [0.14, 0.4]) out.push(box("wIron", 0.7, 0.05, 0.02, 0, y, top + 0.05 + (y - 0.09) * 0.16));
  out.push(box("wTimberB", 0.6, 0.06, 0.06, 0, 0.07, top - 0.04), box("wRustB", 0.3, 0.012, 0.035, 0, 0.038, top - 0.03));
  // the chevron: two brass bars that meet on the side the pieces go to
  const d = way === "in" ? 1 : -1;
  for (const s of [-1, 1]) out.push(rod([s * 0.13, 0.27 - d * 0.07, top + 0.1], [0, 0.27 + d * 0.07, top + 0.1], 0.022, 0.022, "wBrass", 6));
  return out;
}
