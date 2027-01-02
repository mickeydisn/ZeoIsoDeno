/**
 * The tiles built on and the path tiles, kept while they do not change: in a big city they are tens of thousands, and
 * each path laid asks for them. The cells of a building and the paths are replaced, never changed in place (clone.ts),
 * so the same objects give the same answer. Pure.
 */
import { AROUND, placeOf, tileKey } from "../roads/field.ts";
import type { GameState, Placed, Point } from "../types.ts";

const KEYS = new WeakMap<Point[], string[]>();
/** The keys of `cells`, in their order. */
export function cellKeys(cells: Point[]): readonly string[] {
  let out = KEYS.get(cells);
  if (!out) KEYS.set(cells, out = cells.map((c) => tileKey(c.x, c.y)));
  return out;
}

const PLACES = new WeakMap<Point[], number[]>();
/** The places of the cells, each once, in their order. */
export function cellPlaces(cells: Point[]): readonly number[] {
  let out = PLACES.get(cells);
  if (!out) PLACES.set(cells, out = [...new Set(cells.map((c) => placeOf(c.x, c.y)))]);
  return out;
}

const BESIDE_PLACES = new WeakMap<Point[], (readonly [number, Point])[]>();
/** Each cell and each tile beside it that is not of `cells`, as (that tile's place, the cell), in the order of the cells. */
export function besidePlaces(cells: Point[]): readonly (readonly [number, Point])[] {
  let out = BESIDE_PLACES.get(cells);
  if (!out) {
    const own = new Set(cellPlaces(cells));
    BESIDE_PLACES.set(cells, out = cells.flatMap((c) => AROUND.flatMap((d) => {
      const at = placeOf(c.x + d.x, c.y + d.y);
      return own.has(at) ? [] : [[at, c] as const];
    })));
  }
  return out;
}

const RING_PLACES = new WeakMap<Point[], number[]>();
/** The places next to `cells`, as `ringKeys` gives them. */
export function ringPlaces(cells: Point[]): readonly number[] {
  let out = RING_PLACES.get(cells);
  if (!out) RING_PLACES.set(cells, out = [...new Set(cells.flatMap((c) => AROUND.map((d) => placeOf(c.x + d.x, c.y + d.y))))]);
  return out;
}

const RINGS = new WeakMap<Point[], string[]>();
/** The tiles next to `cells` (sides and corners, their own among them), each once, in the order of the cells. */
export function ringKeys(cells: Point[]): readonly string[] {
  let out = RINGS.get(cells);
  if (!out) RINGS.set(cells, out = [...new Set(cells.flatMap((c) => AROUND.map((d) => tileKey(c.x + d.x, c.y + d.y))))]);
  return out;
}

/** The last few answers: the callers ask with their own lists, and each keeps its answer while nothing changed. */
let kept: { cells: Point[][]; ids: number[]; owners: Map<string, number[]> }[] = [];
/** Each tile built on, with the ids of the buildings on it. Not to be changed. */
export function builtTiles(placed: readonly Placed[]): ReadonlyMap<string, readonly number[]> {
  const same = kept.find((k) => k.cells.length === placed.length && placed.every((p, i) => p.cells === k.cells[i] && p.id === k.ids[i]));
  if (same) return same.owners;
  // one more building at the end (set, or tried by the hand): the others as they were
  const n = placed.length - 1, most = kept.find((k) => k.cells.length === n && k.cells.every((c, i) => c === placed[i].cells && k.ids[i] === placed[i].id));
  const owners = new Map<string, number[]>(most?.owners);
  if (most) for (const k of cellKeys(placed[n].cells)) owners.set(k, [...owners.get(k) ?? []]);
  for (const p of most ? placed.slice(n) : placed) {
    for (const k of cellKeys(p.cells)) {
      const at = owners.get(k);
      if (at) at.push(p.id);
      else owners.set(k, [p.id]);
    }
  }
  kept = [{ cells: placed.map((p) => p.cells), ids: placed.map((p) => p.id), owners }, ...kept.slice(0, 3)];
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
