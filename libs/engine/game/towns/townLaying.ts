/**
 * Laying a town by hand: a building slides against the paved path beside it, and its front turns to it. Pure.
 */
import type { Point } from "../types.ts";

/** The side of the block at turn 0 to 3: south, west, north, east (where its front looks). */
const SIDES = [[0, 1], [-1, 0], [0, -1], [1, 0]];

/** How many tiles just outside `cells` on the side (dx, dy) are paths. */
function paths(cells: Point[], [dx, dy]: number[], isPath: (x: number, y: number) => boolean): number {
  const own = new Set(cells.map((c) => `${c.x},${c.y}`));
  return cells.filter((c) => !own.has(`${c.x + dx},${c.y + dy}`) && isPath(c.x + dx, c.y + dy)).length;
}

/**
 * The turn that puts the front on the street, or null when no side has one. A corner block (`corner`) has two
 * fronts: the side of its turn and the one before it (south and east at turn 0).
 */
export function facing(cells: Point[], isPath: (x: number, y: number) => boolean, corner = false): number | null {
  const score = SIDES.map((_, r) => paths(cells, SIDES[r], isPath) + (corner ? paths(cells, SIDES[(r + 3) % 4], isPath) : 0));
  const best = Math.max(...score);
  return best ? score.indexOf(best) : null;
}

/**
 * How far to move a building of the town so it stands against the street: [dx, dy] of two tiles at most that
 * brings its cells off the paths and beside one; [0, 0] when it already is, or nothing is near. Pure.
 */
export function snap(cells: Point[], isPath: (x: number, y: number) => boolean): [number, number] {
  const fits = (dx: number, dy: number) => {
    const moved = cells.map((c) => ({ x: c.x + dx, y: c.y + dy }));
    return moved.every((c) => !isPath(c.x, c.y)) && facing(moved, isPath) !== null;
  };
  if (fits(0, 0)) return [0, 0];
  for (const d of [1, 2]) for (const [x, y] of SIDES) if (fits(x * d, y * d)) return [x * d, y * d];
  return [0, 0];
}
