/**
 * A tile's edges -> its shape (TileShape): which sides get a wall, a door, an
 * opening, and where the outline has an inner corner. One rule for every tile
 * of every building: the 3D follows the generator's own edge labels.
 */
import type { Face } from "../../generator/building/types.ts";
import { baseEdgeType } from "../../generator/building/config/labels.ts";
import type { Side, SideKind, TileShape, Vec3 } from "./types.ts";

/** The type part of an edge label: "H_outD" -> "outD", "X" -> "". */
export function edgeType(label: string | null): string {
  if (!label) return "";
  const cut = label.lastIndexOf("_");
  return cut < 0 ? "" : label.slice(cut + 1);
}

/**
 * What a side is, from its edge label. Recipe variants read as their base type
 * (`H_outD-dock` a door, `H_l-corner` along); so do labels in capitals (`F_OUT`).
 */
export function sideKind(label: string | null): SideKind {
  if (label === null || label === "" || label === "X") return "none";
  const t = baseEdgeType(edgeType(label)).toLowerCase();
  if (t === "out") return "out";
  if (t === "outd") return "door";
  if (t === "l" || t === "r") return "along";
  return "open";
}

/** True for a side that is the outside of the building (a wall, a fence, a door). */
export const isOuter = (k: SideKind): boolean => k === "out" || k === "door";

/** The shape of a tile with face `face` in layer `layer`. */
export function tileShape(face: Face, layer = ""): TileShape {
  const sides = [0, 1, 2, 3].map((s) => sideKind(face[s] ?? null)) as TileShape["sides"];
  const notches: number[] = [];
  if (!sides.some(isOuter)) {
    // An inner corner: the two sides around it both run along a wall.
    for (let c = 0; c < 4; c++) if (sides[c] === "along" && sides[(c + 1) % 4] === "along") notches.push(c);
  }
  return { layer, sides, notches };
}

/** The outward normal of side `s` (N (0, -1), E (1, 0), S (0, 1), W (-1, 0)). */
export const SIDE_NORMAL: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** A point turned `q` quarter turns about the tile's centre, the way the generator turns a tile (N -> E). */
export function turnPoint(p: Vec3, q: number): Vec3 {
  let [x, y] = [p[0], p[1]];
  for (let i = 0; i < ((q % 4) + 4) % 4; i++) [x, y] = [-y, x];
  return [x + 0, y + 0, p[2]];
}

/** The sides turned: side s of the result is side s - q of `sides`. */
export function turnSides<T>(sides: readonly T[], q: number): T[] {
  const n = ((q % 4) + 4) % 4;
  return [0, 1, 2, 3].map((s) => sides[(s - n + 4) % 4]);
}

export const SIDES: readonly Side[] = [0, 1, 2, 3];
