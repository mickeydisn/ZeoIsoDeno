/**
 * The height of a low bridge: one flat deck for the whole of it (every bridge tile that touches another), at the level
 * of its highest bank, and never under the water or the ground it spans. Read from the save and the ground, so it is
 * the same for the rules, the drawing and whoever walks on it. A high bridge keeps its own levels (`decks`). Pure.
 */
import { tileKey } from "../roads/graph.ts";
import type { GameState } from "../types.ts";
import { ESWN } from "../../core/sides.ts";

const SIDES = ESWN;

export function lowDeck(s: Pick<GameState, "bridges" | "paths" | "decks">, level: (x: number, y: number) => number, x: number, y: number): { level: number; banked: boolean } {
  const low = (k: string) => !!s.bridges[k] && s.decks?.[k] === undefined;
  const tiles: [number, number][] = [[x, y]], seen = new Set([tileKey(x, y)]);
  let under = -Infinity, bank = -Infinity, near = -Infinity;
  // the list grows as it is read
  for (let i = 0; i < tiles.length; i++) {
    const [a, b] = tiles[i];
    under = Math.max(under, level(a, b));
    for (const [dx, dy] of SIDES) {
      const k = tileKey(a + dx, b + dy);
      if (low(k)) {
        if (!seen.has(k)) seen.add(k), tiles.push([a + dx, b + dy]);
        continue;
      }
      if (s.paths[k] === undefined) continue;
      const at = s.decks?.[k] ?? level(a + dx, b + dy);
      near = Math.max(near, at);
      // a bank goes on with the deck: a way that only runs beside the bridge is not one
      const back = tileKey(a - dx, b - dy);
      if (low(back) || s.paths[back] !== undefined) bank = Math.max(bank, at);
    }
  }
  const met = bank > -Infinity ? bank : near;
  return { level: Math.max(under, met), banked: met > -Infinity };
}

export interface Bank {
  x: number;
  y: number;
  deck: number;
}

export interface BankLand {
  level(x: number, y: number): number;
  water(x: number, y: number): boolean;
  /** A low bridge tile, laid already or being laid. */
  low(x: number, y: number): boolean;
  /** A way on the tile, laid already or being laid. */
  way(x: number, y: number): boolean;
}

/**
 * The land tiles at the two ends of the low bridges of `seeds`, over their whole width, and the deck each must stand
 * at: the highest of those tiles, of the water and of the ground spanned.
 */
export function bridgeBanks(land: BankLand, seeds: { x: number; y: number }[]): Bank[] {
  const seen = new Set<string>(), out: Bank[] = [];
  for (const seed of seeds) {
    if (!land.low(seed.x, seed.y) || seen.has(tileKey(seed.x, seed.y))) continue;
    seen.add(tileKey(seed.x, seed.y));
    const tiles = [seed];
    for (let i = 0; i < tiles.length; i++) {
      for (const [dx, dy] of SIDES) {
        const x = tiles[i].x + dx, y = tiles[i].y + dy, k = tileKey(x, y);
        if (!seen.has(k) && land.low(x, y)) seen.add(k), tiles.push({ x, y });
      }
    }
    const span = (v: number[]) => Math.max(...v) - Math.min(...v);
    const long = span(tiles.map((t) => t.x)) >= span(tiles.map((t) => t.y)) ? 0 : 1;
    const banks = new Map<string, { x: number; y: number }>();
    let deck = -Infinity;
    for (const t of tiles) {
      deck = Math.max(deck, land.level(t.x, t.y));
      // the way the tile is crossed: where the most ways go on, else along the bridge
      const ways = [0, 1].map((a) => [1, -1].filter((s) => land.way(t.x + (a ? 0 : s), t.y + (a ? s : 0))).length);
      const axis = ways[0] === ways[1] ? long : ways[0] > ways[1] ? 0 : 1;
      for (const s of [1, -1]) {
        const x = t.x + (axis ? 0 : s), y = t.y + (axis ? s : 0);
        if (!land.low(x, y) && !land.water(x, y)) banks.set(tileKey(x, y), { x, y });
      }
    }
    for (const b of banks.values()) deck = Math.max(deck, land.level(b.x, b.y));
    for (const b of banks.values()) out.push({ ...b, deck });
  }
  return out;
}
