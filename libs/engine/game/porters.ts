/**
 * The carriers of a relay. Each one loops between the reserves and the workshops:
 *
 *   wait -> toSource -> handle (load) -> toWork -> handle (unload, take what was made)
 *        -> toStore -> handle (drop) -> [next trip, loaded again if the reserve is the same]
 *
 * So a trip reserve -> workshop -> reserve carries something on both legs. The choice of the
 * trip is simple and the same every time:
 *   1. a workshop whose output is full is emptied first (it is stopped);
 *   2. else the workshop that is the most short of an input is fed (the lowest stock compared
 *      with what a batch needs; the older building first on a tie), from the nearest reserve that
 *      holds the item;
 *   3. else a workshop with a load of finished pieces is emptied.
 * A carrier takes the load of the `carry` rule (the hotte, the wheelbarrow make it bigger).
 * Everything goes along the path tiles: no path, no trip.
 */
import type { Ctx } from "./ctx.ts";
import { accepts, isOff, keptOf, priorityOf, recordTrip } from "./conf.ts";
import { buildOf, unlockOf } from "./rules.ts";
import { outputRoom } from "./workshops.ts";
import { shouldMove } from "./jobs.ts";
import {
  addTo,
  amountOf,
  carryOf,
  depotRoom,
  distanceBetween,
  goTo,
  placedOf,
  RETRY,
  release,
  routeBetween,
  stockTotal,
  takeFrom,
  walk,
  why,
} from "./walking.ts";
import type { Citizen, Placed, Stack, Trip } from "./types.ts";

const isDepot = (c: Ctx, p: Placed) => p.built && buildOf(c.rules, p.build)?.role === "depot";
// a building that is switched off is forgotten by the carriers
const isWorkshop = (c: Ctx, p: Placed) => p.built && !isOff(p) && !!buildOf(c.rules, p.build)?.workshop;
const isSchool = (c: Ctx, p: Placed) => p.built && !isOff(p) && !!buildOf(c.rules, p.build)?.school;
/** A building the carriers feed: a workshop, or a school. */
const isFeed = (c: Ctx, p: Placed) => isWorkshop(c, p) || isSchool(c, p);

/**
 * What a building takes at its input: a workshop, its inputs; a school, one vial of each colour the
 * research in progress still needs (nothing when no research runs).
 */
function feedOf(c: Ctx, p: Placed): { in: Stack[]; inCap: number } | null {
  const def = buildOf(c.rules, p.build);
  if (def?.workshop) return { in: def.workshop.in, inCap: def.workshop.inCap };
  if (!def?.school) return null;
  const r = c.s.research;
  const u = r && unlockOf(c.rules, r.unlock);
  if (!r || !u) return { in: [], inCap: def.school.inCap };
  return { in: u.cost.filter((st) => (r.fed[st.id] ?? 0) < st.n).map((st) => ({ id: st.id, n: 1 })), inCap: def.school.inCap };
}

/** One step of a carrier. */
export function stepPorter(c: Ctx, cit: Citizen, dt: number) {
  const relay = cit.job === null ? undefined : placedOf(c.s, cit.job);
  if (!relay || buildOf(c.rules, relay.build)?.role !== "relay" || isOff(relay)) return release(c, cit);
  // the building it stands at went away: back to the relay
  if (cit.at !== undefined && cit.at !== null && !placedOf(c.s, cit.at)) cit.at = relay.id;
  switch (cit.phase) {
    case "wait": {
      cit.timer += dt;
      if (cit.timer < RETRY) return;
      cit.timer = 0;
      return plan(c, cit);
    }
    case "toSource":
    case "toWork":
    case "toStore": {
      if (!walk(c, cit, dt)) return;
      // it stands at the building it walked to
      if (cit.phase === "toSource") cit.at = cit.trip?.source ?? relay.id;
      else if (cit.phase === "toWork") cit.at = cit.trip?.work ?? relay.id;
      else cit.at = cit.depot ?? relay.id;
      cit.phase = "handle";
      cit.timer = 0;
      return;
    }
    case "handle": {
      cit.timer += dt;
      if (cit.timer < c.rules.settings.dropSeconds) return;
      const here = cit.at === undefined || cit.at === null ? undefined : placedOf(c.s, cit.at);
      if (!here) return backToWait(cit, relay.id);
      if (isDepot(c, here)) return atDepot(c, cit, here);
      if (isFeed(c, here)) return atWorkshop(c, cit, here);
      return backToWait(cit, relay.id);
    }
  }
}

function backToWait(cit: Citizen, at: number) {
  cit.phase = "wait";
  cit.at = at;
  cit.timer = RETRY; // look for a trip at once
  delete cit.trip;
}

// ---------- at a reserve ----------

function atDepot(c: Ctx, cit: Citizen, depot: Placed) {
  const set = c.rules.settings;
  const def = buildOf(c.rules, depot.build)!;
  const carry = cit.carry;
  if (carry) {
    const put = Math.min(depotRoom(depot, def), carry.n);
    if (put <= 0) {
      cit.why = why("depot_full", { build: def.name });
      cit.timer = set.dropSeconds - RETRY; // look again in a second
      return;
    }
    addTo(depot.store, carry.id, put);
    recordTrip(c.s, cit.job!, put);
    c.events.push({ type: "stored", id: cit.id, depot: depot.id, item: carry.id, n: put });
    carry.n -= put;
    if (carry.n > 0) {
      cit.why = why("depot_full", { build: def.name });
      cit.timer = set.dropSeconds - RETRY;
      return;
    }
    cit.carry = null;
  }
  cit.why = null;
  delete cit.trip;
  plan(c, cit);
}

// ---------- at a workshop ----------

function atWorkshop(c: Ctx, cit: Citizen, work: Placed) {
  const set = c.rules.settings;
  const w = feedOf(c, work)!;
  const carry = cit.carry;
  if (carry) {
    // unload: the input stock of this item takes what fits
    const isInput = w.in.some((x) => x.id === carry.id);
    const put = isInput ? Math.min(carry.n, Math.max(0, w.inCap - amountOf(work.input, carry.id))) : 0;
    if (put > 0) {
      addTo(work.input, carry.id, put);
      recordTrip(c.s, cit.job!, put);
      c.events.push({ type: "fed", id: cit.id, workshop: work.id, item: carry.id, n: put });
      carry.n -= put;
    }
    if (carry.n <= 0) cit.carry = null;
  }
  if (!cit.carry && work.store.length) {
    // take what the workshop made: one kind, up to a load
    const st = work.store[0];
    const n = Math.min(st.n, carryOf(c.s, c.rules));
    takeFrom(work.store, st.id, n);
    cit.carry = { id: st.id, n };
  }
  delete cit.trip;
  if (cit.carry) {
    // the direct chain: what a workshop made goes straight to a linked workshop (or school) that lacks it, before any reserve
    const next = directConsumer(c, cit, work);
    if (next && go(c, cit, "toWork", work.id, next.id)) {
      cit.trip = { work: next.id, source: work.id, item: cit.carry.id };
      cit.why = null;
      return;
    }
    const depot = bestStoreDepot(c, work.id, cit.at ?? work.id, cit.carry.id);
    if (!depot) {
      cit.why = noStoreWhy(c, work.id, cit.carry.id);
      cit.timer = set.dropSeconds - RETRY; // look again in a second
      return;
    }
    cit.depot = depot.id;
    cit.why = null;
    return go(c, cit, "toStore", work.id, depot.id);
  }
  cit.why = null;
  plan(c, cit);
}

/** The reserve with room that a path links to `from`, nearest first (the older one on a tie). */
function bestStoreDepot(c: Ctx, from: number, _at: number, item?: string): Placed | null {
  let best: Placed | null = null;
  let bestLen = Infinity;
  for (const d of c.s.placed) {
    if (!isDepot(c, d) || depotRoom(d, buildOf(c.rules, d.build)) <= 0) continue;
    if (item !== undefined && !accepts(d, item)) continue; // a reserve set to take other things only
    const len = distanceBetween(c, from, d.id);
    if (len < bestLen) {
      best = d;
      bestLen = len;
    }
  }
  return best;
}

/** Why nothing takes `item` from `from`: no reserve linked, the linked ones are set to take other things, or they are full. */
function noStoreWhy(c: Ctx, from: number, item: string) {
  const linked = c.s.placed.filter((d) => isDepot(c, d) && distanceBetween(c, from, d.id) !== Infinity);
  if (linked.length && linked.every((d) => !accepts(d, item))) return why("nowhere_to_store");
  // the reserves that take it are linked but have no room left: say so (it is not a path problem)
  const taking = linked.find((d) => accepts(d, item));
  return taking ? why("depot_full", { build: buildOf(c.rules, taking.build)?.name ?? "" }) : why("no_path_reserve");
}

/**
 * The direct chain: a workshop (or a school) linked to `work` that needs what the carrier holds and
 * has room for it, the nearest first. Only one that lacks it: less than two batches in its input.
 */
function directConsumer(c: Ctx, cit: Citizen, work: Placed): Placed | null {
  const carry = cit.carry;
  if (!carry) return null;
  let best: Placed | null = null;
  let bestLen = Infinity;
  for (const p of c.s.placed) {
    if (p.id === work.id || !isFeed(c, p)) continue;
    const f = feedOf(c, p);
    const need = f?.in.find((x) => x.id === carry.id);
    if (!f || !need) continue;
    const have = stocked(c, p, carry.id, cit);
    if (have >= need.n * 2 || have + Math.min(carry.n, 1) > f.inCap) continue;
    const len = distanceBetween(c, work.id, p.id);
    if (len < bestLen) {
      best = p;
      bestLen = len;
    }
  }
  return best;
}

// ---------- the choice of the next trip ----------

/** Walks from the building the carrier stands at to another one. False: no path. */
function go(c: Ctx, cit: Citizen, phase: Citizen["phase"], from: number, to: number): boolean {
  const r = routeBetween(c, from, to);
  if (!r) return false;
  goTo(cit, phase, r);
  return true;
}

/**
 * What the workshop has of `item` at its input, plus what other carriers are already bringing
 * (so two carriers do not take the same trip). A carrier on its way to load counts for a full load.
 */
function stocked(c: Ctx, p: Placed, item: string, self: Citizen): number {
  let n = amountOf(p.input, item);
  for (const z of c.s.citizens) {
    if (z === self || z.trip?.work !== p.id || z.trip.item !== item) continue;
    n += z.carry && z.carry.id === item ? z.carry.n : carryOf(c.s, c.rules);
  }
  return n;
}

/** How full of inputs a workshop is, in batches: 0 = nothing, 1 = one batch ready... */
function stockRatio(c: Ctx, w: { in: Stack[] }, p: Placed, self: Citizen): number {
  return w.in.length ? Math.min(...w.in.map((need) => stocked(c, p, need.id, self) / need.n)) : Infinity;
}

/** Chooses a trip from where the carrier stands, and starts it. Nothing to carry: it waits. */
function plan(c: Ctx, cit: Citizen) {
  if (cit.quit && !cit.carry) return release(c, cit); // the crew was cut: leaves once its hands are empty
  const relayId = cit.job!;
  const at = cit.at ?? relayId;
  // something still in the hands (a path was cut, a reserve was full): put it in a reserve first
  if (cit.carry) {
    const depot = bestStoreDepot(c, at, at, cit.carry.id);
    if (depot && go(c, cit, "toStore", at, depot.id)) {
      cit.depot = depot.id;
      return;
    }
    cit.why = noStoreWhy(c, at, cit.carry.id);
    return waitHere(cit, at);
  }
  const carry = carryOf(c.s, c.rules);
  // the buildings set to priority 2 come first, then 1, then 0
  const byPriority = (a: Placed, b: Placed) => priorityOf(b) - priorityOf(a);
  const works = c.s.placed.filter((p) => isWorkshop(c, p)).sort(byPriority);
  // 1. a workshop that is stopped by its full output
  for (const p of works) {
    const w = buildOf(c.rules, p.build)!.workshop!;
    if (outputRoom(p, w) || !p.store.length) continue;
    if (startCollect(c, cit, at, p)) return;
  }
  // 2. the workshop (or school) most short of an input, fed from the nearest reserve that has it
  // (or from a school that has more of it than this one: the schools feed each other)
  const feeds = c.s.placed.filter((p) => isFeed(c, p));
  const order = [...feeds].sort((a, b) => {
    const ra = stockRatio(c, feedOf(c, a)!, a, cit);
    const rb = stockRatio(c, feedOf(c, b)!, b, cit);
    return priorityOf(b) - priorityOf(a) || ra - rb || a.id - b.id;
  });
  for (const p of order) {
    const w = feedOf(c, p)!;
    const items = [...w.in].sort((a, b) => stocked(c, p, a.id, cit) / a.n - stocked(c, p, b.id, cit) / b.n);
    for (const need of items) {
      const room = w.inCap - stocked(c, p, need.id, cit);
      if (room < Math.min(carry, need.n)) continue;
      let src: Placed | null = null;
      let srcLen = Infinity;
      for (const d of c.s.placed) {
        const fromSchool = isSchool(c, d) && d.id !== p.id && amountOf(d.input, need.id) >= stocked(c, p, need.id, cit) + 2;
        // a reserve gives only what is above its `keep` for this item
        if (!(isDepot(c, d) && amountOf(d.store, need.id) - keptOf(d, need.id) > 0) && !fromSchool) continue;
        const toWork = distanceBetween(c, d.id, p.id);
        if (toWork === Infinity) continue;
        const len = distanceBetween(c, at, d.id) + toWork;
        if (len < srcLen) {
          src = d;
          srcLen = len;
        }
      }
      if (!src) continue;
      const trip: Trip = { work: p.id, source: src.id, item: need.id };
      cit.trip = trip;
      cit.why = null;
      if (src.id === at) return load(c, cit, src);
      if (go(c, cit, "toSource", at, src.id)) return;
      delete cit.trip;
    }
  }
  // 3. a workshop with a load of finished pieces
  for (const p of works) {
    const w = buildOf(c.rules, p.build)!.workshop!;
    if (stockTotal(p) >= Math.min(carry, w.outCap) && startCollect(c, cit, at, p)) return;
  }
  cit.why = why("nothing_to_carry");
  waitHere(cit, at);
  if (shouldMove(c, cit)) release(c, cit); // the second carrier is needed elsewhere
}

function waitHere(cit: Citizen, at: number) {
  cit.phase = "wait";
  cit.at = at;
  cit.timer = 0;
  delete cit.trip;
}

/** A trip with nothing to load: go to the workshop and bring what it made to a reserve. */
function startCollect(c: Ctx, cit: Citizen, at: number, work: Placed): boolean {
  // (a workshop's output goes straight to a workshop that lacks it, or to a reserve that takes it)
  const made = work.store[0]?.id;
  if (!bestStoreDepot(c, work.id, at, made)) {
    const lacks = work.store.length && c.s.placed.some((p) => p.id !== work.id && isFeed(c, p) && feedOf(c, p)?.in.some((x) => x.id === made));
    if (!lacks) return false;
  }
  cit.trip = { work: work.id, source: null, item: null };
  if (at === work.id) {
    cit.phase = "handle";
    cit.timer = 0;
    cit.why = null;
    return true;
  }
  if (!go(c, cit, "toWork", at, work.id)) {
    delete cit.trip;
    return false;
  }
  cit.why = null;
  return true;
}

/** At the reserve (or the school) of the trip: takes a load of the item and walks to the workshop (or school). */
function load(c: Ctx, cit: Citizen, depot: Placed) {
  const trip = cit.trip!;
  const work = placedOf(c.s, trip.work);
  const w = work && feedOf(c, work);
  if (!work || !w || trip.item === null) return waitHere(cit, depot.id);
  const room = w.inCap - stocked(c, work, trip.item, cit);
  // a school gives only half of what it has more than the other one: they end up level
  const list = isSchool(c, depot) ? depot.input : depot.store;
  const have = isSchool(c, depot)
    ? Math.floor((amountOf(list, trip.item) - stocked(c, work, trip.item, cit)) / 2)
    : amountOf(list, trip.item) - keptOf(depot, trip.item);
  const n = Math.min(carryOf(c.s, c.rules), room, have);
  if (n <= 0 || !routeBetween(c, depot.id, work.id)) return waitHere(cit, depot.id);
  takeFrom(list, trip.item, n);
  cit.carry = { id: trip.item, n };
  go(c, cit, "toWork", depot.id, work.id);
}
