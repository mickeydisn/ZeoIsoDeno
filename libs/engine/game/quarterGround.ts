/**
 * The ground the growing buildings hold: the level of each of their tiles, worked out from the state and never written in
 * `earth`, and the slopes about them. Pure.
 */
import { tileKey } from "./field.ts";
import type { GrowCell } from "./growTypes.ts";
import type { Placed } from "./types.ts";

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

/**
 * The ground the grown buildings hold: that of their tiles (`levelsOf`), and eased sides.
 * `under`: the level there without them. `free`: a tile that may be eased (not built, path or water).
 */
export function growGround(placed: readonly Placed[], under: (x: number, y: number) => number, free: (x: number, y: number) => boolean): Map<string, number> {
  const out = new Map<string, number>(), mine = placed.filter((p) => p.grow?.grown.length);
  for (const p of mine) for (const [k, level] of levelsOf(p)) out.set(k, level);
  const built = new Set(placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y)))), range = new Map<string, [number, number]>();
  for (const p of mine) {
    const own = levelsOf(p), ease = easeOf(p), about = squareOf(ease.length);
    for (const c of p.cells) {
      // inside the building there is nothing to ease
      if (AROUND.every(([a, b]) => own.has(tileKey(c.x + a, c.y + b)))) continue;
      const at = own.get(tileKey(c.x, c.y))!;
      for (const [dx, dy] of about) {
        const k = tileKey(c.x + dx, c.y + dy);
        if (built.has(k)) continue;
        const gap = ease[Math.max(Math.abs(dx), Math.abs(dy)) - 1], was = range.get(k);
        range.set(k, was ? [Math.max(was[0], at - gap), Math.min(was[1], at + gap)] : [at - gap, at + gap]);
      }
    }
  }
  for (const [k, [lo, hi]] of range) {
    const [x, y] = k.split(",").map(Number);
    if (!free(x, y)) continue;
    const now = under(x, y), to = Math.max(lo, Math.min(hi, now));
    if (to !== now) out.set(k, to);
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

/** Changes when `growGround` may: for those who keep its result. */
export const growStamp = (placed: readonly Placed[]): string => placed.flatMap((p) => p.grow?.grown.length ? [`${p.id}:${p.grow.cuts ?? 0}:${p.grow.grown.length}:${p.grow.closed.length}:${p.cells.length}`] : []).join(";");
