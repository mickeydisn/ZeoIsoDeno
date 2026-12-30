/**
 * The choice of the next trip of a carrier. It is simple and the same every time:
 *   1. a workshop whose output is full is emptied first (it is stopped), the nearest to the carrier;
 *   2. else a workshop short of an input is fed, from the reserve nearest to it that holds the item: the lowest stock
 *      compared with what a batch needs, a batch counting as much as BATCH tiles to walk (the older building first on a tie);
 *   3. else a workshop with a load of finished pieces is emptied, the nearest to the carrier.
 * Storages set to import or export are served by trips reserve -> reserve (storeFlow.ts), in the same order of
 * priority: at equal priority the workshops come first.
 */
import { tickedBuilds } from "../work/tableWork.ts";
import type { Ctx } from "../ctx.ts";
import { isOff, keptOf, priorityOf } from "../conf.ts";
import { kindAmong, placedOf } from "../kinds.ts";
import { buildOf } from "../rules/lookup.ts";
import { outputRoom } from "../work/workshops.ts";
import { exchangeLevels, type Exchange, exchanges } from "../goods/storeFlow.ts";
import { shouldMove } from "../people/jobs.ts";
import { amountOf, stockTotal } from "../goods/piles.ts";
import { takesOf } from "../research/effects.ts";
import { inCapOf } from "../goods/workshopStock.ts";
import { distanceBetween, reachable, reachableAround } from "../roads/links.ts";
import { leftByTrain } from "../mono/pickup.ts";
import { why } from "../people/walking.ts";
import { release } from "../people/leaving.ts";
import { feedOf, isDepot, isFeed, isHeap, isSchool, isShop, isWorkshop, loadOf, stocked, stockRatio } from "../goods/carried.ts";
import { pickedAt } from "./promised.ts";
import { bestStoreDepot, consumerOf, nextOutput, noStoreWhy, roomLeft } from "../goods/destinations.ts";
import { go, goBack, load, loadStore, waitHere } from "./loading.ts";
import type { Citizen, Placed, Stack, Trip } from "../types.ts";

/** A walk of this many tiles counts as much as one batch more in stock: a carrier serves those around it first. */
const BATCH = 30;
/** Tiles of a trip beyond this count double; and within each priority, what lies and is wanted within it goes first. */
const NEAR = 60;

/** Chooses a trip from where the carrier stands, and starts it. Nothing to carry: it waits. */
export function plan(c: Ctx, cit: Citizen) {
  if (cit.quit && !cit.carry) return release(c, cit); // the crew was cut: leaves once its hands are empty
  const relayId = cit.job!;
  const at = cit.at ?? relayId;
  // something still in the hands (a path was cut, a reserve was full): put it in a reserve first
  if (cit.carry) return putAway(c, cit, at);
  // another one of its relay just looked from the same place, and no goods moved since
  const key = `${at}>${relayId}`;
  if (c.nothing?.has(key)) return nothingToCarry(c, cit, at);
  if (startByPriority(c, cit, at)) return;
  c.nothing?.add(key);
  nothingToCarry(c, cit, at);
}

/** The load it still holds goes to a reserve, else back where it came from; else it waits with it. */
export function putAway(c: Ctx, cit: Citizen, at: number) {
  const item = cit.carry!.id;
  const depot = bestStoreDepot(c, cit, at, item);
  if (depot && go(c, cit, "toStore", at, depot.id)) {
    cit.depot = depot.id;
    return;
  }
  if (goBack(c, cit, at)) return;
  cit.why = noStoreWhy(c, at, cit.carry!.id);
  cit.stuck = true; // it keeps the load, its place at the relay is open to another
  waitHere(cit, at);
}

/** The buildings a trip can be chosen among, seen from where the carrier stands. */
interface Candidates {
  /** Workshops with something to collect or to take, by priority. */
  works: Placed[];
  /** Buildings to feed, by priority then by how short they are, and how short: their stock in batches. */
  order: Placed[];
  ratios: ReadonlyMap<Placed, number>;
  /** Where something can be loaded. */
  sources: Placed[];
}

function candidatesOf(c: Ctx, cit: Citizen, at: number): Candidates {
  // the buildings set to priority 2 come first, then 1, then 0
  const walks = new Map<Placed, number>(), walk = (p: Placed) => walks.get(p) ?? walks.set(p, distanceBetween(c, at, p.id)).get(p)!;
  const closer = (a: Placed, b: Placed) => walk(a) === walk(b) ? 0 : walk(a) - walk(b);
  const byPriority = (a: Placed, b: Placed) => priorityOf(b) - priorityOf(a) || closer(a, b);
  const near = reachable(c, at), around = reachableAround(c, at); // the rest of the camp cannot be served from here
  const works = kindAmong(c.s, c.rules, near, "shop").filter((p) => (isWorkshop(c, p) || (isShop(c, p) && p.store.length > 0))).sort(byPriority);
  const feeds = kindAmong(c.s, c.rules, around, "fed").filter((p) => isFeed(c, p));
  // worked out once each: asked at every comparison, it walked through all the carriers each time
  const ratios = new Map(feeds.map((p) => [p, stockRatio(c, feedOf(c, p)!, p, cit)]));
  const order = [...feeds].sort((a, b) => {
    const ra = ratios.get(a)!, rb = ratios.get(b)!;
    return priorityOf(b) - priorityOf(a) || (ra === rb ? 0 : ra - rb) || a.id - b.id;
  });
  // where something can be loaded at all, picked once (in the order of the camp)
  const sources = kindAmong(c.s, c.rules, near, "source").filter((d) => (isDepot(c, d) || isSchool(c, d) || (!!d.by?.length && d.built)));
  return { works, order, ratios, sources };
}

/** Goes down the priorities and starts the first trip found. True: started. */
function startByPriority(c: Ctx, cit: Citizen, at: number): boolean {
  const carry = takesOf(c.s, c.rules, cit, placedOf(c.s, at));
  const { works, order, ratios, sources } = candidatesOf(c, cit, at);
  // the storages that import or export cut the work in bands of priority: those at this priority or above, then
  // their exchanges, then what is below. Nobody set: one band with everything.
  const levels = exchangeLevels(c);
  const exchange = levels.length ? exchanges(c, cit, at, loadOf(c, cit)) : null;
  const here = (list: Placed[]) => list.filter((p) => distanceBetween(c, at, p.id) <= NEAR);
  const nearSources = here(sources), nearWorks = here(works);
  let above = Infinity;
  for (const level of [...levels, -1]) {
    const inBand = (p: Placed) => priorityOf(p) >= level && priorityOf(p) < above;
    if (serve(c, cit, at, carry, nearWorks.filter(inBand), order.filter(inBand), ratios, nearSources)) return true;
    if (serve(c, cit, at, carry, works.filter(inBand), order.filter(inBand), ratios, sources)) return true;
    const x = level < 0 ? null : exchange!(level);
    if (x && startExchange(c, cit, at, x)) return true;
    above = level;
  }
  return false;
}

function nothingToCarry(c: Ctx, cit: Citizen, at: number) {
  cit.why = why("nothing_to_carry");
  waitHere(cit, at);
  if (shouldMove(c, cit)) release(c, cit); // the second carrier is needed elsewhere
}

/** A trip for these workshops, in their order. True: started. */
function serve(c: Ctx, cit: Citizen, at: number, carry: number, works: Placed[], order: Placed[], ratios: ReadonlyMap<Placed, number>, sources: Placed[]): boolean {
  return emptyStopped(c, cit, at, works) || feedShortest(c, cit, at, carry, order, ratios, sources) || emptyLoaded(c, cit, at, carry, works);
}

/** What a workshop has at its output for this carrier, once those on their way have taken theirs. */
const leftAt = (c: Ctx, cit: Citizen, p: Placed): number => stockTotal(p) - pickedAt(c, cit, p.id);

/** 1. A workshop that is stopped by its full output. */
function emptyStopped(c: Ctx, cit: Citizen, at: number, works: Placed[]): boolean {
  for (const p of works) {
    const def = buildOf(c.rules, p.build)!;
    const full = (def.tableOf ? tickedBuilds(c.rules, p) : [def]).some((b) => !outputRoom(p, b.workshop!));
    if (!full || leftAt(c, cit, p) <= 0) continue;
    if (startCollect(c, cit, at, p)) return true;
  }
  return false;
}

/**
 * 2. The workshop (or school) short of an input and near, fed from the reserve nearest to it that has the item
 * (where the carrier stands only breaks a tie) (or from a school that has more of it than this one: the schools
 * feed each other). Among those of the highest priority that can be served.
 */
function feedShortest(c: Ctx, cit: Citizen, at: number, carry: number, order: Placed[], ratios: ReadonlyMap<Placed, number>, sources: Placed[]): boolean {
  let best: { p: Placed; src: Placed; item: string } | null = null, least = Infinity;
  for (const p of order) {
    const short = ratios.get(p)!;
    // the shortest come first: those after this one cannot be worth more
    if (best && (short >= least || priorityOf(p) < priorityOf(best.p))) break;
    const w = feedOf(c, p)!;
    for (const need of neededBy(c, cit, p, w)) {
      const room = inCapOf(c.s, c.rules, p, need.id, w) - stocked(c, p, need.id, cit);
      if (room < Math.min(carry, need.n)) continue;
      const src = nearestSource(c, cit, at, carry, p, need, sources);
      if (!src) continue;
      const walk = distanceBetween(c, at, src.id) + distanceBetween(c, src.id, p.id);
      const cost = short + (walk + Math.max(0, walk - NEAR)) / BATCH;
      if (cost < least) best = { p, src, item: need.id }, least = cost;
      break;
    }
  }
  return !!best && startFeed(c, cit, at, best.p, best.src, best.item);
}

/** The inputs of a building, the most short first. */
function neededBy(c: Ctx, cit: Citizen, p: Placed, w: NonNullable<ReturnType<typeof feedOf>>): Stack[] {
  const items = [...w.in].sort((a, b) => stocked(c, p, a.id, cit) / a.n - stocked(c, p, b.id, cit) / b.n);
  if (w.aux) items.push({ id: w.aux.item, n: w.aux.n }); // the extra input comes last, from a heap
  return items;
}

/** The source of `need` nearest to the building to feed; where the carrier stands breaks a tie. */
function nearestSource(c: Ctx, cit: Citizen, at: number, carry: number, p: Placed, need: Stack, sources: Placed[]): Placed | null {
  let src: Placed | null = null;
  let srcLen = Infinity, srcFrom = Infinity;
  for (const d of sources) {
    if (!canGive(c, cit, carry, p, need, d)) continue;
    const toWork = distanceBetween(c, d.id, p.id);
    if (toWork === Infinity) continue;
    const from = distanceBetween(c, at, d.id);
    if (from !== Infinity && (toWork < srcLen || (toWork === srcLen && from < srcFrom))) {
      src = d;
      srcLen = toWork;
      srcFrom = from;
    }
  }
  return src;
}

/** May `d` be loaded from for this need of `p`: a reserve, a school with more of it, or a heap. */
function canGive(c: Ctx, cit: Citizen, carry: number, p: Placed, need: Stack, d: Placed): boolean {
  const fromSchool = isSchool(c, d) && d.id !== p.id && amountOf(d.input, need.id) >= stocked(c, p, need.id, cit) + 2;
  // a reserve gives only what is above its `keep` for this item
  // (nothing above its `keep`: the trains are not asked)
  const spare = amountOf(d.store, need.id) - keptOf(d, need.id);
  return (spare > 0 && isDepot(c, d) && leftByTrain(c, d, p.id, need.id, spare) > 0) || fromSchool ||
    (isHeap(c, d, need.id) && amountOf(d.by!, need.id) >= Math.min(carry, need.n * 2));
}

/** Walks to the source of a feeding trip, or loads there. True: started. */
function startFeed(c: Ctx, cit: Citizen, at: number, work: Placed, src: Placed, item: string): boolean {
  const trip: Trip = { work: work.id, source: src.id, item };
  cit.trip = trip;
  cit.why = null;
  if (src.id === at) {
    load(c, cit, src);
    return true;
  }
  if (go(c, cit, "toSource", at, src.id)) return true;
  delete cit.trip;
  return false;
}

/** 3. A workshop with a load of finished pieces. */
function emptyLoaded(c: Ctx, cit: Citizen, at: number, carry: number, works: Placed[]): boolean {
  for (const p of works) {
    const w = buildOf(c.rules, p.build)!.workshop!;
    if (leftAt(c, cit, p) >= (isOff(p) ? 1 : Math.min(carry, w.outCap)) && startCollect(c, cit, at, p)) return true;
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

/** A trip with nothing to load: go to the workshop and bring what it made to a reserve. */
function startCollect(c: Ctx, cit: Citizen, at: number, work: Placed): boolean {
  // (a workshop's output goes straight to a workshop that lacks it, or to a reserve that takes it)
  const next = nextOutput(c, cit, work), made = next?.id;
  if (!bestStoreDepot(c, cit, work.id, made) || roomLeft(c, cit, made, work.id) <= 0) {
    // only a consumer that really lacks it counts (same test as the direct chain), else the carrier would collect and put back for ever
    const lacks = made !== undefined && !!consumerOf(c, cit, work, made, Math.min(next!.n, takesOf(c.s, c.rules, cit, placedOf(c.s, at))));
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
