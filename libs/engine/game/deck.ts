/**
 * The height of a low bridge: one flat deck for the whole of it (every bridge tile that touches another), at the level
 * of its highest bank, and never under the water or the ground it spans. Read from the save and the ground, so it is
 * the same for the rules, the drawing and whoever walks on it. A high bridge keeps its own levels (`decks`). Pure.
 */
import { tileKey } from "./graph.ts";
import type { GameState } from "./types.ts";

const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];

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
