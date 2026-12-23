/**
 * Laying a town by hand: the front of an apartment block turns to the paved path beside it, and a held click
 * dragged along the street sets the next building against the last one. Pure.
 */
import type { Point } from "@iso-engine/game/types.ts";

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

/**
 * The places (north-west corners) of the buildings of size w x h that a drag from the last one at `last` to
 * the one under the mouse at `at` adds, side by side along the longer way.
 */
export function rowPlaces(last: Point, at: Point, w: number, h: number): Point[] {
  const dx = at.x - last.x, dy = at.y - last.y, alongX = Math.abs(dx) / w >= Math.abs(dy) / h;
  const n = Math.floor(Math.abs(alongX ? dx / w : dy / h));
  return Array.from({ length: n }, (_, i) => alongX ? { x: last.x + Math.sign(dx) * w * (i + 1), y: last.y } : { x: last.x, y: last.y + Math.sign(dy) * h * (i + 1) });
}
