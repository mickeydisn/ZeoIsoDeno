/**
 * The ground the growing buildings hold: the level of each of their tiles, worked out from the state and never written in
 * `earth`, and the slopes about them. Pure.
 */
import { builtTiles } from "../sites/built.ts";
import { tileKey } from "../roads/field.ts";
import type { GrowCell } from "../growing/types.ts";
import type { Placed, Point } from "../types.ts";

/** By the list of the closing tiles, as `courts.ts`: each growth replaces it. */
const LEVELS = new WeakMap<GrowCell[], { x: number; y: number; level: number; n: number; of: ReadonlyMap<string, number> }>();
/** The level of every tile a grown building holds, "x,y" of the map. */
export function levelsOf(p: Placed): ReadonlyMap<string, number> {
  const g = p.grow!, was = LEVELS.get(g.closed);
  if (was && was.x === p.x && was.y === p.y && was.level === g.level && was.n === p.cells.length) return was.of;
  const of = new Map(p.cells.map((c) => [tileKey(c.x, c.y), g.level]));
  if (g.relief) [...g.grown, ...g.closed].forEach((k, i) => of.set(tileKey(p.x + k[0], p.y + k[1]), g.level + (g.relief![i] ?? 0)));
  LEVELS.set(g.closed, { x: p.x, y: p.y, level: g.level, n: p.cells.length, of });
  return of;
}

/** The levels the ground may keep from a grown building, one tile from it, two tiles... On one level: gentle at its foot. Its ground follows the land: only the cliffs are eased. */
const FLAT = [1, 2, 4, 6, 9], FOLLOWS = [2, 4, 6];
const easeOf = (p: Placed): readonly number[] => p.grow!.relief ? FOLLOWS : FLAT;
const squareOf = (n: number): [number, number][] => Array.from({ length: (2 * n + 1) ** 2 }, (_, i) => [i % (2 * n + 1) - n, Math.floor(i / (2 * n + 1)) - n]);
const AROUND = squareOf(1);

/** The lowest and highest level a tile about a quarter may keep, and how far it may be moved to get there. */
type Ask = [number, number, number];

/** What the grown buildings ask of the ground: the levels of their own tiles, and by tile about them what is asked of it. */
export interface GrowShape {
  own: Map<string, number>;
  range: Map<string, Ask>;
}

const grownOf = (placed: readonly Placed[]): Placed[] => placed.filter((p) => p.grow?.grown.length);

/** The level of every tile of all the grown buildings, "x,y" of the map. */
export function grownLevels(placed: readonly Placed[]): Map<string, number> {
  const of = grownOf(placed).map(levelsOf);
  // the same map while no building grew or moved: asked at each step by those who plant. Not to be changed.
  if (lastGrown && lastGrown.of.length === of.length && of.every((m, i) => m === lastGrown!.of[i])) return lastGrown.own;
  const own = new Map<string, number>();
  for (const levels of of) for (const [k, level] of levels) own.set(k, level);
  lastGrown = { of, own };
  return own;
}
let lastGrown: { of: ReadonlyMap<string, number>[]; own: Map<string, number> } | null = null;

export function growShape(placed: readonly Placed[]): GrowShape {
  const own = grownLevels(placed), mine = grownOf(placed);
  const built = builtTiles(placed), range = new Map<string, Ask>();
  for (const p of mine) {
    for (const [k, [lo, hi, move]] of asked(p)) {
      if (built.has(k)) continue;
      const was = range.get(k);
      range.set(k, was ? [Math.max(was[0], lo), Math.min(was[1], hi), Math.max(was[2], move)] : [lo, hi, move]);
    }
  }
  return { own, range };
}

/** What one building asks of the tiles about it, built on or not: by its levels, a new map each time it grows or moves. */
const ASKED = new WeakMap<ReadonlyMap<string, number>, { cells: Point[]; ease: readonly number[]; of: Map<string, Ask> }>();
function asked(p: Placed): ReadonlyMap<string, Ask> {
  const levels = levelsOf(p), ease = easeOf(p), was = ASKED.get(levels);
  if (was && was.cells === p.cells && was.ease === ease) return was.of;
  const of = new Map<string, Ask>(), about = squareOf(ease.length);
  for (const c of p.cells) {
    // inside the building there is nothing to ease
    if (AROUND.every(([a, b]) => levels.has(tileKey(c.x + a, c.y + b)))) continue;
    const at = levels.get(tileKey(c.x, c.y))!;
    for (const [dx, dy] of about) {
      const far = Math.max(Math.abs(dx), Math.abs(dy)), gap = ease[far - 1];
      // the middle of the square is the cell itself, built on
      if (gap === undefined) continue;
      const k = tileKey(c.x + dx, c.y + dy), had = of.get(k);
      // the further from the quarter, the less the land is moved: its outer edge never stands as a wall on a hillside
      const move = ease.length + 1 - far;
      if (had) had[0] = Math.max(had[0], at - gap), had[1] = Math.min(had[1], at + gap), had[2] = Math.max(had[2], move);
      else of.set(k, [at - gap, at + gap, move]);
    }
  }
  ASKED.set(levels, { cells: p.cells, ease, of });
  return of;
}

/** The tiles one of the two shapes holds and the other holds otherwise, or not: the only ones whose ground may move. */
export function shapeChanges(a: GrowShape, b: GrowShape): string[] {
  const out: string[] = [];
  const differs = (k: string) => {
    const x = a.range.get(k), y = b.range.get(k);
    return a.own.get(k) !== b.own.get(k) || x?.[0] !== y?.[0] || x?.[1] !== y?.[1] || x?.[2] !== y?.[2];
  };
  for (const of of [a, b]) for (const tiles of [of.own, of.range]) for (const k of tiles.keys()) if (differs(k)) out.push(k);
  return out;
}

/** The level the buildings give the tile `k` of `range`, when it is not the one it has `under` them. */
function eased(k: string, [lo, hi, move]: Ask, under: (x: number, y: number) => number, free: (x: number, y: number) => boolean): number | undefined {
  const [x, y] = k.split(",").map(Number);
  if (!free(x, y)) return;
  // two buildings that cannot both be met: halfway, the drop is shared between them
  const now = under(x, y), want = lo > hi ? Math.round((lo + hi) / 2) : Math.max(lo, Math.min(hi, now));
  const to = Math.max(now - move, Math.min(now + move, want));
  return to === now ? undefined : to;
}

/** The level the buildings hold on one tile, or undefined: `growGround` for this tile alone. */
export function growAt(shape: GrowShape, k: string, under: (x: number, y: number) => number, free: (x: number, y: number) => boolean): number | undefined {
  const range = shape.range.get(k);
  return (range && eased(k, range, under, free)) ?? shape.own.get(k);
}

/**
 * The ground the grown buildings hold: that of their tiles (`levelsOf`), and eased sides.
 * `under`: the level there without them. `free`: a tile that may be eased (not built, path or water).
 */
export function growGround(placed: readonly Placed[], under: (x: number, y: number) => number, free: (x: number, y: number) => boolean, shape = growShape(placed)): Map<string, number> {
  const out = new Map(shape.own);
  for (const [k, range] of shape.range) {
    const to = eased(k, range, under, free);
    if (to !== undefined) out.set(k, to);
  }
  return out;
}

/** The levels a tile beside a grown building may show: further from them, `growGround` brings it back. */
export function growRange(placed: readonly Placed[], x: number, y: number): [number, number] | undefined {
  let lo = -Infinity, hi = Infinity;
  for (const p of placed) {
    if (!p.grow?.grown.length) continue;
    const own = levelsOf(p), ease = easeOf(p);
    for (const [dx, dy] of squareOf(ease.length)) {
      const at = own.get(tileKey(x + dx, y + dy)), gap = ease[Math.max(Math.abs(dx), Math.abs(dy)) - 1] ?? 0;
      if (at !== undefined) lo = Math.max(lo, at - gap), hi = Math.min(hi, at + gap);
    }
  }
  return lo === -Infinity ? undefined : [lo, hi];
}

const PRINTS = new WeakMap<Point[], { closed?: GrowCell[]; level?: number; x: number; y: number; print: number }>();
/** All that `growShape` reads of the buildings, as one number: the same after a copy of the state. */
export function shapePrint(placed: readonly Placed[]): number {
  let out = placed.length;
  const mix = (v: number) => out = Math.imul(out ^ v, 16777619) | 0;
  for (const p of placed) {
    const g = p.grow?.grown.length ? p.grow : undefined;
    let was = PRINTS.get(p.cells);
    if (!was || was.closed !== g?.closed || was.level !== g?.level || was.x !== p.x || was.y !== p.y) {
      let h = 0;
      const add = (v: number) => h = Math.imul(h ^ v, 16777619) | 0;
      for (const c of p.cells) add(c.x), add(c.y);
      if (g) {
        add(p.x), add(p.y), add(g.level), add(g.relief ? 2 : 1);
        [...g.grown, ...g.closed].forEach((c, i) => (add(c[0]), add(c[1]), add(g.relief?.[i] ?? 0)));
      }
      PRINTS.set(p.cells, was = { closed: g?.closed, level: g?.level, x: p.x, y: p.y, print: h });
    }
    mix(was.print);
  }
  return out;
}

/** Changes when `growGround` may: for those who keep its result. */
export const growStamp = (placed: readonly Placed[]): string => placed.flatMap((p) => p.grow?.grown.length ? [`${p.id}:${p.grow.cuts ?? 0}:${p.grow.grown.length}:${p.grow.closed.length}:${p.cells.length}`] : []).join(";");
