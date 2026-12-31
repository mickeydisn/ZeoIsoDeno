/**
 * The kinds of path: how fast each one is walked, what a tile of it costs, and the bill of a
 * stroke (the same for the engine and for the drawing screen).
 */
import { count } from "../goods/inventory.ts";
import type { GameState, PathKind, PathTile, Point, Rules, Stack } from "../types.ts";

/** `load`: times the normal load on a whole trip; `cap`: pieces a minute before a jam (see traffic.ts); `also`: what else a tile costs. */
export type PathKinds = Record<PathKind, { speed: number; item?: string; n?: number; also?: Stack[]; age?: number; load?: number; cap?: number; needs?: string; name?: string }>;
/** The kinds there are, in the order they are listed; what each one does and costs is in the rules (settings.pathKinds). */
export const PATH_ORDER: readonly PathKind[] = ["earth", "planks", "gravel", "stone", "flagstone", "asphalt", "rail", "strap", "belt"];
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

/** The player's share of what a path gives (crossing a road must not feel like a jolt), and how much faster he goes at each new age. */
const PLAYER_ROAD = 0.1, PLAYER_AGE = 1.07;
/** The player's own pace on the tile x,y, walking or running (1 off the paths at age 1). The citizens keep `paceAt`. */
export const playerPace = (s: GameState, rules: Rules, x: number, y: number): number =>
  (1 + (paceAt(s, rules, x, y) - 1) * PLAYER_ROAD) * PLAYER_AGE ** (s.age - 1);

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
