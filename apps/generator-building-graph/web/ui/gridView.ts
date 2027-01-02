/**
 * What the canvas draws: a list of cells with their face and layer, fixed
 * bounds, and an optional highlighted cell. Built either from the final
 * result or from the trace, up to a replay step.
 */
import type { Face, Point } from "@iso-engine/generator/building/types.ts";
import type {
  CellType,
  GeneratedCell,
  GenerationSuccess,
  TraceEvent,
} from "@iso-engine/generator/building/generate/generator.ts";
import {
  ALL_X,
  cellKey,
  parseCellKey,
} from "@iso-engine/generator/building/generate/faces.ts";
import { tileLayer } from "@iso-engine/generator/building/config/model.ts";

export interface ViewCell {
  x: number;
  y: number;
  /** Placed face, or null for a still-open cell. */
  face: Face | null;
  /** Layer used for the fill color ("0" = blocked). */
  layer: string;
  type: CellType | "Clean";
  isFrise: boolean;
  blocked: boolean;
  /** Open cells: number of remaining options. */
  options?: number;
}

export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface GridView {
  cells: Map<string, ViewCell>;
  bounds: Bounds;
  highlight?: Point & { error: boolean };
}

/** Bounds of the final grid, blocked cells and the start, plus a margin. */
export function boundsOf(
  cells: Iterable<Point>,
  blocked: ReadonlySet<string>,
  start: Point,
): Bounds {
  const pts: Point[] = [...cells, start];
  blocked.forEach((k) => {
    const [x, y] = parseCellKey(k);
    pts.push({ x, y });
  });
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  }
  return { x0: x0 - 1, y0: y0 - 1, x1: x1 + 1, y1: y1 + 1 };
}

function viewOf(c: GeneratedCell): ViewCell {
  const layer = c.blocked
    ? "0"
    : c.cleaned || !c.conf?.t
    ? "X"
    : tileLayer(c.conf.t);
  return {
    x: c.x,
    y: c.y,
    face: c.face,
    layer,
    type: c.cleaned ? "Clean" : c.type,
    isFrise: !!c.conf?.t?.isFrise && !c.cleaned,
    blocked: !!c.blocked,
    options: c.configured ? undefined : c.options,
  };
}

/** The final layout, open cells included. */
export function finalView(result: GenerationSuccess, bounds: Bounds): GridView {
  const cells = new Map<string, ViewCell>();
  for (const [k, c] of result.cells) cells.set(k, viewOf(c));
  return { cells, bounds };
}

/**
 * The layout after the first `step` trace events. Blocked cells are preset
 * before the start tile, so they are always shown.
 */
export function replayView(
  result: GenerationSuccess,
  bounds: Bounds,
  step: number,
): GridView {
  const cells = new Map<string, ViewCell>();
  for (const [k, c] of result.cells) if (c.blocked) cells.set(k, viewOf(c));

  let highlight: GridView["highlight"];
  const events = result.trace;
  for (let i = 0; i < step && i < events.length; i++) {
    const e = events[i];
    if (e.kind === "place") {
      cells.set(cellKey(e.x, e.y), {
        x: e.x,
        y: e.y,
        face: e.face,
        layer: e.layer,
        type: e.rule,
        isFrise: e.isFrise,
        blocked: false,
      });
    } else if (e.kind === "unplace") {
      for (const p of e.cells) cells.delete(cellKey(p.x, p.y));
    } else if (e.kind === "clean") {
      for (const p of e.cells) {
        const k = cellKey(p.x, p.y);
        const prev = cells.get(k);
        cells.set(k, {
          x: p.x,
          y: p.y,
          face: ALL_X,
          layer: "X",
          type: "Clean",
          isFrise: false,
          blocked: prev?.blocked ?? false,
        });
      }
    }
    if (i === step - 1 && e.kind !== "clean") {
      highlight = { x: e.x, y: e.y, error: e.kind !== "place" };
    }
  }
  return { cells, bounds, highlight };
}

/** One-line description of a trace event. */
export function describeEvent(
  e: TraceEvent,
  phaseName: (i: number) => string,
): string {
  if (e.kind === "clean") {
    return `CLEAN: ${e.cells.length} cell(s) with a null edge set to X X X X`;
  }
  const where = `(${e.x}, ${e.y})`;
  const head = `${phaseName(e.phase)}, step ${e.step + 1}: ${e.rule} ${where}`;
  if (e.kind === "error") {
    return `${head}: no compatible face (error, cell skipped)`;
  }
  if (e.kind === "unplace") {
    return `${head}: REPAIR, ${e.cells.length} tile(s) removed around it, to refill`;
  }
  const face = e.face.map((l) => l ?? "∅").join(" ");
  return `${head}: [${face}] layer ${e.layer}${e.isFrise ? " (frise)" : ""}`;
}
