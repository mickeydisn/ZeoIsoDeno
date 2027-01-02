/**
 * The streets as they stand and as they are planned: the graph, the tiles they take, and what may be added to them: a
 * street between two nodes, a new node at the end of one, a dead end taken off. Where to go next is not decided here
 * (roads.ts, grow.ts, ways.ts). Pure.
 */
import { readStreets, type StreetEdge, type StreetGraph } from "./read.ts";
import { routeStreet, SQUARE, streetTiles } from "./route.ts";
import { Terrain } from "./terrain.ts";
import { angle, between, far, keyOf, middleOf, type StreetGround, type Tile, tileOf } from "./tiles.ts";

/** Directions round a node, tiles between two nodes, and the smallest angle between two streets of a node. */
export const ARMS = 5, LENGTH = 21;
const NARROW = 58 * Math.PI / 180;
/** Streets a node may have: the place of the town hall, any other one, one that a street leaves outward. */
export const HUB_LINKS = ARMS, LINKS = 3, WAY_LINKS = 4;
/** A tile with a street is free for another one only this near its ends: streets cross at nodes. */
const END = 5;
/** A street keeps this far from another one, but this near its own ends. */
const CLEAR = 3, FORK = 9;
/** A new bridge is at least this far from another one. */
export const BRIDGES_APART = 60;
/** A street that would turn back on the only one of its node makes a sharper angle than this. */
const SHARP = 100 * Math.PI / 180;

export interface PlannedStreet extends StreetEdge {
  tiles: Tile[];
  /** The planned streets to lay before this one, by number. */
  after: number[];
  /** It is a section of this road to a patch, by number (`StreetPlan.roads`). */
  road?: number;
}

export interface NetworkAsk {
  hall: readonly Tile[];
  paths: ReadonlySet<string>;
  ground: StreetGround;
}

/** The two rows of tiles round the town hall. */
export function placeOf(hall: readonly Tile[]): Tile[] {
  const own = new Set(hall.map((c) => keyOf(c.x, c.y))), out = new Map<string, Tile>();
  for (const c of hall) for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
    const k = keyOf(c.x + dx, c.y + dy);
    if (!own.has(k)) out.set(k, { x: c.x + dx, y: c.y + dy });
  }
  return [...out.values()];
}

export class Network {
  readonly graph: StreetGraph;
  /** How many nodes stood. */
  readonly old: number;
  streets: PlannedStreet[] = [];
  readonly land: Terrain;
  readonly centre: Tile;
  /** The middle of the streets, once they have grown: what is outward is seen from there. */
  middle: Tile;
  /** The tiles of all the streets, the planned ones too. */
  readonly laid: Set<string>;
  readonly hub: Tile[];
  readonly bridges: Tile[];
  /** The nodes at the end of a road to a patch: a dead end that stays. */
  readonly ends = new Set<number>();
  /** The streets that were tried and have no way. */
  readonly failed = new Set<string>();
  /** The streets on the square of the land: 2 a street, 1 the tiles near one. */
  private readonly near: Uint8Array;
  /** The planned street that first comes to a node. */
  private readonly comes = new Map<number, number>();
  private readonly wet = new Map<string, number>();
  /** The tiles that stand, and the lanes. */
  private readonly base: string[];

  constructor(ask: NetworkAsk) {
    this.centre = this.middle = middleOf(ask.hall);
    this.land = new Terrain(ask.ground, this.centre);
    this.near = new Uint8Array(this.land.size);
    this.hub = placeOf(ask.hall).filter((t) => ask.paths.has(keyOf(t.x, t.y)) || this.land.free(t.x, t.y));
    this.laid = new Set([...ask.paths, ...this.hub.map((t) => keyOf(t.x, t.y))]);
    this.base = [...this.laid];
    const tiles = this.base.map(tileOf);
    this.mark(tiles);
    this.bridges = tiles.filter((t) => this.land.water(t.x, t.y));
    this.graph = readStreets(this.laid, LENGTH, this.centre, this.hub.map((t) => keyOf(t.x, t.y)));
    this.old = this.graph.nodes.length;
  }

  private mark(tiles: readonly Tile[]) {
    for (const t of tiles) for (let dx = -CLEAR; dx <= CLEAR; dx++) for (let dy = -CLEAR; dy <= CLEAR; dy++) {
      const i = this.land.index(t.x + dx, t.y + dy);
      if (i >= 0) this.near[i] = Math.max(this.near[i], dx || dy ? 1 : 2);
    }
  }
  isLaid = (x: number, y: number) => this.near[this.land.index(x, y)] === 2;

  /** May a street leave node `i` toward `to`? */
  opens(i: number, to: Tile, links = LINKS): boolean {
    const n = this.graph.nodes[i], a = angle(n, to);
    return n.links.length < (i === 0 ? HUB_LINKS : links) && n.links.every((j) => between(a, angle(n, this.graph.nodes[j])) >= NARROW);
  }

  /** Would a street toward `to` turn back on the only one of node `i`? */
  backward(i: number, to: Tile): boolean {
    const { nodes } = this.graph, n = nodes[i];
    return i > 0 && n.links.length === 1 && between(angle(n, to), angle(n, nodes[n.links[0]])) < SHARP;
  }

  /** Sides of the shortest way between two nodes, and its length in tiles; no more than `most` sides. */
  way(i: number, j: number, most: number): { sides: number; long: number } {
    const best = new Map([[i, 0]]);
    let line = [i];
    for (let d = 1; d <= most && line.length; d++) {
      const next = new Set<number>();
      for (const k of line) for (const m of this.graph.nodes[k].links) {
        const long = best.get(k)! + far(this.graph.nodes[k], this.graph.nodes[m]);
        if (long < (best.get(m) ?? Infinity)) best.set(m, long), next.add(m);
      }
      if (best.has(j)) return { sides: d, long: best.get(j)! };
      line = [...next];
    }
    return { sides: Infinity, long: Infinity };
  }

  /** The square of a street at a node that stands or is planned. */
  private anchor(i: number, to: Tile): Tile | null {
    const n = this.graph.nodes[i];
    const good = (t: Tile, all: boolean) => SQUARE.every(([dx, dy]) => this.isLaid(t.x + dx, t.y + dy) || (!all && this.land.free(t.x + dx, t.y + dy)));
    if (i === 0) return this.hub.filter((t) => good(t, true)).sort((a, b) => far(a, to) - far(b, to) || a.x - b.x || a.y - b.y)[0] ?? null;
    const list = SQUARE.map(([dx, dy]) => ({ x: Math.round(n.x) - dx, y: Math.round(n.y) - dy }));
    return list.find((t) => good(t, true)) ?? list.find((t) => good(t, false)) ?? null;
  }

  route(i: number, to: Tile, bridge: boolean): Tile[] | null {
    const a = this.anchor(i, to);
    if (!a) return null;
    const open = (x: number, y: number) => {
      const near = this.near[this.land.index(x, y)];
      if (!near) return this.land.free(x, y);
      const end = Math.min(Math.hypot(x - a.x, y - a.y), Math.hypot(x - to.x, y - to.y));
      return near === 2 ? end <= END : end <= FORK && this.land.free(x, y);
    };
    const line = routeStreet(a, to, this.land, { open, bridge }), wet = line?.filter((t) => this.land.water(t.x, t.y)) ?? [];
    return wet.some((t) => this.bridges.some((b) => far(t, b) < BRIDGES_APART)) ? null : line;
  }

  private add(a: number, b: number, line: Tile[]) {
    const { nodes } = this.graph, tiles = streetTiles(line), after = [a, b].flatMap((i) => this.comes.get(i) ?? []);
    if (b >= this.old && !this.comes.has(b)) this.comes.set(b, this.streets.length);
    nodes[a].links.push(b), nodes[b].links.push(a);
    this.streets.push({ a, b, line, tiles, after });
    for (const t of tiles) this.laid.add(keyOf(t.x, t.y));
    this.mark(tiles);
    this.bridges.push(...line.filter((t) => this.land.water(t.x, t.y)));
  }

  /** Lays the lane of a door. */
  pave(tiles: readonly Tile[]) {
    for (const t of tiles) this.laid.add(keyOf(t.x, t.y)), this.base.push(keyOf(t.x, t.y));
    this.mark(tiles);
  }

  /** Joins two nodes when both are open to it. */
  join(i: number, j: number, bridge = false): boolean {
    const { nodes } = this.graph;
    if (this.failed.has(`${i} ${j}`) || !this.opens(i, nodes[j]) || !this.opens(j, nodes[i])) return false;
    const to = this.anchor(j, nodes[i]), line = to && this.route(i, to, bridge);
    if (!line) return this.failed.add(`${i} ${j}`), false;
    this.add(i, j, line);
    return true;
  }

  /** Is there water between two places? */
  across(a: Tile, b: Tile): boolean {
    const k = `${a.x},${a.y} ${b.x},${b.y}`;
    return (this.wet.get(k) ?? this.wet.set(k, this.land.wet(a, b)).get(k)!) > 0;
  }

  /** A node at `at`, at the end of a street from `from`; -1: no way. */
  sprout(from: number, at: Tile, bridge = false): number {
    const line = this.route(from, at, bridge);
    if (!line) return -1;
    const id = this.graph.nodes.push({ ...at, links: [] }) - 1;
    this.add(from, id, line);
    return id;
  }

  /** The nodes near `at`, the nearest first. */
  beside(at: Tile, reach: number, ...but: number[]): number[] {
    return this.graph.nodes.map((n, j) => ({ j, d: far(n, at) })).filter((p) => p.d <= reach && !but.includes(p.j)).sort((p, q) => p.d - q.d).map((p) => p.j);
  }

  /** Takes off new nodes, with their streets. */
  remove(gone: ReadonlySet<number>) {
    const { nodes } = this.graph;
    if (!gone.size) return;
    const kept = nodes.flatMap((_, i) => gone.has(i) ? [] : [i]), streets = this.streets.flatMap((s, i) => gone.has(s.b) || gone.has(s.a) ? [] : [i]);
    const node = new Map(kept.map((i, k) => [i, k])), street = new Map(streets.map((i, k) => [i, k]));
    for (const s of this.streets) if (gone.has(s.a) || gone.has(s.b)) for (const t of s.tiles) this.laid.delete(keyOf(t.x, t.y));
    this.streets = streets.map((i) => this.streets[i]).map((s) => ({ ...s, a: node.get(s.a)!, b: node.get(s.b)!, after: s.after.flatMap((k) => street.get(k) ?? []) }));
    const left = kept.map((i) => ({ ...nodes[i], links: nodes[i].links.flatMap((j) => node.get(j) ?? []) }));
    const ends = [...this.ends].flatMap((i) => node.get(i) ?? []);
    nodes.splice(0, nodes.length, ...left);
    this.ends.clear(), ends.forEach((i) => this.ends.add(i));
    this.comes.clear(), this.failed.clear(), this.near.fill(0);
    this.streets.forEach((s, k) => s.b >= this.old && !this.comes.has(s.b) && this.comes.set(s.b, k));
    for (const k of this.base) this.laid.add(k);
    for (const s of this.streets) for (const t of s.tiles) this.laid.add(keyOf(t.x, t.y));
    const tiles = [...this.laid].map(tileOf);
    this.mark(tiles);
    this.bridges.splice(0, this.bridges.length, ...tiles.filter((t) => this.land.water(t.x, t.y)));
  }
}
