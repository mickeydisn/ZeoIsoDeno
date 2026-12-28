/**
 * The streets that already stand, read as a graph: their crossings, ends and bends become nodes, a long run gets one now
 * and then, and two nodes are linked where a street goes from one to the other. The map is what is true: nothing is
 * kept, the graph is read again when the map has changed. Pure.
 */
import { AROUND, far, keyOf, type Tile, tileOf } from "./tiles.ts";

export interface StreetNode extends Tile {
  /** The nodes a street leads to. */
  links: number[];
}

export interface StreetEdge {
  a: number;
  b: number;
  /** The tiles of its line, from `a` to `b`. */
  line: Tile[];
}

export interface StreetGraph {
  nodes: StreetNode[];
  edges: StreetEdge[];
}

/** The ring two tiles away: how many separate arms of the street cross it. */
const RING: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  for (let i = -3; i < 3; i++) out.push([i, -3]);
  for (let i = -3; i < 3; i++) out.push([3, i]);
  for (let i = 3; i > -3; i--) out.push([i, 3]);
  for (let i = 3; i > -3; i--) out.push([-3, i]);
  return out;
})();

/** The arms that leave a tile: the middle of each, on the ring. */
function armsOf(tiles: ReadonlySet<string>, t: Tile): (readonly [number, number])[] {
  const on = RING.map(([dx, dy]) => tiles.has(keyOf(t.x + dx, t.y + dy))), first = on.indexOf(false), arms: (readonly [number, number])[] = [];
  if (first < 0) return []; // the middle of a square
  let run: number[] = [];
  for (let i = 1; i <= RING.length; i++) {
    const k = (first + i) % RING.length;
    if (on[k]) run.push(k);
    else if (run.length) arms.push(RING[run[run.length >> 1]]), run = [];
  }
  return arms;
}

/** How much a tile deserves a node: a crossing, an end, a bend, else 0. */
function rank(tiles: ReadonlySet<string>, t: Tile): number {
  const arms = armsOf(tiles, t);
  if (arms.length >= 3) return 3;
  if (arms.length === 1) return 2;
  if (arms.length !== 2) return 0;
  const [[ax, ay], [bx, by]] = arms, cos = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by));
  return cos > -0.6 ? 1 : 0;
}

/**
 * `spacing`: tiles between two nodes of a long run; two nodes are never nearer than a third of it. `hub`: tiles that are
 * one node together, the first one, at `centre` (the place of the town hall).
 */
export function readStreets(paths: Iterable<string>, spacing: number, centre: Tile, hub: readonly string[] = []): StreetGraph {
  const tiles = new Set(paths), near = spacing / 3, nodes: StreetNode[] = [];
  /** Steps from the nearest node, and which one it is. */
  const owner = new Map<string, number>(), steps = new Map<string, number>(), from = new Map<string, string>();
  const spread = (at: Tile, start: readonly string[]) => {
    const id = nodes.push({ x: at.x, y: at.y, links: [] }) - 1;
    for (const k of start) owner.set(k, id), steps.set(k, 0), from.delete(k);
    let line = [...start];
    for (let d = 1; line.length; d++) {
      const next: string[] = [];
      for (const q of line) {
        const { x, y } = tileOf(q);
        for (const [dx, dy] of AROUND) {
          const n = keyOf(x + dx, y + dy);
          if (!tiles.has(n) || (steps.get(n) ?? Infinity) <= d) continue;
          steps.set(n, d), owner.set(n, id), from.set(n, q), next.push(n);
        }
      }
      line = next;
    }
  };
  const all = [...tiles].map((k) => ({ k, t: tileOf(k) })).sort((p, q) => far(p.t, centre) - far(q.t, centre) || p.t.x - q.t.x || p.t.y - q.t.y);
  const marked = all.map((p) => ({ ...p, rank: rank(tiles, p.t) }));
  if (hub.length) spread(centre, hub);
  for (const want of [3, 2, 1]) for (const p of marked) if (p.rank === want && (steps.get(p.k) ?? Infinity) >= near) spread(p.t, [p.k]);
  // the long runs, and what has no node yet
  for (const p of marked) if ((steps.get(p.k) ?? Infinity) >= spacing * 0.75) spread(p.t, [p.k]);

  const edges = new Map<string, { a: number; b: number; ends: [string, string]; long: number }>();
  for (const { k, t } of all) {
    const a = owner.get(k)!;
    for (const [dx, dy] of AROUND) {
      const n = keyOf(t.x + dx, t.y + dy), b = owner.get(n);
      if (b === undefined || b <= a) continue;
      const long = steps.get(k)! + steps.get(n)!, was = edges.get(`${a} ${b}`);
      if (!was || long < was.long) edges.set(`${a} ${b}`, { a, b, ends: [k, n], long });
    }
  }
  const back = (k: string): Tile[] => {
    const out: Tile[] = [];
    for (let q: string | undefined = k; q; q = from.get(q)) out.push(tileOf(q));
    return out;
  };
  const list = [...edges.values()].map(({ a, b, ends }) => ({ a, b, line: [...back(ends[0]).reverse(), ...back(ends[1])] }));
  for (const e of list) nodes[e.a].links.push(e.b), nodes[e.b].links.push(e.a);
  return { nodes, edges: list };
}
