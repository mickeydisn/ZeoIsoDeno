/**
 * The rail network, read from the rail tiles of the paths (4 neighbours). A straight or a corner has
 * two neighbours, a switch or a crossing has three or four (a "junction": no train stops on it).
 */
import { tileKey } from "./graph.ts";
import type { GameState } from "./types.ts";

export type Net = Map<string, string[]>;

export const xyOf = (k: string) => {
  const [x, y] = k.split(",").map(Number);
  return { x, y };
};

export function railNet(paths: GameState["paths"]): Net {
  const net: Net = new Map();
  for (const k of Object.keys(paths)) if (paths[k] === "rail" || paths[k] === "erail") net.set(k, []);
  for (const [k, out] of net) {
    const { x, y } = xyOf(k);
    for (const n of [tileKey(x + 1, y), tileKey(x, y + 1), tileKey(x - 1, y), tileKey(x, y - 1)]) if (net.has(n)) out.push(n);
  }
  return net;
}

export const junction = (net: Net, k: string) => (net.get(k)?.length ?? 0) > 2;

/** Tiles connected to `k`. */
export function connected(net: Net, k: string): Set<string> {
  const seen = new Set([k]);
  for (const t of seen) for (const n of net.get(t) ?? []) seen.add(n);
  return seen;
}

/**
 * The shortest way from `head` (come from `prev`) to `goal`, never turning back on itself: the tiles
 * after `head`, or null. `cost(a, b)` is what the step a > b adds (to avoid used tracks).
 */
export function findRoute(net: Net, prev: string, head: string, goal: string, cost: (a: string, b: string) => number = () => 0): string[] | null {
  interface Node { at: string; from: string; d: number; up: Node | null }
  const open: Node[] = [{ at: head, from: prev, d: 0, up: null }];
  const best = new Map<string, number>();
  while (open.length) {
    let i = 0;
    for (let j = 1; j < open.length; j++) if (open[j].d < open[i].d) i = j;
    const [n] = open.splice(i, 1);
    if (n.at === goal && n.up) {
      const out: string[] = [];
      for (let m: Node = n; m.up; m = m.up) out.push(m.at);
      return out.reverse();
    }
    for (const next of net.get(n.at) ?? []) {
      if (next === n.from) continue;
      const d = n.d + 1 + cost(n.at, next), key = `${n.at}>${next}`;
      if (d >= (best.get(key) ?? Infinity)) continue;
      best.set(key, d);
      open.push({ at: next, from: n.at, d, up: n });
    }
  }
  return null;
}
