/**
 * Layout generator, the old building factory, now BuildingActions.
 * See ../../Generator.md.
 *
 *   INIT   place the start tile
 *   PHASES run cfg.phases in order (grow / close)
 *   CLEAN  placed faces holding a null edge become X X X X
 *
 * Pure logic: no DOM access.
 */
import type { BuildingConfig, Face, Point } from "../types.ts";
import { LayerGraph } from "../config/layerGraph.ts";
import { ALL_X, type Conf, expandRotations } from "./faces.ts";
import { createRng } from "../../../core/rng.ts";
import { Tileset } from "./tileset.ts";
import { type CellType, Grid, singleton } from "./grid.ts";
import { Solver } from "./solver.ts";
import { Frontier } from "./frontier.ts";
import { GenContext } from "./context.ts";
import { runGrowPhase } from "./growPhase.ts";
import { runClosePhase } from "./closePhase.ts";
import type { PhaseStats } from "./phaseStats.ts";
import { INIT_PHASE, type TraceEvent } from "./trace.ts";

export type { CellType, PhaseStats, TraceEvent };

/** A cell of the result. */
export interface GeneratedCell {
  x: number;
  y: number;
  type: CellType;
  configured: boolean;
  /** Placed face (after cleaning), or null when unresolved. */
  face: Face | null;
  /** Number of faces still possible. */
  options: number;
  conf: Conf | null;
  blocked?: boolean;
  cleaned?: boolean;
}

export interface StartTileChoice {
  index: number;
  rotation: number | "any";
}

export interface GenerateOptions {
  seed: number;
  isBlocked: (x: number, y: number) => boolean;
  start: Point;
  /** Overrides the config's start tiles. */
  startTile: StartTileChoice | null;
}

export interface GenerationTotals {
  grown: number;
  growSteps: number;
  closed: number;
  closeSteps: number;
  closeMax: number;
  unresolved: number;
  errors: number;
  cells: number;
}

export interface GenerationSuccess {
  ok: true;
  cells: Map<string, GeneratedCell>;
  phases: PhaseStats[];
  totals: GenerationTotals;
  trace: TraceEvent[];
}

export type GenerationResult = GenerationSuccess | { ok: false; error: string };

export function generateLayout(cfg: BuildingConfig, opts: GenerateOptions): GenerationResult {
  const starts = startConfs(cfg, opts);
  const tileset = new Tileset(cfg, [ALL_X, ...starts.map((c) => c.face)]);
  const allXId = tileset.idOf(ALL_X)!;
  const grid = new Grid(tileset, opts.isBlocked, opts.start, allXId);
  const ctx = new GenContext(
    cfg,
    tileset,
    grid,
    new Solver(tileset, grid),
    new Frontier(),
    new LayerGraph(cfg),
    createRng(opts.seed),
  );

  // INIT
  const main = grid.create(opts.start.x, opts.start.y);
  const startList = starts.map((c) => tileset.withFaceId(c));
  if (!ctx.place(main, startList, null, "Start", { phase: INIT_PHASE, step: 0 })) {
    return { ok: false, error: "CAN NOT PROCESS INIT" };
  }

  // PHASES
  const phases = cfg.phases.map((p, i) =>
    p.kind === "grow" ? runGrowPhase(ctx, p, i) : runClosePhase(ctx, p, i)
  );
  const unresolved = ctx.frontier.size;

  // CLEAN
  const cleaned: Point[] = [];
  for (const c of grid.cells.values()) {
    if (c.configured && tileset.faces[c.possible.first()].includes(null)) {
      c.possible = singleton(tileset, allXId);
      c.cleaned = true;
      cleaned.push({ x: c.x, y: c.y });
    }
  }
  if (cleaned.length) ctx.trace.push({ kind: "clean", cells: cleaned });

  const cells = new Map<string, GeneratedCell>();
  for (const [key, c] of grid.cells) {
    cells.set(key, {
      x: c.x,
      y: c.y,
      type: c.type,
      configured: c.configured,
      face: c.configured ? tileset.faces[c.possible.first()] : null,
      options: c.possible.count(),
      conf: c.conf,
      ...(c.blocked ? { blocked: true } : {}),
      ...(c.cleaned ? { cleaned: true } : {}),
    });
  }

  return {
    ok: true,
    cells,
    phases,
    totals: totalsOf(phases, unresolved, grid.cells.size),
    trace: ctx.trace,
  };
}

/** Start confs: the tile picked in the UI, else startTileOptions, else X X X X. */
function startConfs(cfg: BuildingConfig, opts: GenerateOptions): Conf[] {
  const choice = opts.startTile;
  const tile = choice ? cfg.listFaceKey[choice.index] : undefined;
  if (choice && tile) {
    const rotations = expandRotations([tile]);
    return choice.rotation === "any" ? rotations : [rotations[choice.rotation]];
  }
  if (cfg.startTileOptions?.length) return expandRotations(cfg.startTileOptions);
  return [{ face: ALL_X, weight: 0, t: null, ti: -1, r: 0 }];
}

function totalsOf(phases: PhaseStats[], unresolved: number, cells: number): GenerationTotals {
  const sum = (kind: PhaseStats["kind"], f: (p: PhaseStats) => number) =>
    phases.filter((p) => p.kind === kind).reduce((a, p) => a + f(p), 0);
  return {
    grown: sum("grow", (p) => p.placed),
    growSteps: sum("grow", (p) => p.steps),
    closed: sum("close", (p) => p.placed),
    closeSteps: sum("close", (p) => p.steps),
    closeMax: sum("close", (p) => p.limit),
    unresolved,
    errors: phases.reduce((a, p) => a + p.errors, 0),
    cells,
  };
}
