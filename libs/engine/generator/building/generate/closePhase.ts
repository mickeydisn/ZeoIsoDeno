/**
 * Close phase: closes the open cells, up to maxSteps.
 *
 * Growth is bounded: cells may be created at most `margin` rings beyond
 * the grid the phase started with (default 2); on the last ring a face needs
 * a null edge toward every missing neighbor. The grid stays finite, so the
 * phase always ends (no endless forced chains). Each step:
 * a forced cell (single possible face) first, otherwise the strategy's
 * cell and faces; if none of those faces can be placed, the cell's other
 * compatible faces are tried. A cell that cannot be closed is repaired (see
 * repair.ts: the tiles around it are removed and refilled; refills do not use
 * up maxSteps) while the phase has repairs left; otherwise it is marked stuck
 * and skipped, and stays unresolved.
 */
import type { ClosePhase, Face } from "../types.ts";
import { DEFAULT_CLOSE_MARGIN, DEFAULT_CLOSE_REPAIRS, DEFAULT_NULL_BOOST } from "../config/normalize.ts";
import { MAX_REPAIR_ATTEMPTS, repairAround, repairRadius, TRIES_PER_RADIUS } from "./repair.ts";
import { cellKey } from "./faces.ts";
import { BitSet } from "./bitset.ts";
import type { Cell } from "./grid.ts";
import type { GenContext } from "./context.ts";
import { UNREACHABLE } from "./tileset.ts";
import type { PhaseStats } from "./phaseStats.ts";

export interface CloseChoice {
  cell: Cell;
  faces: BitSet;
}

/** Cells the phase may still pick. */
export type Pickable = (cell: Cell) => boolean;

export interface CloseStrategy {
  /** Called once when the phase starts. */
  prepare(ctx: GenContext): void;
  /** Next cell and its candidate faces, or null when nothing is left. */
  choose(ctx: GenContext, pickable: Pickable): CloseChoice | null;
}

export function runClosePhase(ctx: GenContext, phase: ClosePhase, index: number): PhaseStats {
  const strategy = closeStrategy(phase);
  const stuck = new Set<Cell>();
  const pickable: Pickable = (c) => !stuck.has(c);
  const stats: PhaseStats = { index, kind: "close", placed: 0, steps: 0, errors: 0, repairs: 0, limit: phase.maxSteps };
  const repairBudget = phase.repairs ?? DEFAULT_CLOSE_REPAIRS;
  /** Repair attempts per cell (see repairRadius). */
  const attempts = new Map<string, number>();
  const maxAttempts = phase.repairRadius ? phase.repairRadius * TRIES_PER_RADIUS : MAX_REPAIR_ATTEMPTS;
  let limit = phase.maxSteps;

  ctx.solver.ringLimit = phase.margin ?? DEFAULT_CLOSE_MARGIN;
  strategy.prepare(ctx);
  for (let step = 0; step < limit; step++) {
    const at = { phase: index, step };
    const forced = ctx.frontier.firstForced(pickable);
    const choice = forced
      ? { cell: forced, faces: ctx.solver.compatible(forced), type: "Close-Forced" as const }
      : strategyChoice(strategy.choose(ctx, pickable));
    if (!choice) break;

    stats.steps++;
    if (
      ctx.placeFaces(choice.cell, choice.faces, null, choice.type, at) ||
      ctx.placeFaces(choice.cell, ctx.solver.compatible(choice.cell).andNot(choice.faces), null, choice.type, at)
    ) {
      stats.placed++;
    } else {
      // Repair: tries radius 1, 1, 2, 2, 3, 3 until one refills the hole;
      // a failed try is undone. Refills do not use up maxSteps.
      const key = cellKey(choice.cell.x, choice.cell.y);
      let repaired = false;
      while (!repaired && stats.repairs! < repairBudget) {
        const attempt = (attempts.get(key) ?? 0) + 1;
        if (attempt > maxAttempts) break;
        attempts.set(key, attempt);
        const result = repairAround(ctx, choice.cell, repairRadius(attempt), choice.type, at);
        if (!result) continue;
        stats.repairs!++;
        stats.placed += result.placed;
        repaired = true;
      }
      if (!repaired) {
        stats.errors++;
        stuck.add(choice.cell);
        ctx.recordError(choice.cell, choice.type, at);
      }
    }
  }
  ctx.solver.ringLimit = null;

  stats.stoppedAtMax = phase.maxSteps > 0 && stats.steps >= limit &&
    ctx.frontier.oldest(pickable) !== undefined;
  return stats;
}

function strategyChoice(c: CloseChoice | null) {
  return c && { ...c, type: "Close-Select" as const };
}

export function closeStrategy(phase: ClosePhase): CloseStrategy {
  return phase.select === "edgeDistance" ? new EdgeDistance(phase) : new NearestToNull();
}

// ---------- strategies ----------

const NEAREST = "nearestToNull";

/**
 * Cell nearest to a null edge. Its faces at that distance, keeping those
 * that open the fewest new edges, so a closing tile ends there instead of
 * spreading (e.g. X1 is preferred over X3 next to a single placed cell).
 */
class NearestToNull implements CloseStrategy {
  prepare(ctx: GenContext): void {
    ctx.frontier.useRanking(NEAREST, (c) => [cellNullDistance(ctx, c)]);
  }

  choose(ctx: GenContext, pickable: Pickable): CloseChoice | null {
    const cell = ctx.frontier.best(NEAREST, pickable);
    if (!cell) return null;
    const allowed = ctx.solver.compatible(cell);
    let best = Infinity;
    for (const id of allowed) best = Math.min(best, ctx.tileset.nullDistance[id]);
    const placed = placedSides(ctx, cell);
    const faces = new BitSet(ctx.tileset.faces.length);
    let fewest = Infinity;
    for (const id of allowed) {
      if (ctx.tileset.nullDistance[id] !== best) continue;
      const open = openEdges(ctx.tileset.faces[id], placed);
      if (open < fewest) {
        fewest = open;
        faces.words.fill(0);
      }
      if (open === fewest) faces.add(id);
    }
    return { cell, faces };
  }
}

/**
 * Oldest cell; the face with the best edge score. Every edge is worth 1 x a
 * multiplier from its distance to a null edge: nullBoost / 2^distance
 * (a null edge itself scores nullBoost). Faces made of null edges and edges
 * that close quickly win, so the loop closes instead of growing.
 */
class EdgeDistance implements CloseStrategy {
  private readonly boost: number;

  constructor(phase: ClosePhase) {
    this.boost = phase.nullBoost ?? DEFAULT_NULL_BOOST;
  }

  prepare(): void {}

  choose(ctx: GenContext, pickable: Pickable): CloseChoice | null {
    const cell = ctx.frontier.oldest(pickable);
    if (!cell) return null;
    const faces = new BitSet(ctx.tileset.faces.length);
    let best = -1, bestScore = -Infinity;
    for (const id of ctx.solver.compatible(cell)) {
      const score = ctx.tileset.faces[id].reduce((a, e) => a + this.edgeValue(ctx, e), 0);
      if (score > bestScore) {
        best = id;
        bestScore = score;
      }
    }
    if (best >= 0) faces.add(best);
    return { cell, faces };
  }

  private edgeValue(ctx: GenContext, edge: string | null): number {
    if (edge === null) return this.boost;
    const d = ctx.tileset.edgeNullDistance.get(edge) ?? UNREACHABLE;
    return d >= UNREACHABLE ? 0 : this.boost / 2 ** d;
  }
}

function cellNullDistance(ctx: GenContext, cell: Cell): number {
  let d = Infinity;
  for (const id of cell.possible) d = Math.min(d, ctx.tileset.nullDistance[id]);
  return d;
}

/** Sides whose neighbor is already placed. */
function placedSides(ctx: GenContext, cell: Cell): boolean[] {
  return [0, 1, 2, 3].map((s) => ctx.grid.neighbor(cell, s)?.configured ?? false);
}

/** Non-null edges pointing at a cell that is not placed yet. */
function openEdges(face: Face, placed: boolean[]): number {
  let n = 0;
  for (let s = 0; s < 4; s++) if (face[s] !== null && !placed[s]) n++;
  return n;
}
