/**
 * The tiles built on and the path tiles, kept while they do not change: in a big city they are tens of thousands, and
 * each path laid asks for them. The cells of a building and the paths are replaced, never changed in place (clone.ts),
 * so the same objects give the same answer. Pure.
 */
import { AROUND, tileKey } from "../roads/field.ts";
import type { GameState, Placed, Point } from "../types.ts";

const KEYS = new WeakMap<Point[], string[]>();
/** The keys of `cells`, in their order. */
export function cellKeys(cells: Point[]): readonly string[] {
  let out = KEYS.get(cells);
  if (!out) KEYS.set(cells, out = cells.map((c) => tileKey(c.x, c.y)));
  return out;
}

const BESIDE = new WeakMap<Point[], (readonly [string, Point])[]>();
/** Each cell and each tile beside it that is not of `cells`, as (that tile, the cell), in the order of the cells. */
export function besideCells(cells: Point[]): readonly (readonly [string, Point])[] {
  let out = BESIDE.get(cells);
  if (!out) {
    const own = new Set(cellKeys(cells));
    BESIDE.set(cells, out = cells.flatMap((c) => AROUND.flatMap((d) => {
      const k = tileKey(c.x + d.x, c.y + d.y);
      return own.has(k) ? [] : [[k, c] as const];
    })));
  }
  return out;
}

const RINGS = new WeakMap<Point[], string[]>();
/** The tiles next to `cells` (sides and corners, their own among them), each once, in the order of the cells. */
export function ringKeys(cells: Point[]): readonly string[] {
  let out = RINGS.get(cells);
  if (!out) RINGS.set(cells, out = [...new Set(cells.flatMap((c) => AROUND.map((d) => tileKey(c.x + d.x, c.y + d.y))))]);
  return out;
}

let kept: { cells: Point[][]; ids: number[]; owners: Map<string, number[]> } = { cells: [], ids: [], owners: new Map() };
/** Each tile built on, with the ids of the buildings on it. Not to be changed. */
export function builtTiles(placed: readonly Placed[]): ReadonlyMap<string, readonly number[]> {
  if (kept.cells.length === placed.length && placed.every((p, i) => p.cells === kept.cells[i] && p.id === kept.ids[i])) return kept.owners;
  const owners = new Map<string, number[]>();
  for (const p of placed) {
    for (const k of cellKeys(p.cells)) {
      const at = owners.get(k);
      if (at) at.push(p.id);
      else owners.set(k, [p.id]);
    }
  }
  kept = { cells: placed.map((p) => p.cells), ids: placed.map((p) => p.id), owners };
  return owners;
}

const POINTS = new WeakMap<GameState["paths"], { x: Int32Array; y: Int32Array }>();
/** The path tiles as numbers, in their order: read once for all who ask about the same paths. */
export function pathPoints(paths: GameState["paths"]): { x: Int32Array; y: Int32Array } {
  let out = POINTS.get(paths);
  if (!out) {
    const keys = Object.keys(paths);
    out = { x: new Int32Array(keys.length), y: new Int32Array(keys.length) };
    for (let i = 0; i < keys.length; i++) {
      const at = keys[i].indexOf(",");
      out.x[i] = Number(keys[i].slice(0, at)), out.y[i] = Number(keys[i].slice(at + 1));
    }
    POINTS.set(paths, out);
  }
  return out;
}
