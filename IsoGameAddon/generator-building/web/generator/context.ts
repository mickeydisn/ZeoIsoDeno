/**
 * Shared generation context: tileset, grid, solver, frontier, and the
 * placement routine every phase uses (weighted pick + solver + trace).
 */
import type { BuildingConfig } from "../types.ts";
import type { LayerGraph } from "../config/layerGraph.ts";
import type { BitSet } from "./bitset.ts";
import type { Frontier } from "./frontier.ts";
import type { Cell, CellType, Grid } from "./grid.ts";
import type { Solver } from "./solver.ts";
import { confLayer, type TileConf, type Tileset } from "./tileset.ts";
import type { TraceEvent } from "./trace.ts";

/** Layer -> weight multiplier, or null for none. */
export type Multipliers = Record<string, number> | null;

/** Where the current step happens, for the trace. */
export interface StepRef {
  phase: number;
  step: number;
}

export class GenContext {
  readonly trace: TraceEvent[] = [];

  constructor(
    readonly cfg: BuildingConfig,
    readonly tileset: Tileset,
    readonly grid: Grid,
    readonly solver: Solver,
    readonly frontier: Frontier,
    readonly graph: LayerGraph,
    private readonly random: () => number,
  ) {}

  /** Weighted random pick: tile weight (min 0.01) x layer multiplier. */
  pickWeighted(list: TileConf[], mult: Multipliers): TileConf | null {
    if (!list.length) return null;
    const weight = (c: TileConf) => (c.weight || 0.01) * (mult ? mult[confLayer(c)] ?? 1 : 1);
    const total = list.reduce((a, c) => a + weight(c), 0);
    const r = this.random() * total;
    let acc = 0;
    for (const c of list) {
      acc += weight(c);
      if (acc >= r) return c;
    }
    return null;
  }

  /**
   * Tries weighted picks from `confs` until one placement succeeds.
   * On success the cell gets its conf and type, and joins the trace.
   */
  place(cell: Cell, confs: TileConf[], mult: Multipliers, type: CellType, at: StepRef): boolean {
    let remaining = [...confs];
    while (remaining.length) {
      const pick = this.pickWeighted(remaining, mult);
      if (!pick) return false;
      const changed = this.solver.place(cell, pick.faceId);
      if (changed) {
        cell.conf = pick;
        cell.type = type;
        this.afterPlacement(cell, changed);
        this.trace.push({
          kind: "place",
          ...at,
          rule: type,
          x: cell.x,
          y: cell.y,
          face: this.tileset.faces[pick.faceId],
          layer: confLayer(pick),
          isFrise: !!pick.t?.isFrise,
        });
        return true;
      }
      remaining = remaining.filter((c) => c !== pick);
    }
    return false;
  }

  /** Places one of the faces the neighbors allow. */
  placeCompatible(cell: Cell, mult: Multipliers, type: CellType, at: StepRef): boolean {
    return this.placeFaces(cell, this.solver.compatible(cell), mult, type, at);
  }

  /** Places one conf of `faces`. */
  placeFaces(cell: Cell, faces: BitSet, mult: Multipliers, type: CellType, at: StepRef): boolean {
    return this.place(cell, this.tileset.confsOf(faces), mult, type, at);
  }

  recordError(cell: Cell, type: CellType, at: StepRef): void {
    this.trace.push({ kind: "error", ...at, rule: type, x: cell.x, y: cell.y });
  }

  private afterPlacement(cell: Cell, changed: Cell[]): void {
    const neighbors = this.grid.neighbors(cell);
    this.frontier.remove(cell);
    this.frontier.markDirty([...changed, ...neighbors]);
    neighbors.forEach((n) => this.frontier.add(n));
  }
}
