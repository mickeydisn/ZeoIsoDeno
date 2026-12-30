/**
 * The kinds of path: how fast each one is walked, what a tile of it costs, and the bill of a
 * stroke (the same for the engine and for the drawing screen).
 */
import { count } from "./inventory.ts";
import type { GameState, PathKind, PathTile, Point, Rules, Stack } from "./types.ts";

/** `load`: times the normal load on a whole trip; `cap`: pieces a minute before a jam (see traffic.ts); `also`: what else a tile costs. */
export const PATH_KINDS: Record<PathKind, { speed: number; item?: string; n?: number; also?: Stack[]; age?: number; load?: number; cap?: number; needs?: string; name?: string }> = {
  earth: { speed: 1 },
  planks: { speed: 1.4, item: "wood", n: 1 },
  gravel: { speed: 1.7, item: "gravel", n: 1, age: 2 },
  stone: { speed: 2, item: "stone", n: 1, age: 3 },
  flagstone: { speed: 2.1, item: "cutstone", n: 1, age: 4 },
  asphalt: { speed: 2.2, item: "concrete", n: 1, age: 7 },
  rail: { speed: 3, load: 4, item: "iron_ingot", n: 1, age: 5 },
  strap: { speed: 1, item: "iron_ingot", n: 1, age: 5 },
  belt: { speed: 1, item: "iron_ingot", n: 1, age: 5 },
};
const RANK: Record<PathKind, number> = { earth: 0, planks: 1, gravel: 2, stone: 3, flagstone: 4, asphalt: 5, rail: 6, belt: 8, strap: 8 };
/** The steam strap and the electric belt: both carry things. */
export const isBelt = (v: PathTile | PathKind | undefined): boolean => v === "belt" || v === "strap";

export const kindOf = (v: PathTile): PathKind => v === true ? "planks" : v;
export const tileOf = (k: PathKind): PathTile => k === "planks" ? true : k;
/** True when laying `kind` on the tile `old` changes it: an empty tile, or a better kind. */
/** A belt is not a road: it goes on empty ground only, and no road is laid over it. */
export const improves = (old: PathTile | undefined, kind: PathKind) => !old || (!isBelt(kind) && !isBelt(old) && RANK[kindOf(old)] < RANK[kind]);

/** How much faster the tile x,y is walked (1 off the paths). */
export function paceAt(s: GameState, rules: Rules, x: number, y: number): number {
  const v = s.paths[`${x},${y}`];
  return v ? rules.settings.pathKinds[kindOf(v)].speed : 1;
}

/** What one tile of a path costs, pile by pile (nothing for bare earth). */
export const tileCost = (def: Rules["settings"]["pathKinds"][PathKind]): Stack[] => [...(def.item ? [{ id: def.item, n: def.n ?? 1 }] : []), ...(def.also ?? [])];

/** Pieces of `item` in the bag and in the reserves. */
export function stockOf(s: GameState, rules: Rules, item: string): number {
  let n = count(s.inventory, item);
  const depots = new Set(rules.builds.filter((d) => d.role === "depot").map((d) => d.id));
  for (const p of s.placed) {
    if (!p.built || !depots.has(p.build)) continue;
    n += p.store.find((st) => st.id === item)?.n ?? 0;
  }
  return n;
}

/**
 * What laying `tiles` as `kind` costs: nothing for the tiles that already are as good, and nothing
 * on a bridge (its wood is counted apart; `wet` says which new tiles are on water).
 */
export function pathBill(s: GameState, rules: Rules, tiles: Point[], kind: PathKind, wet?: (p: Point) => boolean, hidden = 0) {
  const def = rules.settings.pathKinds[kind];
  let paid = hidden; // the tiles a belt goes under are paid too
  for (const t of tiles) {
    const k = `${t.x},${t.y}`;
    if (improves(s.paths[k], kind) && !s.bridges[k] && !(!s.paths[k] && wet?.(t))) paid++;
  }
  const need = def.item ? paid * (def.n ?? 0) : 0;
  const also = (def.also ?? []).map((st) => ({ item: st.id, need: paid * st.n, have: stockOf(s, rules, st.id) }));
  return { item: def.item, need, have: def.item ? stockOf(s, rules, def.item) : 0, ...(def.also ? { also } : {}), young: s.age < (def.age ?? 0) };
}
