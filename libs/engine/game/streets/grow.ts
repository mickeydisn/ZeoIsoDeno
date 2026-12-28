/**
 * How the city goes on from its nodes: each sends its streets in five directions, as the city generator does, the
 * nearest to the centre of gravity first. The main streets lie along the contours of the land, as long as they can; a
 * node that has one on both sides is a crossing, and the short streets from there take the climb. A new node is joined
 * to an old one when that closes a block of five sides or more. Pure.
 */
import { starPoints } from "../../core/star.ts";
import { ARMS, HUB_LINKS, LENGTH, LINKS, type Network } from "./network.ts";
import { angle, far, type Tile } from "./tiles.ts";

/** Two nodes this near are joined, when the way round by the streets that stand has at least `BLOCK` - 1 sides. */
const JOIN = LENGTH * 1.35, BLOCK = 5;
/** The last blocks are closed by streets this long at most. */
const CLOSE = LENGTH * 1.8;
/** Two nodes that stand are given a shorter way when the one they have is this many times the straight line. */
const DETOUR = 2.6;
/** A place across the water waits as if it were this much farther, a street that turns back on the only one of its node too. */
const ACROSS = 25, BACKWARD = 16;
/** A street is a main one when it climbs no more than this many levels; it turns this far aside to follow a contour. */
const LEVEL = 1.5, BEND = [0, 0.13, -0.13, 0.26, -0.26, 0.39, -0.39], TURN = 1.5;
/** A street that climbs waits as if it were this much farther for each level (no more than `STEEP`), until its node is a crossing. */
const WAIT = 5, STEEP = 6;
/** The slope at the town hall is read this far on each side. */
const SIDE = 12;

/** 0..1, always the same for the same numbers. */
function chance(...n: number[]): number {
  let h = 2166136261;
  for (const v of n) h = Math.imul(h ^ (v | 0), 16777619), h ^= h >>> 13;
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}

export interface GrowPlan {
  seed: number;
  /** The smaller, the better the place (plan.ts `gravity`). */
  worth(t: Tile): number;
}

/** Streets that stand apart are brought to the place, the nearest first. */
export function gather(net: Network) {
  const { nodes } = net.graph;
  for (let guard = 0; guard < 12; guard++) {
    const mine = new Set([0]);
    for (const i of mine) for (const j of nodes[i].links) mine.add(j);
    const pairs = nodes.flatMap((n, j) => mine.has(j) ? [] : [...mine].map((i) => ({ i, j, d: far(n, nodes[i]) }))).filter((p) => p.d < LENGTH * 2.5).sort((p, q) => p.d - q.d).slice(0, 20);
    if (!pairs.some((p) => net.join(p.i, p.j)) && !pairs.some((p) => net.failed.delete(`${p.i} ${p.j}`) && net.join(p.i, p.j, true))) return;
  }
}

/** The nodes that stand and are near but far apart by the streets get a shorter way. */
export function shorten(net: Network, most: number) {
  const { nodes } = net.graph, pairs: { i: number; j: number; d: number }[] = [];
  for (let i = 0; i < net.old; i++) for (let j = i + 1; j < net.old; j++) {
    const d = far(nodes[i], nodes[j]);
    if (d <= JOIN && d >= LENGTH / 2) pairs.push({ i, j, d });
  }
  let n = 0;
  for (const { i, j, d } of pairs.sort((p, q) => p.d - q.d)) {
    if (n >= most) return;
    const way = net.way(i, j, 12);
    if (way.long > d * DETOUR && way.sides >= BLOCK - 1 && net.join(i, j)) n++;
  }
}

/** Levels between a node and a place. */
const climb = (net: Network, a: Tile, b: Tile) => Math.abs(net.land.soft(Math.round(b.x), Math.round(b.y)) - net.land.soft(Math.round(a.x), Math.round(a.y)));

/** The direction of the contour at a place, or undefined on flat ground. */
function contour(net: Network, { x, y }: Tile): number | undefined {
  const at = (dx: number, dy: number) => net.land.soft(Math.round(x) + dx * SIDE, Math.round(y) + dy * SIDE), gx = at(1, 0) - at(-1, 0), gy = at(0, 1) - at(0, -1);
  return Math.hypot(gx, gy) < 2 ? undefined : Math.atan2(gx, -gy);
}

/** Is node `i` a crossing: two of its streets or more lie along the contours? */
const crossing = (net: Network, i: number): boolean => net.graph.nodes[i].links.filter((j) => climb(net, net.graph.nodes[i], net.graph.nodes[j]) <= LEVEL).length >= 2;

/** The best next node: where, and from which one. */
function next(net: Network, { seed, worth }: GrowPlan, tips: Map<string, Tile>): { from: number; at: Tile; key: string } | undefined {
  const { nodes } = net.graph;
  let best: { from: number; at: Tile; key: string } | undefined, least = Infinity;
  nodes.forEach((n, i) => {
    if (n.links.length >= (i ? LINKS : HUB_LINKS)) return;
    const first = n.links.length ? angle(n, nodes[n.links[0]]) : contour(net, n) ?? chance(seed, 7) * 2 * Math.PI, r = chance(seed, n.x, n.y), long = LENGTH * (0.88 + 0.26 * r) + (i ? 0 : 4);
    const cross = i === 0 || crossing(net, i);
    for (const p of starPoints(n.x, n.y, first + (i && !n.links.length ? 0 : (r - 0.5) * 0.2), long, ARMS)) {
      const key = `${i} ${p.x},${p.y}`;
      if (net.failed.has(key)) continue;
      // the end of the street goes a little aside, to where the ground is as high as here
      let at = tips.get(key);
      if (!at) {
        const list = BEND.map((b) => ({ x: Math.round(n.x + long * Math.cos(p.alpha + b)), y: Math.round(n.y + long * Math.sin(p.alpha + b)), b: Math.abs(b) }));
        const { x, y } = list.sort((a, b) => climb(net, n, a) + TURN * a.b - climb(net, n, b) - TURN * b.b)[0];
        tips.set(key, at = { x, y });
      }
      if (!net.opens(i, at)) continue;
      const rise = climb(net, n, at), slope = rise <= LEVEL || cross ? 0 : WAIT * Math.min(STEEP, rise);
      const value = worth(at) + slope + (i ? 9 * (n.links.length - 1) : -LENGTH) + 5 * chance(seed, at.x, at.y) + (net.across(n, at) ? ACROSS : 0) + (net.backward(i, at) ? BACKWARD : 0);
      if (value < least) least = value, best = { from: i, at, key };
    }
  });
  return best;
}

/** `more` new nodes, at most. */
export function grow(net: Network, plan: GrowPlan, more: number) {
  const { nodes } = net.graph, start = nodes.length, tips = new Map<string, Tile>();
  for (let guard = more * 14; guard > 0 && nodes.length < start + more; guard--) {
    const c = next(net, plan, tips);
    if (!c) return;
    const from = nodes[c.from], level = climb(net, from, c.at) <= LEVEL ? net.land.soft(Math.round(from.x), Math.round(from.y)) : undefined;
    const at = net.land.spot(c.at, level), [near] = net.beside(at ?? c.at, LENGTH * 0.72, c.from);
    net.failed.add(c.key);
    if (near !== undefined) {
      if (net.way(c.from, near, BLOCK - 2).sides === Infinity) net.join(c.from, near);
      continue;
    }
    const id = at && net.opens(c.from, at) ? net.sprout(c.from, at, true) : -1;
    if (id >= 0) net.beside(at!, JOIN, id, c.from).some((j) => net.way(id, j, BLOCK - 2).sides === Infinity && net.join(id, j));
  }
}

/** The ends of the streets are joined where that closes a block, the nearest to the centre of gravity first. */
export function close(net: Network, { worth }: GrowPlan) {
  const { nodes } = net.graph, pairs: { i: number; j: number; value: number }[] = [];
  nodes.forEach((n, i) => {
    if (i && n.links.length === 1 && !net.ends.has(i)) nodes.forEach((m, j) => j && j !== i && far(n, m) <= CLOSE && pairs.push({ i, j, value: worth(n) + worth(m) + far(n, m) }));
  });
  for (const { i, j } of pairs.sort((p, q) => p.value - q.value)) if (nodes[i].links.length === 1 && net.way(i, j, BLOCK - 2).sides === Infinity && !net.across(nodes[i], nodes[j])) net.join(i, j);
}
