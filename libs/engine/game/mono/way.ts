/** The way of a monorail train: which edges may be passed, the search over (tile, side come in by), the signals. Pure. */
import { exits, nextKey, opposite, sidesOf, stationCells, xyOf } from "./net.ts";
import { facesSwitch } from "./shape.ts";
import type { Mono, MonoSignal, MonoStation, Side } from "./types.ts";

/** Price of a tile another train holds, and of a signal passed from its back. */
const HELD = 200, BACKWARDS = 0.5;

export function sideTo(a: string, b: string): Side {
  const [ax, ay] = xyOf(a), [bx, by] = xyOf(b);
  return bx > ax ? 0 : by > ay ? 1 : bx < ax ? 2 : 3;
}

/** May a train leave `key` by `side`: the track goes on, and no one-way signal faces it. */
export function passable(mono: Mono, key: string, side: Side): boolean {
  const tile = mono.track[key], to = nextKey(key, side), next = mono.track[to], facing = mono.signals[to];
  if (!tile || !next || !(tile.links & (1 << side)) || !(next.links & (1 << opposite(side)))) return false;
  return !(facing?.side === opposite(side) && !facing.both && mono.signals[key]?.side !== side);
}

/** The signal a train obeys from tile `a` to its neighbour `b`, if any. */
export function obeys(mono: Mono, a: string, b: string): MonoSignal | null {
  const s = sideTo(a, b), own = mono.signals[a], facing = mono.signals[b];
  if (own?.side === s) return own;
  return facing?.side === opposite(s) && facing.both ? facing : null;
}

/** Tiles of a station's line, by i. */
export const lineOf = (st: MonoStation): string[] => stationCells(st.kind, st.x, st.y, st.turn).filter((c) => c.j === 0).map((c) => `${c.x},${c.y}`);

/** The platforms of a station: itself, and the one that goes with it. */
export const platformsOf = (mono: Mono, id: number | undefined): MonoStation[] => id === undefined ? [] : mono.stations.filter((s) => s.id === id || s.with === id);

/** Tiles of a station's platform. */
export const platform = (station: MonoStation): number => station.kind === "stop" ? 2 : 3;

/** Is `key`, come in by `from`, the far end of the station's line? A depot has one way in. */
export function farEnd(station: MonoStation, key: string, from: Side): boolean {
  const line = lineOf(station), is = (i: number) => line[i] === key;
  return (station.kind !== "depot" && from === opposite(station.turn) && is(line.length - 1)) || (from === station.turn && is(0));
}

/** The cheapest way from `start` (come from tile `prev`) to the far end of the station: the tiles after `start`, or null. */
export function findWay(mono: Mono, start: string, prev: string | undefined, station: MonoStation, held: { has(key: string): boolean }): { path: string[]; cost: number } | null {
  // `not`: the side it may not leave by: over a crossover one goes to the other line, not back where one came from
  type Node = { key: string; from?: Side; not?: Side; cost: number; up?: Node };
  const heap: Node[] = [], seen = new Set<string>();
  const push = (n: Node) => {
    let i = heap.push(n) - 1;
    for (; i > 0 && heap[(i - 1) >> 1].cost > n.cost; i = (i - 1) >> 1) heap[i] = heap[(i - 1) >> 1];
    heap[i] = n;
  };
  const pop = (): Node => {
    const top = heap[0], last = heap.pop()!;
    let i = 0;
    while (2 * i + 1 < heap.length) {
      let c = 2 * i + 1;
      if (c + 1 < heap.length && heap[c + 1].cost < heap[c].cost) c++;
      if (heap[c].cost >= last.cost) break;
      heap[i] = heap[c];
      i = c;
    }
    if (heap.length) heap[i] = last;
    return top;
  };
  push({ key: start, from: prev === undefined ? undefined : sideTo(start, prev), cost: 0 });
  while (heap.length) {
    const n = pop(), id = `${n.key}/${n.from}/${n.not ?? ""}`, tile = mono.track[n.key];
    if (!tile || seen.has(id)) continue;
    seen.add(id);
    if (n.from !== undefined && farEnd(station, n.key, n.from)) {
      const path: string[] = [];
      for (let p = n; p.up; p = p.up) path.push(p.key);
      return { path: path.reverse(), cost: n.cost };
    }
    for (const side of n.from === undefined ? sidesOf(tile.links) : exits(tile, n.from)) {
      if (side === n.not || !passable(mono, n.key, side)) continue;
      const key = nextKey(n.key, side), facing = mono.signals[key];
      const cost = n.cost + 1 + (held.has(key) ? HELD : 0) + (facing?.side === opposite(side) && facing.both ? BACKWARDS : 0);
      push({ key, from: opposite(side), ...(n.from !== undefined && facesSwitch(mono.track, n.key) === side ? { not: n.from } : {}), cost, up: n });
    }
  }
  return null;
}
