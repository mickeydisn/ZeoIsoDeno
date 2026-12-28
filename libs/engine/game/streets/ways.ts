/**
 * The way out of the city: some streets always lead outward, with free ground kept before them, so that it can grow on.
 * A new dead end that leads nowhere is joined to a street near, or taken off. Pure.
 */
import { starPoints } from "../../core/star.ts";
import { LENGTH, type Network, WAY_LINKS } from "./network.ts";
import { SQUARE, streetTiles } from "./route.ts";
import { angle, between, type Tile } from "./tiles.ts";

/** Streets that lead out of the city, the angle between two of them seen from its middle, and the directions tried. */
const WAYS = 6, SPREAD = 38 * Math.PI / 180, TRIED = 16;
/** Tiles with no street before a way out, those with no water, and the length of the ground kept free there. */
const OPEN_LAND = 90, DRY = 40, CORRIDOR = 20;

/** A street that leads out of the city: its last node, and the ground kept free for the street that will go on. */
export interface WayOut {
  node: number;
  corridor: Tile[];
}

/** The ground a street would take beyond `at`, going on in the direction `a`; null when it does not lead out. */
function beyond(net: Network, at: Tile, a: number): Tile[] | null {
  const step = (d: number, side = 0) => ({ x: Math.round(at.x + d * Math.cos(a) - side * Math.sin(a)), y: Math.round(at.y + d * Math.sin(a) + side * Math.cos(a)) });
  if (between(a, angle(net.middle, at)) > Math.PI / 2.2) return null;
  for (let d = 6; d <= OPEN_LAND; d += 2) for (const side of [-LENGTH / 4, 0, LENGTH / 4]) {
    const t = step(d, side * Math.min(1, d / 20));
    if (net.isLaid(t.x, t.y) || net.isLaid(t.x + 1, t.y) || (!side && d <= DRY && net.land.water(t.x, t.y))) return null;
  }
  const line = Array.from({ length: CORRIDOR - 1 }, (_, i) => step(i + 2));
  return line.every((t) => SQUARE.every(([dx, dy]) => net.land.free(t.x + dx, t.y + dy))) ? streetTiles(line) : null;
}

/** The way out at a node with one street: its corridor goes on as straight as it can. */
function wayAt(net: Network, i: number): WayOut | null {
  const { nodes } = net.graph, n = nodes[i];
  if (!i || n.links.length !== 1) return null;
  const a = angle(nodes[n.links[0]], n);
  for (const turn of [0, 0.35, -0.35, 0.7, -0.7]) {
    const corridor = beyond(net, n, a + turn);
    if (corridor) return { node: i, corridor };
  }
  return null;
}

export const waysOf = (net: Network): WayOut[] => net.graph.nodes.flatMap((_, i) => wayAt(net, i) ?? []);

/** The new dead ends that do not lead out are joined to a street near, else taken off. The end of a road to a patch stays. */
export function tidy(net: Network) {
  const { nodes } = net.graph, gone = new Set<number>();
  for (let i = net.old; i < nodes.length; i++) {
    if (nodes[i].links.length !== 1 || net.ends.has(i) || wayAt(net, i)) continue;
    if (!net.beside(nodes[i], LENGTH * 1.7, i, nodes[i].links[0]).some((j) => net.way(i, j, 2).sides === Infinity && net.join(i, j))) gone.add(i);
  }
  net.remove(gone);
}

/** New streets that lead out where the city has none on that side. */
export function leadOut(net: Network) {
  const { nodes } = net.graph, side = (t: Tile) => angle(net.middle, t);
  const ways = waysOf(net), list: { from: number; at: Tile; a: number }[] = [];
  nodes.forEach((n, i) => {
    if (i) for (const p of starPoints(n.x, n.y, 0, LENGTH * 0.9, TRIED)) if (net.opens(i, p, WAY_LINKS) && !net.backward(i, p) && beyond(net, n, p.alpha)) list.push({ from: i, at: p, a: p.alpha });
  });
  const lone = (t: Tile) => Math.min(Math.PI, ...ways.map((w) => between(side(t), side(nodes[w.node]))));
  const straight = (c: { at: Tile; a: number }) => between(c.a, side(c.at));
  while (ways.length < WAYS && list.length) {
    const c = list.sort((p, q) => lone(q.at) - straight(q) - lone(p.at) + straight(p)).shift()!;
    if (lone(c.at) < SPREAD || !net.opens(c.from, c.at, WAY_LINKS)) continue;
    const at = net.land.spot(c.at);
    if (!at || lone(at) < SPREAD || !net.opens(c.from, at, WAY_LINKS) || net.beside(at, LENGTH * 0.72, c.from).length || !beyond(net, at, angle(nodes[c.from], at))) continue;
    const id = net.sprout(c.from, at), way = id < 0 ? null : wayAt(net, id);
    if (way) ways.push(way);
  }
}

/** The ground kept before each outer node that no street leaves outward. */
export function keepOpen(net: Network, ways: readonly WayOut[]): Tile[] {
  const { nodes } = net.graph, out: Tile[] = [], ends = new Set(ways.map((w) => w.node));
  nodes.forEach((n, i) => {
    if (!i || ends.has(i) || n.links.some((j) => ends.has(j))) return;
    const free = starPoints(n.x, n.y, 0, LENGTH, TRIED).filter((p) => net.opens(i, p, WAY_LINKS)).sort((p, q) => between(p.alpha, angle(net.middle, n)) - between(q.alpha, angle(net.middle, n)));
    for (const p of free) {
      const corridor = beyond(net, n, p.alpha);
      if (corridor) return out.push(...corridor);
    }
  });
  return out;
}
