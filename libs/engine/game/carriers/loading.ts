/**
 * The moves of a carrier that both the choice of a trip and the phases use: walking to a building, waiting, loading
 * at the start of a trip, taking a load back.
 */
import { takes } from "../goods/stacks.ts";
import type { Ctx } from "../ctx.ts";
import { keptOf } from "../conf.ts";
import { placedOf } from "../kinds.ts";
import { loadNow } from "../goods/storeFlow.ts";
import { loadFactor } from "../roads/traffic.ts";
import { amountOf, takeFrom } from "../goods/piles.ts";
import { routeBetween } from "../roads/links.ts";
import { leftByTrain } from "../mono/pickup.ts";
import { goTo } from "../people/walking.ts";
import { capLoad } from "../research/effects.ts";
import { backRoom, inCapOf } from "../goods/workshopStock.ts";
import { feedOf, isDepot, isHeap, isSchool, isWorkshop, loadOf, stocked } from "../goods/carried.ts";
import { freeRoom } from "../goods/destinations.ts";
import { ageWorkOf } from "../rules/ageBands.ts";
import type { Citizen, Placed } from "../types.ts";

/** Walks from the building the carrier stands at to another one. False: no path. */
export function go(c: Ctx, cit: Citizen, phase: Citizen["phase"], from: number, to: number): boolean {
  const r = routeBetween(c, from, to);
  if (!r) return false;
  goTo(c, cit, phase, r);
  return true;
}

export function waitHere(cit: Citizen, at: number) {
  cit.phase = "wait";
  cit.at = at;
  cit.timer = 0;
  delete cit.trip;
}

/** At the source of an exchange: takes the load, if the trip still makes sense, and walks to the other storage. */
export function loadStore(c: Ctx, cit: Citizen, source: Placed) {
  const { work, item } = cit.trip!;
  const dest = placedOf(c.s, work);
  const n = dest && item !== null ? loadNow(c, cit, loadOf(c, cit), source, dest, item) : 0;
  if (n <= 0 || !go(c, cit, "toStore", source.id, work)) return waitHere(cit, source.id);
  takeFrom(source.store, item!, n);
  cit.carry = { id: item!, n };
  cit.from = source.id;
  cit.depot = work;
  delete cit.trip;
}

/** At the reserve (or the school) of the trip: takes a load of the item and walks to the workshop (or school). */
export function load(c: Ctx, cit: Citizen, depot: Placed) {
  const trip = cit.trip!;
  const work = placedOf(c.s, trip.work);
  const w = work && feedOf(c, work);
  if (!work || !w || trip.item === null) return waitHere(cit, depot.id);
  // with `ageWork` a trip starts at a reserve (a save may hold an older one)
  if (ageWorkOf(c.rules) && !isDepot(c, depot)) return waitHere(cit, depot.id);
  const room = inCapOf(c.s, c.rules, work, trip.item, w) - stocked(c, work, trip.item, cit);
  // a school gives only half of what it has more than the other one: they end up level
  const list = isSchool(c, depot) ? depot.input : isHeap(c, depot, trip.item) ? depot.by! : depot.store;
  const have = isSchool(c, depot)
    ? Math.floor((amountOf(list, trip.item) - stocked(c, work, trip.item, cit)) / 2)
    : isHeap(c, depot, trip.item)
    ? amountOf(list, trip.item) - keptOf(depot, trip.item)
    : leftByTrain(c, depot, work.id, trip.item, amountOf(list, trip.item) - keptOf(depot, trip.item));
  const way = routeBetween(c, depot.id, work.id);
  const n = Math.min(capLoad(c.rules, loadOf(c, cit) * loadFactor(c.s, c.rules, way)), room, have);
  if (n <= 0 || !way) return waitHere(cit, depot.id);
  takeFrom(list, trip.item, n);
  cit.carry = { id: trip.item, n };
  cit.from = depot.id;
  go(c, cit, "toWork", depot.id, work.id);
}

/** Takes the load back to where it came from, if it fits there. True: on its way. */
export function goBack(c: Ctx, cit: Citizen, at: number): boolean {
  const carry = cit.carry;
  const from = cit.from === undefined ? undefined : placedOf(c.s, cit.from);
  if (!carry || !from || from.id === at) return false;
  if (isDepot(c, from) && takes(c.rules, from, carry.id) && freeRoom(c, cit, from, carry.id) > 0 && go(c, cit, "toStore", at, from.id)) {
    cit.depot = from.id;
    cit.why = null;
    delete cit.stuck;
    return true;
  }
  if (isWorkshop(c, from) && (backRoom(c.s, c.rules, from, carry.id) ?? 0) > 0 && go(c, cit, "toWork", at, from.id)) {
    cit.trip = { work: from.id, source: null, item: null };
    cit.why = null;
    delete cit.stuck;
    return true;
  }
  return false;
}
