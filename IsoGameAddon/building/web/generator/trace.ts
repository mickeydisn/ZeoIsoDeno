/** Step-by-step record of a generation, for replay and debugging. */
import type { Face, Point } from "../types.ts";
import type { CellType } from "./grid.ts";

/** Phase index of the start tile; phases are 0..n-1. */
export const INIT_PHASE = -1;

export type TraceEvent =
  | {
    kind: "place";
    phase: number;
    step: number;
    rule: CellType;
    x: number;
    y: number;
    face: Face;
    layer: string;
    isFrise: boolean;
  }
  | {
    kind: "error";
    phase: number;
    step: number;
    /** What the step was trying to do. */
    rule: CellType;
    x: number;
    y: number;
  }
  | {
    /** A repair removed these tiles around a stuck cell (x, y). */
    kind: "unplace";
    phase: number;
    step: number;
    /** What the failed step was trying to do. */
    rule: CellType;
    x: number;
    y: number;
    cells: Point[];
  }
  | { kind: "clean"; cells: Point[] };
