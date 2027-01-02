/**
 * The carriers of a relay. Each one loops between the reserves and the workshops:
 *
 *   wait -> toSource -> handle (load) -> toWork -> handle (unload, take what was made)
 *        -> toStore -> handle (drop) -> [next trip, loaded again if the reserve is the same]
 *
 * So a trip reserve -> workshop -> reserve carries something on both legs. Here: the phases of this loop. The choice
 * of the trip is in tripChoice.ts.
 * A carrier takes the load of the `carry` rule (the hotte, the wheelbarrow make it bigger).
 * Everything goes along the path tiles: no path, no trip.
 */
import { roomFor as storeRoom } from "../goods/stacks.ts";
import { haulIn } from "../work/herds.ts";
import type { Ctx } from "../ctx.ts";
import { isOff, recordTrip } from "../conf.ts";
import { placedOf } from "../kinds.ts";
import { buildOf } from "../rules/lookup.ts";
import { beltDrains } from "../machines/belts.ts";
import { currentFactor } from "../current/current.ts";
import { addTo, amountOf, takeFrom } from "../goods/piles.ts";
import { fullWhy, RETRY, walk } from "../people/walking.ts";
import { release } from "../people/leaving.ts";
import { backRoom, inCapOf } from "../goods/workshopStock.ts";
import { filled } from "./haul.ts";
import { feedOf, isDepot, isFeed, isShop, loadOf } from "../goods/carried.ts";
import { bestStoreDepot, consumerOf, nextOutput, noStoreWhy, roomLeft } from "../goods/destinations.ts";
import { go, goBack, loadStore, waitHere } from "./loading.ts";
import { settle } from "./promised.ts";
import { plan } from "./tripChoice.ts";
import { carterSpeed, planCarter, takeAtPost } from "./transport.ts";
import { groupOf } from "./homeStore.ts";
import { ageWorkOf } from "../rules/ageBands.ts";
import type { Citizen, Placed } from "../types.ts";

/** One step of a carrier. */
export function stepPorter(c: Ctx, cit: Citizen, dt: number) {
  const phase = cit.phase, alone = c.promised === undefined;
  if (alone) c.promised = null;
  stepOne(c, cit, dt);
  // one that only walks on or waits promises the same as before
  if (cit.phase !== phase || phase === "handle" || c.promised?.asking === cit) settle(c, cit);
  if (alone) delete c.promised;
}

function stepOne(c: Ctx, cit: Citizen, dt: number) {
  const relay = cit.job === null ? undefined : placedOf(c.s, cit.job);
  if (!relay || buildOf(c.rules, relay.build)?.role !== "relay" || isOff(relay)) return release(c, cit);
  if (cit.stuck && !cit.carry) delete cit.stuck; // its hands are empty: it takes its place at the relay again
  // the building it stands at went away: back to the relay
  if (cit.at !== undefined && cit.at !== null && !placedOf(c.s, cit.at)) cit.at = relay.id;
  switch (cit.phase) {
    case "wait":
      return waiting(c, cit, dt);
    case "toSource":
    case "toWork":
    case "toStore":
      return walking(c, cit, relay.id, dt);
    case "handle":
      return handling(c, cit, relay.id, dt);
  }
}

/** Looks for a trip now and then. */
function waiting(c: Ctx, cit: Citizen, dt: number) {
  cit.timer += dt;
  if (cit.timer < RETRY) return;
  cit.timer = 0;
  choose(c, cit);
}

/** The next trip: that of a transporter, or of a carrier of the village. */
function choose(c: Ctx, cit: Citizen) {
  const relay = placedOf(c.s, cit.job!);
  if (relay && buildOf(c.rules, relay.build)?.carry) return planCarter(c, cit, relay);
  plan(c, cit);
}

function walking(c: Ctx, cit: Citizen, relay: number, dt: number) {
  const base = placedOf(c.s, relay)!;
  const pace = buildOf(c.rules, base.build)?.carry ? carterSpeed(c.s, c.rules, base, cit.depot === null ? undefined : placedOf(c.s, cit.depot)) : haulIn(c, relay).speed;
  const fed = currentFactor(c.s, c.rules, base); // a store short of current carries slowly, or not at all
  if (fed <= 0) {
    cit.why = { code: "no_power" };
    return;
  }
  if (cit.why?.code === "no_power") cit.why = null;
  if (!walk(c, cit, dt * pace * fed)) return;
  // it stands at the building it walked to
  if (cit.phase === "toSource") cit.at = cit.trip?.source ?? relay;
  else if (cit.phase === "toWork") cit.at = cit.trip?.work ?? relay;
  else cit.at = cit.depot ?? relay;
  cit.phase = "handle";
  cit.timer = 0;
}

/** Once the load is taken or put down: what is done depends on the building it stands at. */
function handling(c: Ctx, cit: Citizen, relay: number, dt: number) {
  cit.timer += dt;
  if (cit.timer < c.rules.settings.dropSeconds) return;
  const here = cit.at === undefined || cit.at === null ? undefined : placedOf(c.s, cit.at);
  if (!here) return backToWait(cit, relay);
  // a transporter at the post it came to empty
  const base = placedOf(c.s, relay)!;
  if (buildOf(c.rules, base.build)?.carry && !cit.carry && cit.trip?.work === here.id) return takeAtPost(c, cit, base, here);
  // at the storage an exchange starts from
  if (cit.trip?.store && !cit.carry && cit.trip.source === here.id) return loadStore(c, cit, here);
  // a growing reserve: what is brought for its order goes to the input
  const forOrder = !!here.grow?.order && !!cit.carry && cit.trip?.work === here.id && !!cit.trip.item && isFeed(c, here);
  if (forOrder) return atWorkshop(c, cit, here);
  if (isDepot(c, here)) return atDepot(c, cit, here);
  if (isFeed(c, here) || (isShop(c, here) && !cit.carry)) return atWorkshop(c, cit, here);
  backToWait(cit, relay);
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
  choose(c, cit);
}

// ---------- at a reserve ----------

function atDepot(c: Ctx, cit: Citizen, depot: Placed) {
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
  const other = bestStoreDepot(c, cit, here.id, carry.id);
  if (other && go(c, cit, "toStore", here.id, other.id)) {
    cit.depot = other.id;
    cit.why = null;
    delete cit.stuck;
    return;
  }
  // (with `ageWork` every trip goes by his storage: no such way out)
  const next = !ageWorkOf(c.rules) && isDepot(c, here) ? consumerOf(c, cit, here, carry.id, carry.n) : null; // a workshop (or school) that lacks it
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

// ---------- at a workshop ----------

/** At a workshop (or school): gives what it brought, takes what was made, and carries it on. */
function atWorkshop(c: Ctx, cit: Citizen, work: Placed) {
  const carry = cit.carry;
  const back = carry && cit.from === work.id ? backRoom(c.s, c.rules, work, carry.id) : null;
  if (back !== null) return putBack(c, cit, work, back);
  if (carry) unload(c, cit, work);
  // a reserve keeps the rest of the load, and its own store stays where it is
  if (isDepot(c, work)) return atDepot(c, cit, work);
  // a trip to a heap (`ageWork`) says its workshop as its source
  if (cit.trip?.source === work.id && cit.trip.item === null) takeHeap(c, cit, work);
  takeMade(c, cit, work);
  takeHeap(c, cit, work);
  delete cit.trip;
  if (cit.carry) return carryOn(c, cit, work);
  cit.why = null;
  next(c, cit);
}

/** The load comes back to the output it was taken from (nothing else took its place). `room`: what fits there. */
function putBack(c: Ctx, cit: Citizen, work: Placed, room: number) {
  returnToOutput(cit, work, room);
  if (cit.carry) return cannotStore(c, cit, work);
  delete cit.from;
  delete cit.trip;
  cit.why = null;
  next(c, cit);
}

/** Moves up to `room` pieces from the hands to the output of the workshop. */
function returnToOutput(cit: Citizen, work: Placed, room: number) {
  const carry = cit.carry!;
  const put = Math.min(carry.n, room);
  if (put <= 0) return;
  addTo(work.store, carry.id, put);
  carry.n -= put;
  if (carry.n <= 0) cit.carry = null;
}

/** Unloads: the input stock of this item takes what fits. */
function unload(c: Ctx, cit: Citizen, work: Placed) {
  const w = feedOf(c, work)!;
  const carry = cit.carry!;
  const isInput = w.in.some((x) => x.id === carry.id) || w.aux?.item === carry.id;
  const put = isInput ? Math.min(carry.n, Math.max(0, inCapOf(c.s, c.rules, work, carry.id, w) - amountOf(work.input, carry.id))) : 0;
  if (put > 0) {
    addTo(work.input, carry.id, put);
    const batch = w.in.find((x) => x.id === carry.id)?.n ?? w.aux?.n ?? 1;
    if (inCapOf(c.s, c.rules, work, carry.id, w) - amountOf(work.input, carry.id) < batch) filled(work, carry.id);
    recordTrip(c.s, cit.job!, put);
    c.events.push({ type: "fed", id: cit.id, workshop: work.id, item: carry.id, n: put });
    carry.n -= put;
  }
  if (carry.n <= 0) cit.carry = null;
}

/** With empty hands, takes what the workshop made: one kind, up to a load. */
function takeMade(c: Ctx, cit: Citizen, work: Placed) {
  // what a line or an arm takes is left to it
  if (cit.carry || !work.store.length || beltDrains(c.s, c.rules, work)) return;
  const st = nextOutput(c, cit, work);
  if (!st) return; // none his storage takes (`ageWork`)
  // what is there now, up to his load; with `haul.half`, no more than his storages can take (when they take any)
  const room = c.rules.settings.haul?.half ? roomLeft(c, cit, st.id, work.id) : 0;
  const n = Math.min(st.n, loadOf(c, cit), room > 0 ? room : Infinity);
  takeFrom(work.store, st.id, n);
  cit.carry = { id: st.id, n };
  cit.from = work.id;
}

/** With `ageWork`, a heap is emptied into his storage before anybody uses it. */
function takeHeap(c: Ctx, cit: Citizen, work: Placed) {
  if (cit.carry || !work.by?.length || !groupOf(c, cit)) return;
  const st = work.by!.find((x) => x.n > 0 && bestStoreDepot(c, cit, work.id, x.id));
  if (!st) return;
  const n = Math.min(st.n, loadOf(c, cit));
  takeFrom(work.by!, st.id, n);
  cit.carry = { id: st.id, n };
  cit.from = work.id;
}

/** Where the load goes from a workshop: to one that lacks it, else to a reserve. */
function carryOn(c: Ctx, cit: Citizen, work: Placed) {
  const { id, n } = cit.carry!;
  // the direct chain: what a workshop made goes straight to a linked workshop (or school) that lacks it, before any reserve
  const user = ageWorkOf(c.rules) ? null : consumerOf(c, cit, work, id, n);
  if (user && go(c, cit, "toWork", work.id, user.id)) {
    cit.trip = { work: user.id, source: work.id, item: cit.carry!.id };
    cit.why = null;
    return;
  }
  const depot = bestStoreDepot(c, cit, work.id, cit.carry!.id);
  if (!depot) return keepLoad(c, cit, work);
  cit.depot = depot.id;
  cit.why = null;
  go(c, cit, "toStore", work.id, depot.id);
}

/** Nothing takes the load now: what came from this very output goes back to it (no waiting with it in the hands). */
function keepLoad(c: Ctx, cit: Citizen, work: Placed) {
  if (cit.from === work.id) returnToOutput(cit, work, backRoom(c.s, c.rules, work, cit.carry!.id) ?? 0);
  cit.why = noStoreWhy(c, work.id, (cit.carry ?? { id: work.store[0]?.id ?? "" }).id, cit);
  if (!cit.carry) {
    delete cit.from;
    return waitHere(cit, work.id);
  }
  cit.stuck = true; // it keeps the rest, its place at the relay is open to another
  cit.timer = c.rules.settings.dropSeconds - RETRY; // look again in a second
}
