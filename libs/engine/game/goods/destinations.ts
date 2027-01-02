/**
 * Where goods can go from a building: a reserve with room that takes them, or a workshop (or school) that lacks them;
 * and how much room the reserves have left.
 */
import { ageWhy, roomFor as storeRoom, takes } from "./stacks.ts";
import type { Ctx } from "../ctx.ts";
import { carriers } from "../conf.ts";
import { kindAmong, placedOf } from "../kinds.ts";
import { buildOf } from "../rules/lookup.ts";
import { addTo, depotRoom } from "./piles.ts";
import { takesOf } from "../research/effects.ts";
import { inCapOf } from "./workshopStock.ts";
import { distanceBetween, reachable } from "../roads/links.ts";
import { promisedBy } from "../carriers/promised.ts";
import { fullWhy, why } from "../people/walking.ts";
import { feedOf, isDepot, isFeed, stocked } from "./carried.ts";
import { groupOf, storesFor } from "../carriers/homeStore.ts";
import { ageWorkOf } from "../rules/ageBands.ts";
import type { Citizen, Placed, Stack } from "../types.ts";

/**
 * The output the carriers take next: of a table part, the first product that has somewhere to go. With `ageWork`, only
 * one his storages take (none: undefined).
 */
export function nextOutput(c: Ctx, self: Citizen, p: Placed): Stack | undefined {
  if (ageWorkOf(c.rules) && groupOf(c, self)) return p.store.find((st) => bestStoreDepot(c, self, p.id, st.id));
  return (buildOf(c.rules, p.build)?.tableOf ? p.store.find((st) => bestStoreDepot(c, self, p.id, st.id)) : undefined) ?? p.store[0];
}

/**
 * The room that the linked reserves taking `item` have, less what carriers already hold on their way to a
 * reserve and what the other carriers going to collect a workshop's output will bring.
 */
export function roomLeft(c: Ctx, self: Citizen, item: string | undefined, from: number): number {
  const group = groupOf(c, self);
  let room = 0;
  for (const d of storesFor(c, self, from, item)) if (isDepot(c, d) && (item === undefined || takes(c.rules, d, item))) room += freeRoom(c, self, d, item);
  for (const z of carriers(c.s)) {
    if (z === self || !z.trip || z.carry) continue;
    // with `ageWork`: only those of his storages, and those going to a heap too
    const heap = !!group && z.trip.source === z.trip.work && z.trip.item === null;
    if ((z.trip.source !== null && !heap) || (group && groupOf(c, z) !== group)) continue;
    const w = placedOf(c.s, z.trip.work);
    const next = w && (heap ? w.by?.[0] : nextOutput(c, self, w));
    if (next && next.id === item) room -= Math.min(next.n, takesOf(c.s, c.rules, z, z.job === null ? undefined : placedOf(c.s, z.job)));
  }
  return room;
}

/** The room of a reserve (for `item`), less what carriers on their way to it already hold. */
export function freeRoom(c: Ctx, self: Citizen, d: Placed, item?: string): number {
  const coming = [...promisedBy(c, self).stores.get(d.id) ?? []].map(([id, n]) => ({ id, n }));
  if (self.phase === "toStore" && self.depot === d.id && self.carry) coming.push(self.carry);
  const sum = (list: { n: number }[]) => list.reduce((n, x) => n + x.n, 0);
  const room = depotRoom(d, buildOf(c.rules, d.build)) - sum(coming);
  if (item === undefined) return room;
  // what is on its way takes the places of its age
  const store = d.store.map((x) => ({ ...x }));
  for (const x of coming) addTo(store, x.id, x.n);
  return Math.min(room, storeRoom(c.rules, coming.length ? { ...d, store } : d, item));
}

/** The reserve with room that a path links to `from`, nearest first (the older one on a tie). `any`: the first one found will do. */
export function bestStoreDepot(c: Ctx, self: Citizen, from: number, item?: string, any = false): Placed | null {
  let best: Placed | null = null;
  let bestLen = Infinity;
  for (const d of storesFor(c, self, from, item)) {
    if (!isDepot(c, d)) continue;
    const len = distanceBetween(c, from, d.id);
    // its room is long to count: only when it would be taken
    if (len >= bestLen || (item !== undefined && !takes(c.rules, d, item)) || freeRoom(c, self, d, item) <= 0) continue;
    best = d;
    bestLen = len;
    if (any) break;
  }
  return best;
}

/** Why nothing takes `item` from `from`: no reserve linked, the linked ones are set to take other things, or they are full. */
export function noStoreWhy(c: Ctx, from: number, item: string, self?: Citizen) {
  const linked = (self ? storesFor(c, self, from, item) : kindAmong(c.s, c.rules, reachable(c, from), "depot")).filter((d) => isDepot(c, d));
  if (linked.length && linked.every((d) => !takes(c.rules, d, item))) return ageWhy(c.rules, linked, item) ?? why("nowhere_to_store");
  // the reserves that take it are linked but have no room left: say so (it is not a path problem)
  const taking = linked.find((d) => takes(c.rules, d, item));
  return taking ? fullWhy(c.rules, taking, item) : why("no_path_reserve");
}

/**
 * The direct chain: a workshop (or a school) linked to `work` that needs `n` pieces of `item` (in the hands, or about
 * to be collected) and has room for them, the nearest first. Only one that lacks it: less than two batches in its input.
 */
export function consumerOf(c: Ctx, cit: Citizen, work: Placed, item: string, n: number): Placed | null {
  let best: Placed | null = null;
  let bestLen = Infinity;
  const near = reachable(c, work.id);
  for (const p of kindAmong(c.s, c.rules, near, "fed")) {
    if (p.id === work.id || !isFeed(c, p)) continue;
    const f = feedOf(c, p);
    const need = f?.in.find((x) => x.id === item);
    if (!f || !need) continue;
    const have = stocked(c, p, item, cit);
    if (have >= need.n * 2 || have + Math.min(n, 1) > inCapOf(c.s, c.rules, p, item, f)) continue;
    const len = distanceBetween(c, work.id, p.id);
    if (len < bestLen) {
      best = p;
      bestLen = len;
    }
  }
  return best;
}
