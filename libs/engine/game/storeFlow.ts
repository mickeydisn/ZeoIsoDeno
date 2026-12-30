/**
 * The exchanges between storages (`conf.flow`): an importer ("in") fetches what it takes from the others, an
 * exporter ("out") sends what it holds to them; a storage with nothing said starts nothing. Goods only move up a
 * strict order (exporter, then normal, then importers by priority), so they never go round. Pure: tripChoice.ts
 * makes the trips.
 */
import { carriers, isOff, keptOf, priorityOf } from "./conf.ts";
import { capacityOf } from "./levels.ts";
import { ofKind } from "./kinds.ts";
import { buildOf } from "./rules.ts";
import { roomFor, STORE_STACK, takes } from "./stacks.ts";
import { loadFactor } from "./traffic.ts";
import { route } from "./graph.ts";
import { addTo, amountOf, depotRoom } from "./piles.ts";
import { type Promised, promisedBy } from "./promised.ts";
import { distanceBetween, routeBetween } from "./links.ts";
import { leftByTrain } from "./mono/pickup.ts";
import type { Ctx } from "./ctx.ts";
import type { Citizen, GameState, Placed, Rules } from "./types.ts";

export interface Exchange {
  source: Placed;
  dest: Placed;
  item: string;
  n: number;
}

const isStore = (c: Ctx, p: Placed) => p.built && !isOff(p) && buildOf(c.rules, p.build)?.role === "depot";

/** The place of a storage in the order the goods go up: exporter, normal, importers by priority. */
const rankOf = (p: Placed): number => p.conf?.flow === "out" ? 0 : p.conf?.flow === "in" ? 2 + priorityOf(p) : 1;

/** May goods be carried from `a` to `b`: one of them asks for it, and it goes up. */
const allowed = (a: Placed, b: Placed): boolean => a.id !== b.id && (a.conf?.flow === "out" || b.conf?.flow === "in") && rankOf(a) < rankOf(b);

/** How many of `item` may leave `p`: above its `keep`, less what others are going to fetch. */
const haveOf = (p: Promised, s: Placed, item: string) => amountOf(s.store, item) - keptOf(s, item) - (p.out.get(s.id)?.get(item) ?? 0);

/** How many more of `item` the storage takes, counting what is on its way (stacks and age of places too). */
function roomAt(c: Ctx, p: Promised, d: Placed, item: string): number {
  const coming = p.into.get(d.id);
  if (!coming?.size) return roomFor(c.rules, d, item);
  const store = d.store.map((x) => ({ ...x }));
  for (const [id, n] of coming) addTo(store, id, n);
  return roomFor(c.rules, { ...d, store }, item);
}

/** The pieces one trip would take (`full`: a whole load, or all the room there is); null: no trip. */
function amountFor(c: Ctx, p: Promised, load: number, source: Placed, dest: Placed, item: string): { n: number; full: boolean } | null {
  if (!allowed(source, dest) || !takes(c.rules, dest, item)) return null;
  const have = leftByTrain(c, source, dest.id, item, haveOf(p, source, item));
  if (have <= 0) return null;
  const room = roomAt(c, p, dest, item);
  if (room <= 0 || distanceBetween(c, source.id, dest.id) === Infinity) return null;
  const way = routeBetween(c, source.id, dest.id);
  if (!way) return null;
  const most = Math.min(Math.floor(load * loadFactor(c.s, c.rules, way)), room), n = Math.min(most, have);
  const full = n >= most;
  // a small rest waits while more is on its way here: no string of tiny trips
  if (n <= 0 || (!full && (p.arriving.get(source.id)?.get(item) ?? 0) > 0)) return null;
  return { n, full };
}

/** The same, checked when the carrier stands at the source: what it may load now (0: the trip is off). */
export function loadNow(c: Ctx, cit: Citizen, load: number, source: Placed, dest: Placed, item: string): number {
  if (!isStore(c, source) || !isStore(c, dest)) return 0;
  return amountFor(c, promisedBy(c, cit), load, source, dest, item)?.n ?? 0;
}

/** The priorities of the storages that ask for something, highest first; empty: nobody set a flow. */
export function exchangeLevels(c: Ctx): number[] {
  const levels = new Set<number>();
  for (const p of ofKind(c.s, c.rules, "depot")) if (p.conf?.flow && isStore(c, p)) levels.add(priorityOf(p));
  return [...levels].sort((a, b) => b - a);
}

const ORDERS = new WeakMap<Rules["items"], ReadonlyMap<string, number>>();
/** The place of each item in the rules. */
function itemOrder({ items }: Rules): ReadonlyMap<string, number> {
  let order = ORDERS.get(items);
  if (!order) ORDERS.set(items, order = new Map(items.map((x, i) => [x.id, i])));
  return order;
}

/** What one choice of a carrier looks at, prepared once. */
interface Choice {
  c: Ctx;
  promised: Promised;
  load: number;
  stores: Placed[];
  /** The storages with a place left. */
  open: Placed[];
  /** The place of an item in the rules. */
  index: (item: string) => number;
  /** The walk from where the carrier stands to a building. */
  reach: (p: Placed) => number;
}

/** Prepared once for one choice of a carrier; `at(level)`: the exchange of the storages of this priority. */
export function exchanges(c: Ctx, cit: Citizen, from: number, load: number): (level: number) => Exchange | null {
  const stores = ofKind(c.s, c.rules, "depot").filter((p) => isStore(c, p));
  const promised = promisedBy(c, cit);
  const index = (item: string) => itemOrder(c.rules).get(item) ?? c.rules.items.length;
  const reach = (p: Placed) => distanceBetween(c, from, p.id);
  // a storage with no place left is asked nothing about its items
  const open = stores.filter((p) => depotRoom(p, buildOf(c.rules, p.build)) > 0);
  const choice: Choice = { c, promised, load, stores, open, index, reach };
  // the importers first, then the exporters
  return (level) => importExchange(choice, level) ?? exportExchange(choice, level);
}

/** What the importers of this priority lack, the most short compared with its stacks first. */
function wantsOf({ c, promised, stores, open, index }: Choice, level: number) {
  const wants: { dest: Placed; item: string; fill: number }[] = [];
  for (const dest of open.filter((p) => p.conf?.flow === "in" && priorityOf(p) === level)) {
    const items = new Set(stores.filter((s) => allowed(s, dest)).flatMap((s) => s.store.map((x) => x.id)));
    for (const item of items) {
      const stacks = dest.conf?.stacks;
      const target = stacks ? (stacks[item] ?? 0) * STORE_STACK : capacityOf(buildOf(c.rules, dest.build), dest);
      if (!takes(c.rules, dest, item) || target <= 0 || roomAt(c, promised, dest, item) <= 0) continue; // no room: no search
      wants.push({ dest, item, fill: (amountOf(dest.store, item) + (promised.into.get(dest.id)?.get(item) ?? 0)) / target });
    }
  }
  return wants.sort((a, b) => a.fill - b.fill || a.dest.id - b.dest.id || index(a.item) - index(b.item));
}

/** The first thing an importer lacks that some storage can bring: a full load if one can, else the shortest way. */
function importExchange(choice: Choice, level: number): Exchange | null {
  const { c, promised, load, stores, reach } = choice;
  for (const { dest, item } of wantsOf(choice, level)) {
    let best: Exchange | null = null, bestFull = false, bestLen = Infinity;
    for (const source of stores) {
      const got = amountFor(c, promised, load, source, dest, item);
      if (!got) continue;
      const len = reach(source) + distanceBetween(c, source.id, dest.id);
      if (len === Infinity || (best && (bestFull && !got.full || bestFull === got.full && len >= bestLen))) continue;
      best = { source, dest, item, n: got.n };
      bestFull = got.full;
      bestLen = len;
    }
    if (best) return best;
  }
  return null;
}

/** What the exporters of this priority hold most of goes out: to the importers first, by priority, then the nearest. */
function exportExchange({ c, promised, load, stores, open, index, reach }: Choice, level: number): Exchange | null {
  const gives = stores.filter((p) => p.conf?.flow === "out" && priorityOf(p) === level && reach(p) !== Infinity)
    .flatMap((source) => source.store.map((x) => ({ source, item: x.id, have: haveOf(promised, source, x.id) })))
    .filter((x) => x.have > 0)
    .sort((a, b) => b.have - a.have || a.source.id - b.source.id || index(a.item) - index(b.item));
  const wantsIt = (p: Placed) => p.conf?.flow === "in" ? 1 : 0;
  for (const { source, item } of gives) {
    const dests = open.filter((d) => allowed(source, d) && roomAt(c, promised, d, item) > 0)
      .map((d) => ({ d, len: distanceBetween(c, source.id, d.id) }))
      .sort((a, b) => wantsIt(b.d) - wantsIt(a.d) || (wantsIt(a.d) ? priorityOf(b.d) - priorityOf(a.d) : 0) || a.len - b.len || a.d.id - b.d.id);
    for (const { d } of dests) {
      const got = amountFor(c, promised, load, source, d, item);
      if (got) return { source, dest: d, item, n: got.n };
    }
  }
  return null;
}

/** For the windows: does a relay with carriers have a path to this storage (without it nothing is exchanged). */
export function carriersReach(s: GameState, rules: Rules, p: Placed): boolean {
  const relays = new Set(carriers(s).flatMap((z) => z.job === null ? [] : [z.job]));
  return s.placed.some((r) => {
    const def = relays.has(r.id) && !isOff(r) ? buildOf(rules, r.build) : undefined;
    return !!def && (def.role === "relay" && !def.carry || !!def.robots) && !!route(s, r.id, p.id, rules);
  });
}

export const FLOW_TEXTS: Record<string, string> = {
  ui_flow: "Échanges",
  ui_flow_normal: "Normal",
  ui_flow_in: "Importer",
  ui_flow_out: "Exporter",
  ui_flow_normal_tip: "Ne demande rien, mais donne à une réserve qui importe et reçoit d'une réserve qui exporte.",
  ui_flow_in_tip: "Les porteurs vont chercher dans les autres réserves ce qu'elle accepte.",
  ui_flow_out_tip: "Les porteurs envoient ce qu'elle contient vers les autres réserves.",
  ui_flow_no_carrier: "Importer et exporter demandent un relais avec des porteurs, relié par un chemin.",
};
