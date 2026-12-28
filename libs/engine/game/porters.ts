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
 * Storages set to import or export are served by trips reserve -> reserve (storeFlow.ts), in the same order of
 * priority: at equal priority the workshops come first.
 * A carrier takes the load of the `carry` rule (the hotte, the wheelbarrow make it bigger).
 * Everything goes along the path tiles: no path, no trip.
 */
import { ageWhy, roomFor as storeRoom, takes } from "./stacks.ts";
import { growMissing } from "./growing.ts";
import { intakeOf, tableBuilds, tickedBuilds } from "./tableWork.ts";
import { haulIn } from "./herds.ts";
import type { Ctx, Others } from "./ctx.ts";
import { carriers, isOff, keptOf, priorityOf, recordTrip } from "./conf.ts";
import { buildOf, unlockOf } from "./rules.ts";
import { outputRoom } from "./workshops.ts";
import { beltDrains } from "./belts.ts";
import { exchangeLevels, type Exchange, exchanges, loadNow } from "./storeFlow.ts";
import { shouldMove } from "./jobs.ts";
import { loadFactor } from "./traffic.ts";
import {
  addTo,
  amountOf,
  carryOf,
  depotRoom,
  distanceBetween,
  fullWhy,
  goTo,
  placedOf,
  RETRY,
  release,
  returnRoom,
  routeBetween,
  stockTotal,
  reachable,
  reachableAround,
  takeFrom,
  walk,
  why,
} from "./walking.ts";
import type { Citizen, Placed, Stack, Trip } from "./types.ts";

const isDepot = (c: Ctx, p: Placed) => p.built && buildOf(c.rules, p.build)?.role === "depot";
// a building that is switched off gets nothing more, but what it made is still fetched (`isShop`)
const isShop = (c: Ctx, p: Placed) => p.built && !!buildOf(c.rules, p.build)?.workshop;
const isWorkshop = (c: Ctx, p: Placed) => p.built && !isOff(p) && !!buildOf(c.rules, p.build)?.workshop;
const isSchool = (c: Ctx, p: Placed) => p.built && !isOff(p) && !!buildOf(c.rules, p.build)?.school;
/** What this carrier takes at once: the `carry` rule, more beside a stocked stable. */
const loadOf = (c: Ctx, cit: Citizen) => Math.floor(carryOf(c.s, c.rules) * (cit.job === null ? 1 : haulIn(c, cit.job).load));

/** A workshop with a by-product heap of this item (switched off too: what lies there stays good to take). */
const isHeap = (c: Ctx, p: Placed, item: string) => isShop(c, p) && !!p.by && amountOf(p.by, item) > 0;
/** A building the carriers feed: a workshop, or a school. */
const isGenerator = (c: Ctx, p: Placed) => p.built && !isOff(p) && !!buildOf(c.rules, p.build)?.power?.fuel;
const isGrowing = (c: Ctx, p: Placed) => p.built && !isOff(p) && !!buildOf(c.rules, p.build)?.grows;
const isFeed = (c: Ctx, p: Placed) => isWorkshop(c, p) || isSchool(c, p) || isGenerator(c, p) || isGrowing(c, p);

/**
 * What a building takes at its input: a workshop, its inputs; a school, one vial of each colour the
 * research in progress still needs (nothing when no research runs).
 */
function feedOf(c: Ctx, p: Placed): { in: Stack[]; inCap: number; caps?: Record<string, number>; aux?: { item: string; n: number } } | null {
  const def = buildOf(c.rules, p.build);
  // a growing building takes what its order still lacks, no more
  if (def?.grows) {
    const want = growMissing(c.rules, p);
    return { in: want.map((st) => ({ id: st.id, n: 1 })), inCap: 0, caps: Object.fromEntries(want.map((st) => [st.id, st.n])) };
  }
  const w = def?.workshop && intakeOf(c.rules, p);
  if (w) return { in: w.in, inCap: w.inCap, caps: w.caps, aux: w.aux };
  if (def?.power?.fuel) return { in: [{ id: def.power.fuel.item, n: 1 }], inCap: c.rules.settings.fuelCap };
  if (!def?.school) return null;
  const r = c.s.research;
  const u = r && unlockOf(c.rules, r.unlock);
  if (!r || !u) return { in: [], inCap: def.school.inCap };
  return { in: u.cost.filter((st) => (r.fed[st.id] ?? 0) < st.n).map((st) => ({ id: st.id, n: 1 })), inCap: def.school.inCap };
}

/** The output the carriers take next: of a table part, the first product that has somewhere to go. */
function nextOutput(c: Ctx, self: Citizen, p: Placed): Stack | undefined {
  return (buildOf(c.rules, p.build)?.tableOf ? p.store.find((st) => bestStoreDepot(c, self, p.id, p.id, st.id)) : undefined) ?? p.store[0];
}

/** One step of a carrier. */
export function stepPorter(c: Ctx, cit: Citizen, dt: number) {
  c.others = null;
  stepOne(c, cit, dt);
  delete c.others;
}

/** What the others bring. During the step of `self` they do not move: counted once, at the first question. */
function othersOf(c: Ctx, self: Citizen): Others {
  if (c.others?.self === self) return c.others;
  const out: Others = { self, works: new Map(), stores: new Map() }, load = carryOf(c.s, c.rules);
  for (const z of carriers(c.s)) {
    if (z === self) continue;
    const t = z.trip, carry = z.carry;
    if (t && t.item !== null && !t.store) {
      let items = out.works.get(t.work);
      if (!items) out.works.set(t.work, items = new Map());
      items.set(t.item, (items.get(t.item) ?? 0) + (carry && carry.id === t.item ? carry.n : load));
    }
    if (carry && z.phase === "toStore" && z.depot !== null) {
      const list = out.stores.get(z.depot);
      if (list) list.push(carry);
      else out.stores.set(z.depot, [carry]);
    }
  }
  if (c.others === null) c.others = out;
  return out;
}

function stepOne(c: Ctx, cit: Citizen, dt: number) {
  const relay = cit.job === null ? undefined : placedOf(c.s, cit.job);
  if (!relay || buildOf(c.rules, relay.build)?.role !== "relay" || isOff(relay)) return release(c, cit);
  if (cit.stuck && !cit.carry) delete cit.stuck; // its hands are empty: it takes its place at the relay again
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
      if (!walk(c, cit, dt * haulIn(c, relay.id).speed)) return;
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
      // at the storage an exchange starts from
      if (cit.trip?.store && !cit.carry && cit.trip.source === here.id) return loadStore(c, cit, here);
      // a growing reserve: what is brought for its order goes to the input
      const forOrder = !!here.grow?.order && !!cit.carry && cit.trip?.work === here.id && !!cit.trip.item && isFeed(c, here);
      if (forOrder) return atWorkshop(c, cit, here);
      if (isDepot(c, here)) return atDepot(c, cit, here);
      if (isFeed(c, here) || (isShop(c, here) && !cit.carry)) return atWorkshop(c, cit, here);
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

/** Empty hands: the next trip. Where people have a day (dailyLife.ts) it stops a moment first: it may be time to eat or to sleep. */
function next(c: Ctx, cit: Citizen) {
  if (c.rules.settings.lively?.day && !cit.robot && !cit.carry) return backToWait(cit, cit.at ?? cit.job!);
  plan(c, cit);
}

// ---------- at a reserve ----------

function atDepot(c: Ctx, cit: Citizen, depot: Placed) {
  const set = c.rules.settings;
  const def = buildOf(c.rules, depot.build)!;
  const carry = cit.carry;
  if (carry) {
    const put = Math.min(storeRoom(c.rules, depot, carry.id), carry.n);
    if (put <= 0) return cannotStore(c, cit, depot);
    addTo(depot.store, carry.id, put);
    recordTrip(c.s, cit.job!, put);
    c.events.push({ type: "stored", id: cit.id, depot: depot.id, item: carry.id, n: put });
    carry.n -= put;
    if (carry.n > 0) return cannotStore(c, cit, depot);
    cit.carry = null;
  }
  cit.why = null;
  delete cit.trip;
  next(c, cit);
}

/**
 * The load fits nowhere here. In this order: another linked reserve that has room; the place it was taken
 * from (a reserve with room again, or the output of the workshop); else it waits with it, says which reserve
 * is full of what, and leaves its place at the relay open to another carrier. No piece is lost or made.
 */
function cannotStore(c: Ctx, cit: Citizen, here: Placed) {
  const carry = cit.carry!;
  const other = bestStoreDepot(c, cit, here.id, here.id, carry.id);
  if (other && go(c, cit, "toStore", here.id, other.id)) {
    cit.depot = other.id;
    cit.why = null;
    delete cit.stuck;
    return;
  }
  const next = isDepot(c, here) ? consumerOf(c, cit, here, carry.id, carry.n) : null; // a workshop (or school) that lacks it
  if (next && go(c, cit, "toWork", here.id, next.id)) {
    cit.trip = { work: next.id, source: here.id, item: carry.id };
    cit.why = null;
    delete cit.stuck;
    return;
  }
  if (goBack(c, cit, here.id)) return;
  cit.why = fullWhy(c.rules, here, cit.carry?.id);
  cit.stuck = true;
  cit.timer = c.rules.settings.dropSeconds - RETRY; // look again in a second
}

/** Takes the load back to where it came from, if it fits there. True: on its way. */
function goBack(c: Ctx, cit: Citizen, at: number): boolean {
  const carry = cit.carry;
  const from = cit.from === undefined ? undefined : placedOf(c.s, cit.from);
  if (!carry || !from || from.id === at) return false;
  if (isDepot(c, from) && takes(c.rules, from, carry.id) && freeRoom(c, cit, from, carry.id) > 0 && go(c, cit, "toStore", at, from.id)) {
    cit.depot = from.id;
    cit.why = null;
    delete cit.stuck;
    return true;
  }
  if (isWorkshop(c, from) && (returnRoom(c, from, carry.id) ?? 0) > 0 && go(c, cit, "toWork", at, from.id)) {
    cit.trip = { work: from.id, source: null, item: null };
    cit.why = null;
    delete cit.stuck;
    return true;
  }
  return false;
}

/**
 * The room that the linked reserves taking `item` have, less what carriers already hold on their way to a
 * reserve and what the other carriers going to collect a workshop's output will bring.
 */
function roomLeft(c: Ctx, self: Citizen, item: string | undefined, from: number): number {
  const near = reachable(c, from);
  let room = 0;
  for (const d of c.s.placed) if (near.has(d.id) && isDepot(c, d) && (item === undefined || takes(c.rules, d, item))) room += freeRoom(c, self, d, item);
  for (const z of carriers(c.s)) {
    if (z === self || !z.trip || z.trip.source !== null || z.carry) continue;
    const w = placedOf(c.s, z.trip.work);
    const next = w && nextOutput(c, self, w);
    if (next && next.id === item) room -= Math.min(next.n, carryOf(c.s, c.rules));
  }
  return room;
}

/** The room of a reserve (for `item`), less what carriers on their way to it already hold. */
function freeRoom(c: Ctx, self: Citizen, d: Placed, item?: string): number {
  let coming = othersOf(c, self).stores.get(d.id) ?? [];
  if (self.phase === "toStore" && self.depot === d.id && self.carry) coming = [...coming, self.carry];
  const sum = (list: { n: number }[]) => list.reduce((n, x) => n + x.n, 0);
  const room = depotRoom(d, buildOf(c.rules, d.build)) - sum(coming);
  if (item === undefined) return room;
  // what is on its way takes the places of its age
  const store = d.store.map((x) => ({ ...x }));
  for (const x of coming) addTo(store, x.id, x.n);
  return Math.min(room, storeRoom(c.rules, coming.length ? { ...d, store } : d, item));
}

// ---------- at a workshop ----------

function atWorkshop(c: Ctx, cit: Citizen, work: Placed) {
  const set = c.rules.settings;
  const w = feedOf(c, work)!;
  const carry = cit.carry;
  const back = carry && cit.from === work.id ? returnRoom(c, work, carry.id) : null;
  if (carry && back !== null) {
    // the load comes back to the output it was taken from (nothing else took its place)
    const put = Math.min(carry.n, back);
    if (put > 0) {
      addTo(work.store, carry.id, put);
      carry.n -= put;
      if (carry.n <= 0) cit.carry = null;
    }
    if (cit.carry) return cannotStore(c, cit, work);
    delete cit.from;
    delete cit.trip;
    cit.why = null;
    return next(c, cit);
  }
  if (carry) {
    // unload: the input stock of this item takes what fits
    const isInput = w.in.some((x) => x.id === carry.id) || w.aux?.item === carry.id;
    const put = isInput ? Math.min(carry.n, Math.max(0, (w.caps?.[carry.id] ?? w.inCap) - amountOf(work.input, carry.id))) : 0;
    if (put > 0) {
      addTo(work.input, carry.id, put);
      recordTrip(c.s, cit.job!, put);
      c.events.push({ type: "fed", id: cit.id, workshop: work.id, item: carry.id, n: put });
      carry.n -= put;
    }
    if (carry.n <= 0) cit.carry = null;
  }
  // a reserve keeps the rest of the load, and its own store stays where it is
  if (isDepot(c, work)) return atDepot(c, cit, work);
  // what a line or an arm takes is left to it
  if (!cit.carry && work.store.length && !beltDrains(c.s, c.rules, work)) {
    // take what the workshop made: one kind, up to a load
    const st = nextOutput(c, cit, work)!;
    const n = Math.min(st.n, loadOf(c, cit));
    takeFrom(work.store, st.id, n);
    cit.carry = { id: st.id, n };
    cit.from = work.id;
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
    const depot = bestStoreDepot(c, cit, work.id, cit.at ?? work.id, cit.carry.id);
    if (!depot) {
      // nothing takes it now: what came from this very output goes back to it (no waiting with it in the hands)
      const put = cit.from === work.id ? Math.min(cit.carry.n, returnRoom(c, work, cit.carry.id) ?? 0) : 0;
      if (put > 0) {
        addTo(work.store, cit.carry.id, put);
        cit.carry.n -= put;
        if (cit.carry.n <= 0) cit.carry = null;
      }
      cit.why = noStoreWhy(c, work.id, (cit.carry ?? { id: work.store[0]?.id ?? "" }).id);
      if (!cit.carry) {
        delete cit.from;
        return waitHere(cit, work.id);
      }
      cit.stuck = true; // it keeps the rest, its place at the relay is open to another
      cit.timer = set.dropSeconds - RETRY; // look again in a second
      return;
    }
    cit.depot = depot.id;
    cit.why = null;
    return go(c, cit, "toStore", work.id, depot.id);
  }
  cit.why = null;
  next(c, cit);
}

/** The reserve with room that a path links to `from`, nearest first (the older one on a tie). */
function bestStoreDepot(c: Ctx, self: Citizen, from: number, _at: number, item?: string): Placed | null {
  let best: Placed | null = null;
  let bestLen = Infinity;
  const near = reachable(c, from);
  for (const d of c.s.placed) {
    if (!near.has(d.id) || !isDepot(c, d) || freeRoom(c, self, d, item) <= 0) continue;
    if (item !== undefined && !takes(c.rules, d, item)) continue; // a reserve set to take other things only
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
  if (linked.length && linked.every((d) => !takes(c.rules, d, item))) return ageWhy(c.rules, linked, item) ?? why("nowhere_to_store");
  // the reserves that take it are linked but have no room left: say so (it is not a path problem)
  const taking = linked.find((d) => takes(c.rules, d, item));
  return taking ? fullWhy(c.rules, taking, item) : why("no_path_reserve");
}

/**
 * The direct chain: a workshop (or a school) linked to `work` that needs what the carrier holds and
 * has room for it, the nearest first. Only one that lacks it: less than two batches in its input.
 */
function directConsumer(c: Ctx, cit: Citizen, work: Placed): Placed | null {
  const carry = cit.carry;
  return carry ? consumerOf(c, cit, work, carry.id, carry.n) : null;
}

/** The same for `n` pieces of `item` that are not in the hands yet (the carrier is only deciding to collect them). */
function consumerOf(c: Ctx, cit: Citizen, work: Placed, item: string, n: number): Placed | null {
  let best: Placed | null = null;
  let bestLen = Infinity;
  const near = reachable(c, work.id);
  for (const p of c.s.placed) {
    if (p.id === work.id || !near.has(p.id) || !isFeed(c, p)) continue;
    const f = feedOf(c, p);
    const need = f?.in.find((x) => x.id === item);
    if (!f || !need) continue;
    const have = stocked(c, p, item, cit);
    if (have >= need.n * 2 || have + Math.min(n, 1) > (f.caps?.[item] ?? f.inCap)) continue;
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
  goTo(c, cit, phase, r);
  return true;
}

/**
 * What the workshop has of `item` at its input, plus what other carriers are already bringing
 * (so two carriers do not take the same trip). A carrier on its way to load counts for a full load.
 */
function stocked(c: Ctx, p: Placed, item: string, self: Citizen): number {
  return amountOf(p.input, item) + (othersOf(c, self).works.get(p.id)?.get(item) ?? 0);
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
    const depot = bestStoreDepot(c, cit, at, at, cit.carry.id);
    if (depot && go(c, cit, "toStore", at, depot.id)) {
      cit.depot = depot.id;
      return;
    }
    if (goBack(c, cit, at)) return;
    cit.why = noStoreWhy(c, at, cit.carry.id);
    cit.stuck = true; // it keeps the load, its place at the relay is open to another
    return waitHere(cit, at);
  }
  // another one of its relay just looked from the same place, and no goods moved since
  const key = `${at}>${relayId}`;
  if (c.nothing?.has(key)) return nothingToCarry(c, cit, at);
  const carry = carryOf(c.s, c.rules);
  // the buildings set to priority 2 come first, then 1, then 0
  const byPriority = (a: Placed, b: Placed) => priorityOf(b) - priorityOf(a);
  const near = reachable(c, at), around = reachableAround(c, at); // the rest of the camp cannot be served from here
  const works = c.s.placed.filter((p) => near.has(p.id) && (isWorkshop(c, p) || (isShop(c, p) && p.store.length > 0))).sort(byPriority);
  const feeds = c.s.placed.filter((p) => around.has(p.id) && isFeed(c, p));
  // worked out once each: asked at every comparison, it walked through all the carriers each time
  const ratios = new Map(feeds.map((p) => [p, stockRatio(c, feedOf(c, p)!, p, cit)]));
  const order = [...feeds].sort((a, b) => {
    const ra = ratios.get(a)!, rb = ratios.get(b)!;
    return priorityOf(b) - priorityOf(a) || (ra === rb ? 0 : ra - rb) || a.id - b.id;
  });
  // where something can be loaded at all, picked once (in the order of the camp)
  const sources = c.s.placed.filter((d) => near.has(d.id) && (isDepot(c, d) || isSchool(c, d) || (!!d.by?.length && d.built)));
  // the storages that import or export cut the work in bands of priority: those at this priority or above, then
  // their exchanges, then what is below. Nobody set: one band with everything.
  const levels = exchangeLevels(c);
  const exchange = levels.length ? exchanges(c, cit, at, loadOf(c, cit)) : null;
  let above = Infinity;
  for (const level of [...levels, -1]) {
    const inBand = (p: Placed) => priorityOf(p) >= level && priorityOf(p) < above;
    if (serve(c, cit, at, carry, works.filter(inBand), order.filter(inBand), sources)) return;
    const x = level < 0 ? null : exchange!(level);
    if (x && startExchange(c, cit, at, x)) return;
    above = level;
  }
  c.nothing?.add(key);
  nothingToCarry(c, cit, at);
}

function nothingToCarry(c: Ctx, cit: Citizen, at: number) {
  cit.why = why("nothing_to_carry");
  waitHere(cit, at);
  if (shouldMove(c, cit)) release(c, cit); // the second carrier is needed elsewhere
}

/** A trip for these workshops, in their order. True: started. */
function serve(c: Ctx, cit: Citizen, at: number, carry: number, works: Placed[], order: Placed[], sources: Placed[]): boolean {
  // 1. a workshop that is stopped by its full output
  for (const p of works) {
    const def = buildOf(c.rules, p.build)!;
    const full = (def.tableOf ? tickedBuilds(c.rules, p) : [def]).some((b) => !outputRoom(p, b.workshop!));
    if (!full || !p.store.length) continue;
    if (startCollect(c, cit, at, p)) return true;
  }
  // 2. the workshop (or school) most short of an input, fed from the reserve nearest to it that has the item
  // (where the carrier stands only breaks a tie)
  // (or from a school that has more of it than this one: the schools feed each other)
  for (const p of order) {
    const w = feedOf(c, p)!;
    const items = [...w.in].sort((a, b) => stocked(c, p, a.id, cit) / a.n - stocked(c, p, b.id, cit) / b.n);
    if (w.aux) items.push({ id: w.aux.item, n: w.aux.n }); // the extra input comes last, from a heap
    for (const need of items) {
      const room = (w.caps?.[need.id] ?? w.inCap) - stocked(c, p, need.id, cit);
      if (room < Math.min(carry, need.n)) continue;
      let src: Placed | null = null;
      let srcLen = Infinity, srcFrom = Infinity;
      for (const d of sources) {
        const fromSchool = isSchool(c, d) && d.id !== p.id && amountOf(d.input, need.id) >= stocked(c, p, need.id, cit) + 2;
        // a reserve gives only what is above its `keep` for this item
        if (!(isDepot(c, d) && amountOf(d.store, need.id) - keptOf(d, need.id) > 0) && !fromSchool && !(isHeap(c, d, need.id) && amountOf(d.by!, need.id) >= Math.min(carry, need.n * 2))) continue;
        const toWork = distanceBetween(c, d.id, p.id);
        if (toWork === Infinity) continue;
        const from = distanceBetween(c, at, d.id);
        if (from !== Infinity && (toWork < srcLen || (toWork === srcLen && from < srcFrom))) {
          src = d;
          srcLen = toWork;
          srcFrom = from;
        }
      }
      if (!src) continue;
      const trip: Trip = { work: p.id, source: src.id, item: need.id };
      cit.trip = trip;
      cit.why = null;
      if (src.id === at) {
        load(c, cit, src);
        return true;
      }
      if (go(c, cit, "toSource", at, src.id)) return true;
      delete cit.trip;
    }
  }
  // 3. a workshop with a load of finished pieces
  for (const p of works) {
    const w = buildOf(c.rules, p.build)!.workshop!;
    if (stockTotal(p) >= (isOff(p) ? 1 : Math.min(carry, w.outCap)) && startCollect(c, cit, at, p)) return true;
  }
  return false;
}

/** Walks to the storage an exchange starts from, or loads there. True: on its way. */
function startExchange(c: Ctx, cit: Citizen, at: number, x: Exchange): boolean {
  cit.trip = { work: x.dest.id, source: x.source.id, item: x.item, store: true };
  cit.why = null;
  if (x.source.id === at) {
    loadStore(c, cit, x.source);
    return true;
  }
  if (go(c, cit, "toSource", at, x.source.id)) return true;
  delete cit.trip;
  return false;
}

/** At the source of an exchange: takes the load, if the trip still makes sense, and walks to the other storage. */
function loadStore(c: Ctx, cit: Citizen, source: Placed) {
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

function waitHere(cit: Citizen, at: number) {
  cit.phase = "wait";
  cit.at = at;
  cit.timer = 0;
  delete cit.trip;
}

/** A trip with nothing to load: go to the workshop and bring what it made to a reserve. */
function startCollect(c: Ctx, cit: Citizen, at: number, work: Placed): boolean {
  // (a workshop's output goes straight to a workshop that lacks it, or to a reserve that takes it)
  const next = nextOutput(c, cit, work), made = next?.id;
  if (!bestStoreDepot(c, cit, work.id, at, made) || roomLeft(c, cit, made, work.id) <= 0) {
    // only a consumer that really lacks it counts (same test as the direct chain), else the carrier would collect and put back for ever
    const lacks = made !== undefined && !!consumerOf(c, cit, work, made, Math.min(next!.n, carryOf(c.s, c.rules)));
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
  const room = (w.caps?.[trip.item] ?? w.inCap) - stocked(c, work, trip.item, cit);
  // a school gives only half of what it has more than the other one: they end up level
  const list = isSchool(c, depot) ? depot.input : isHeap(c, depot, trip.item) ? depot.by! : depot.store;
  const have = isSchool(c, depot)
    ? Math.floor((amountOf(list, trip.item) - stocked(c, work, trip.item, cit)) / 2)
    : amountOf(list, trip.item) - keptOf(depot, trip.item);
  const way = routeBetween(c, depot.id, work.id);
  const n = Math.min(loadOf(c, cit) * loadFactor(c.s, c.rules, way), room, have);
  if (n <= 0 || !way) return waitHere(cit, depot.id);
  takeFrom(list, trip.item, n);
  cit.carry = { id: trip.item, n };
  cit.from = depot.id;
  go(c, cit, "toWork", depot.id, work.id);
}
