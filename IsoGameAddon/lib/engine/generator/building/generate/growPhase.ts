/**
 * Grow phase: one tile per step, weighted toward the phase's target layer.
 *
 * Each step, first rule that applies:
 *   1. forced      - oldest open cell with a single possible face;
 *   2. targetFirst - best-scored cell that can take the target layer,
 *                    placed with a target-layer tile (falls through to 3
 *                    when no target tile fits);
 *   3. select      - best-scored expandable cell.
 * Nothing left to grow ends the phase early.
 */
import type { GrowPhase } from "../types.ts";
import { edgeWeights, type EdgeWeights } from "../config/edgeWeights.ts";
import type { Cell } from "./grid.ts";
import { confLayer } from "./tileset.ts";
import type { GenContext, Multipliers, StepRef } from "./context.ts";
import type { PhaseStats } from "./phaseStats.ts";

const OPEN = "open";

export function runGrowPhase(ctx: GenContext, phase: GrowPhase, index: number): PhaseStats {
  // Layer multipliers weight the tile pick; edge weights rank the open cells.
  const mult = ctx.graph.multipliers(phase.target, phase.bias);
  const weights = edgeWeights(ctx.cfg, phase.target, phase.bias, ctx.graph);
  const { tileset } = ctx;
  ctx.frontier.useRanking(OPEN, (c) =>
    c.possible.intersects(tileset.expandable) ? [-score(ctx, c, weights)] : null
  );

  const stats: PhaseStats = { index, kind: "grow", placed: 0, steps: 0, errors: 0, limit: phase.count };
  for (let step = 0; step < phase.count; step++) {
    stats.steps++;
    const res = growStep(ctx, phase, mult, { phase: index, step });
    if (res === "placed") stats.placed++;
    else if (res === "error") stats.errors++;
    else break;
  }
  return stats;
}

function growStep(
  ctx: GenContext,
  phase: GrowPhase,
  mult: Multipliers,
  at: StepRef,
): "placed" | "error" | "done" {
  const { frontier, tileset, solver } = ctx;

  const forced = frontier.firstForced();
  if (forced) return attempt(ctx, forced, "Open-Forced", at, () => ctx.placeCompatible(forced, mult, "Open-Forced", at));

  // Target first: the best cell that can take a target tile gets one.
  // If none fits, the step falls back to the normal select below.
  if (phase.targetFirst && phase.target) {
    const layerFaces = tileset.facesOfLayer(phase.target);
    const cell = frontier.best(OPEN, (c) => c.possible.intersects(layerFaces));
    if (cell) {
      const faces = solver.compatible(cell).clone().and(layerFaces);
      const confs = tileset.confsOf(faces).filter((c) => confLayer(c) === phase.target);
      if (ctx.place(cell, confs, null, "Open-Target", at)) return "placed";
    }
  }

  const open = frontier.best(OPEN);
  if (!open) return "done";
  return attempt(ctx, open, "Open-Select", at, () => ctx.placeCompatible(open, mult, "Open-Select", at));
}

function attempt(
  ctx: GenContext,
  cell: Cell,
  type: Cell["type"],
  at: StepRef,
  run: () => boolean,
): "placed" | "error" {
  if (run()) return "placed";
  ctx.recordError(cell, type, at);
  return "error";
}

/**
 * Highest edge weight (see config/edgeWeights.ts) touching a placed
 * neighbor, over the cell's possible faces.
 */
function score(ctx: GenContext, cell: Cell, weights: EdgeWeights): number {
  const placed = [0, 1, 2, 3].map((s) => ctx.grid.neighbor(cell, s)?.configured ?? false);
  let best = 0;
  for (const id of cell.possible) {
    const f = ctx.tileset.faces[id];
    for (let side = 0; side < 4; side++) {
      const edge = f[side];
      if (placed[side] && edge !== null) {
        best = Math.max(best, weights[edge] ?? 0);
      }
    }
  }
  return best;
}
