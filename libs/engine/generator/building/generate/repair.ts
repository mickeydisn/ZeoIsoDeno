/**
 * Local repair (backtracking) for close phases.
 *
 * When a cell cannot be closed, the grow phases usually left a pocket that
 * no fill can close: every cell agrees with its direct neighbors, but there
 * is no complete solution. A repair
 * 1. removes the tiles in a square around the stuck cell (grow tiles
 *    included; never the start tile or blocked cells),
 * 2. recomputes the options of the hole from what is left,
 * 3. refills the hole at once: the cell with the fewest options first, a
 *    face among all compatible ones, picked at random by weight.
 * If the hole cannot be filled, everything is put back as it was: a failed
 * repair changes nothing (no building eaten away repair after repair).
 */
import type { Point } from "../types.ts";
import { DIRECTIONS, opposite } from "./faces.ts";
import type { Cell, CellType } from "./grid.ts";
import type { GenContext, StepRef } from "./context.ts";

/** Largest square radius a repair uses. */
export const MAX_REPAIR_RADIUS = 3;
/** Tries per radius: the refill is random, a second try may succeed. */
export const TRIES_PER_RADIUS = 2;
/** Repair attempts a stuck cell gets: radius 1, 1, 2, 2, 3, 3. */
export const MAX_REPAIR_ATTEMPTS = MAX_REPAIR_RADIUS * TRIES_PER_RADIUS;

/** Square radius of the n-th attempt (1-based) at a cell. */
export const repairRadius = (attempt: number) => Math.ceil(attempt / TRIES_PER_RADIUS);

const removable = (c: Cell) => !c.blocked && c.type !== "Start";

export interface RepairResult {
  /** Tiles removed, then refilled. */
  removed: Point[];
  /** Tiles placed by the refill (may differ: the hole can shrink or grow). */
  placed: number;
}

/**
 * Removes the tiles around `center` and refills the hole. Returns null, with
 * the state untouched, when there was nothing to remove or the hole could
 * not be filled.
 */
export function repairAround(
  ctx: GenContext,
  center: Cell,
  radius: number,
  rule: CellType,
  at: StepRef,
): RepairResult | null {
  const { grid, solver, frontier, tileset } = ctx;
  const inSquare = (c: Cell, r: number) => Math.abs(c.x - center.x) <= r && Math.abs(c.y - center.y) <= r;

  // Tiles in the square; open cells one ring further too (their options were
  // narrowed by the tiles that go, and they come back if still needed).
  const region = [...grid.cells.values()].filter((c) =>
    removable(c) && (inSquare(c, radius) || (!c.configured && inSquare(c, radius + 1)))
  );
  const removed: Point[] = region.filter((c) => c.configured).map((c) => ({ x: c.x, y: c.y }));
  if (!removed.length) return null;

  const saved = { grid: grid.snapshot(), frontier: frontier.snapshot(), trace: ctx.trace.length };
  const undo = () => {
    grid.restore(saved.grid);
    frontier.restore(saved.frontier);
    ctx.trace.length = saved.trace;
    return null;
  };

  for (const c of region) {
    frontier.remove(c);
    grid.remove(c, true);
  }
  ctx.trace.push({ kind: "unplace", ...at, rule, x: center.x, y: center.y, cells: removed });

  // Cells the remaining tiles still need: a non-null edge points at them.
  const reopened: Cell[] = [];
  for (const c of region) {
    if (grid.get(c.x, c.y)) continue;
    for (let side = 0; side < 4; side++) {
      const n = grid.neighbor(c, side);
      if (!n?.configured) continue;
      if (tileset.faces[n.possible.first()][opposite(side)] === null) continue;
      reopened.push(grid.create(c.x, c.y, (n.ring ?? 0) + 1));
      break;
    }
  }

  // Open cells around the hole may get options back.
  const border = new Set<Cell>(reopened);
  for (const c of region) {
    for (const [dx, dy] of DIRECTIONS) {
      const n = grid.get(c.x + dx, c.y + dy);
      if (n && !n.configured) border.add(n);
    }
  }
  const changed = solver.refresh(border);
  for (const c of new Set([...reopened, ...changed])) {
    if (!c.configured && grid.get(c.x, c.y) === c && grid.neighbors(c).some((n) => n.configured)) frontier.add(c);
  }
  frontier.markDirty([...border, ...changed]);

  // Refill: every open cell of the hole, fewest options first.
  const hole = (c: Cell) => !c.configured && inSquare(c, radius + 1);
  let placed = 0;
  for (let guard = (2 * radius + 3) ** 2 * 2; guard > 0; guard--) {
    let next: Cell | undefined;
    for (const c of grid.cells.values()) {
      if (hole(c) && (!next || c.possible.count() < next.possible.count())) next = c;
    }
    if (!next) return { removed, placed };
    if (!ctx.placeFaces(next, solver.compatible(next), null, "Close-Repair", at)) return undo();
    placed++;
  }
  return undo();
}
