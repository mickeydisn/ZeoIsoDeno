/**
 * The streets of a city that grows round its town hall. The streets that stand are read first (read.ts); the plan goes on
 * from them, or from the place round the town hall when there is none. The roads to the patches of resources come first
 * (roads.ts): they are the main ways, and the city grows along them (grow.ts), open to the outside (ways.ts). Nothing here
 * changes the map: who follows the plan lays its streets with the rules. The same map, seed, centre, pylon and patches
 * give the same plan. Pure.
 */
import { close, gather, grow, shorten } from "./grow.ts";
import { doubledEnds, spurs } from "./mend.ts";
import { ARMS, LENGTH, Network, type PlannedStreet } from "./network.ts";
import type { StreetGraph } from "./read.ts";
import { type Lack, layRoads, type PatchPlan, type Road } from "./roads.ts";
import { widening } from "./route.ts";
import { far, keyOf, middleOf, type StreetGround, type Tile, tileOf } from "./tiles.ts";
import { keepOpen, leadOut, tidy, type WayOut, waysOf } from "./ways.ts";

export { ARMS };
/** How strongly the pylon pulls: its share of the distance that is counted. */
const PULL = 0.65;
/** The nodes of the roads this near the centre (streets) are nodes of the city: that many fewer are added. */
const CITY = 2.5;

export interface StreetAsk {
  seed: number;
  /** The tiles of the town hall, which is the centre. */
  hall: readonly Tile[];
  /** The pylon: the centre of gravity goes that way. */
  pull?: Tile;
  /** The streets that stand. */
  paths: ReadonlySet<string>;
  /** The tiles of each building that stands, the town hall apart. */
  buildings?: readonly (readonly Tile[])[];
  ground: StreetGround;
  /** New nodes wanted, at most; the streets that lead out come besides. */
  more: number;
  /** The patches of resources to join. */
  patches?: PatchPlan;
}

export interface StreetPlan {
  /** Every node, those that stand first; `edges` are the streets that stand. */
  graph: StreetGraph;
  /** How many nodes stand. */
  old: number;
  /** The place round the town hall: the tiles that lack. */
  place: Tile[];
  /** The new streets, in the order they are worth laying. */
  streets: PlannedStreet[];
  /** The junctions with the patches, each with its quarter of resources, the first to do first. */
  roads: Road[];
  /** What the age needs and cannot have yet. */
  lacks: Lack[];
  /** The ground of the patches: no city quarter there. */
  reserved: Tile[];
  ways: WayOut[];
  /** The ground kept free before the outer nodes with no way out yet. */
  kept: Tile[];
  /** What makes the streets that stand two wide. */
  widen: Tile[];
  /** The short streets to the buildings that have none. */
  spurs: Tile[][];
  /** The doubled ends to take off. */
  drop: Tile[];
}

/** Where the city wants to be: the smaller, the better. */
export const gravity = (centre: Tile, pull?: Tile) => (t: Tile): number => pull ? (1 - PULL) * far(t, centre) + PULL * far(t, pull) : far(t, centre);

export function planStreets(asked: StreetAsk): StreetPlan {
  const drop = doubledEnds(asked.paths, [asked.hall, ...asked.buildings ?? []]), gone = new Set(drop.map((t) => keyOf(t.x, t.y)));
  const ask = drop.length ? { ...asked, paths: new Set([...asked.paths].filter((k) => !gone.has(k))) } : asked;
  const net = new Network(ask), { land, centre, graph } = net;
  // not a tile round the town hall can take a street (nobody has seen that land yet)
  if (!graph.nodes.length) return { graph, old: 0, place: [], streets: [], roads: [], lacks: [], ways: [], reserved: [], kept: [], spurs: [], widen: [], drop };
  const worth = gravity(centre, ask.pull), how = { seed: ask.seed, worth };
  gather(net);
  shorten(net, 6);
  const before = graph.nodes.length, { roads, lacks } = ask.patches ? layRoads(net, ask.patches, worth) : { roads: [], lacks: [] };
  grow(net, how, Math.max(Math.ceil(ask.more * 0.6), ask.more - graph.nodes.slice(before).filter((n) => far(n, centre) < CITY * LENGTH).length));
  close(net, how);
  net.middle = middleOf(graph.nodes);
  tidy(net);
  leadOut(net);
  // a new way may have closed the ground before an older one
  tidy(net);
  const ways = waysOf(net), place = net.hub.filter((t) => !ask.paths.has(keyOf(t.x, t.y)));
  const stand = [...ask.paths].map(tileOf).sort((a, b) => far(a, centre) - far(b, centre) || a.x - b.x || a.y - b.y);
  // a bridge that stands is made two wide over the water, a street on dry ground
  const wet = stand.filter((t) => land.water(t.x, t.y)), dry = stand.filter((t) => !land.water(t.x, t.y));
  const widen = [...widening(net.laid, land.free, dry), ...widening(net.laid, (x, y) => land.water(x, y) || land.free(x, y), wet)];
  const reserved = [...ask.patches?.patches.ore ?? [], ...roads.flatMap((r) => r.camp.ground)];
  return { graph, old: net.old, place, streets: net.streets, roads, lacks, reserved, ways, kept: keepOpen(net, ways), spurs: spurs(ask.buildings ?? [], net.laid, land), widen, drop };
}
