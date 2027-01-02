/**
 * The junctions with the patches of resources, which the mayor decides before all other streets: for what the age needs
 * and has no source of, the best patch, a road of several sections to it that is part of the city from then on, and a
 * quarter of resources at its end. One road may serve several patches: each choice counts the streets laid by those
 * before. The reason of each is given, for the page to say. Pure.
 */
import { type Camp, campAt, type CampSizes } from "./camps.ts";
import { Field } from "./field.ts";
import { HUB_LINKS, LENGTH, type Network, WAY_LINKS } from "./network.ts";
import type { Need, Patch, Patches } from "./patches.ts";
import { far, type Tile } from "./tiles.ts";

/** What a rich patch is worth, in tiles of road; the pieces of ore, and the times what a post asks, that make one. */
const RICH = 30, PIECES = 4000, TIMES = 4;
/** What each other patch near the road is worth, how near, and how many of the best are compared so. */
const SHARED = 18, ASIDE = 14, COMPARED = 4;
/** A tile between the town hall and the patch: the carriers walk it for ever. */
const CARRY = 0.35;
/** How much the pylon counts. */
const PULL = 0.7;
/** A patch this near the streets needs no road of its own. */
const NEAR = 14;
/** Beyond this the workers live at the patch. */
const HOMES = 60;

export interface PatchPlan {
  patches: Patches;
  /** The present age: what the later ones need is only kept free. */
  age: number;
  /** What the city has a source of already (`Need.key`). */
  sources: ReadonlySet<string>;
  sizes: CampSizes;
}

/** Why this patch: the only one, the nearest, the richest of the near ones, on the way to others, on the side of the pylon. */
export type RoadWhy = "only" | "nearest" | "richer" | "shared" | "pylon";

export interface Road {
  patch: Patch;
  why: RoadWhy;
  /** Tiles of new road, levels climbed, bridges, other patches known for the same thing. */
  long: number;
  climbs: number;
  bridges: number;
  others: number;
  /** Tiles from the town hall, in a straight line. */
  away: number;
  /** The other needs with a patch near its line. */
  shares: string[];
  camp: Camp;
}

export interface Lack {
  key: string;
  /** No patch the player knows, or none a street can reach with room for its quarter. */
  why: "none_known" | "no_way";
}

interface Choice {
  patch: Patch;
  at: Tile;
  cost: number;
  rich: number;
  /** What its place costs besides the road: the distance to the town hall, and the pylon. */
  pull: number;
  pylon: number;
  shares: string[];
}
const valueOf = (c: Choice) => c.cost - c.rich + c.pull - SHARED * c.shares.length;

/** The place on a line at `share` of its length. */
function along(line: readonly Tile[], share: number): Tile {
  let left = share * line.reduce((n, t, i) => n + (i ? far(t, line[i - 1]) : 0), 0);
  for (let i = 1; i < line.length; i++) {
    const d = far(line[i], line[i - 1]);
    if (left <= d) return { x: Math.round(line[i - 1].x + (line[i].x - line[i - 1].x) * left / d), y: Math.round(line[i - 1].y + (line[i].y - line[i - 1].y) * left / d) };
    left -= d;
  }
  return line[line.length - 1];
}

/** A road with no way is tried again in this many more sections, at most. */
const SHORTER = 2;

/** Lays the sections of a road along `line`, each to a good flat place near it; the last node, or -1: no way, nothing is laid. */
function lay(net: Network, root: number, line: readonly Tile[], road: number): number {
  const long = line.reduce((n, t, i) => n + far(t, i ? line[i - 1] : net.graph.nodes[root]), 0), n = Math.max(1, Math.round(long / LENGTH));
  for (let more = 0; more <= SHORTER && (!more || long / (n + more) > LENGTH / 3); more++) {
    const end = layIn(net, root, line, road, n + more);
    if (end >= 0) return end;
  }
  return -1;
}

function layIn(net: Network, root: number, line: readonly Tile[], road: number, n: number): number {
  const { nodes } = net.graph, first = nodes.length, before = net.streets.length;
  let from = root;
  for (let k = 1; k <= n; k++) {
    const want = along([nodes[root], ...line], k / n), here = nodes[from];
    const good = k < n ? net.land.spot(want, net.land.soft(Math.round(here.x), Math.round(here.y))) : null;
    const id = [good, want].reduce((id, t) => id >= 0 || !t || !net.opens(from, t, WAY_LINKS) ? id : net.sprout(from, t, true), -1);
    if (id < 0) {
      net.remove(new Set(nodes.flatMap((_, i) => i >= first ? [i] : [])));
      return -1;
    }
    from = id;
  }
  for (const s of net.streets.slice(before)) s.road = road;
  return from;
}

export function layRoads(net: Network, { patches, age, sources, sizes }: PatchPlan, worth: (t: Tile) => number): { roads: Road[]; lacks: Lack[] } {
  const roads: Road[] = [], lacks: Lack[] = [], reach = patches.ask.reach, bad = new Set<Patch>();
  let left = patches.ask.needs.filter((n) => n.age <= age && !sources.has(n.key));
  for (const t of patches.ore) net.land.hold(t.x, t.y);
  const { nodes } = net.graph, shut = new Set<string>();
  const of = (need: Need) => patches.list.filter((p) => p.need === need && !bad.has(p));
  const pull = (t: Tile) => PULL * (worth(t) - far(t, net.centre));
  const fieldOf = () => new Field(net, nodes.flatMap((n, i) => n.links.length < (i ? WAY_LINKS : HUB_LINKS) && !shut.has(keyAt(n)) ? [i] : []), reach);

  let field = fieldOf();
  while (left.length) {
    // the best patch for each need, the shared roads counted for the first few only
    let best: { need: Need; list: Choice[] } | undefined;
    const lists = left.map((need) => {
      const list = of(need).flatMap((patch): Choice[] => {
        const goal = patch.ore ? field.goal(patch, patch.r + 2, patch.r + 10) : field.goal(patch, 0, 7);
        return goal ? [{ patch, ...goal, rich: RICH * Math.min(1, patch.ore ? patch.rich / PIECES : patch.rich / (TIMES * need.n)), pylon: pull(patch), pull: pull(patch) + CARRY * worth(patch), shares: [] }] : [];
      }).sort((a, b) => valueOf(a) - valueOf(b))
        .slice(0, COMPARED);
      return { need, list };
    });
    // what is beside a street already needs no road to be shared
    const apart = lists.filter((l) => l.list.length && l.list.every((c) => c.cost > NEAR)).map((l) => l.need);
    for (const { need, list } of lists) {
      if (!list.length) {
        lacks.push({ key: need.key, why: patches.list.some((p) => p.need === need) ? "no_way" : "none_known" });
        continue;
      }
      for (const c of list) {
        const line = [...field.way(c.at).line, c.patch];
        c.shares = apart.filter((o) => o !== need && of(o).some((p) => line.some((t) => far(t, p) <= ASIDE))).map((o) => o.key);
      }
      list.sort((a, b) => valueOf(a) - valueOf(b));
      if (!best || valueOf(list[0]) < valueOf(best.list[0])) best = { need, list };
    }
    left = left.filter((n) => !lacks.some((l) => l.key === n.key));
    if (!best) break;
    const [c] = best.list, { patch } = c, { root, line } = field.way(c.at), before = net.streets.length, own = c.cost > NEAR;
    const end = own ? lay(net, root, line, roads.length) : root;
    if (end < 0) {
      // another way out of the city first, then another patch
      const k = keyAt(nodes[root]);
      if (shut.has(k) || shut.size > 6) bad.add(patch);
      else shut.add(k);
      field = fieldOf();
      continue;
    }
    const first = nodes.length - (net.streets.length - before), camp = campAt(net, patches, patch, own ? nodes[end] : c.at, left, sizes, patch.ore || far(patch, net.centre) > HOMES);
    if (!camp) {
      bad.add(patch);
      if (own) net.remove(new Set(nodes.flatMap((_, i) => i >= first ? [i] : [])));
      field = fieldOf();
      continue;
    }
    if (own) net.ends.add(end);
    shut.clear();
    roads.push({ patch, why: reason(best.list), ...measure(net, before), others: patches.list.filter((p) => p.need === best!.need).length - 1, away: Math.round(far(patch, net.centre)), shares: c.shares, camp });
    left = left.filter((n) => !camp.serves.includes(n.key));
    field = fieldOf();
  }
  return { roads, lacks };
}
const keyAt = (t: Tile) => `${t.x},${t.y}`;

/** What made the first of the list the best: the thing without which another one would be. */
function reason(list: readonly Choice[]): RoadWhy {
  if (list.length < 2) return "only";
  const c = list[0], first = (value: (c: Choice) => number) => list.every((o) => value(c) <= value(o));
  if (first((o) => o.cost)) return "nearest";
  if (!first((o) => valueOf(o) - o.pylon)) return "pylon";
  return first((o) => valueOf(o) + SHARED * o.shares.length) ? "richer" : "shared";
}

/** The new streets from number `first` on: their tiles, the levels they climb, their bridges. */
function measure(net: Network, first: number): { long: number; climbs: number; bridges: number } {
  let long = 0, climbs = 0, bridges = 0;
  for (const { line } of net.streets.slice(first)) line.forEach((t, i) => {
    const was = line[i - 1], wet = net.land.water(t.x, t.y);
    long++;
    if (was && !wet) climbs += Math.abs(net.land.level(t.x, t.y) - net.land.level(was.x, was.y));
    if (was && wet && !net.land.water(was.x, was.y)) bridges++;
  });
  return { long, climbs, bridges };
}
