/**
 * The choice of the next trip of a carrier. Without `settings.haul.choice` (else scoreChoice.ts) it is simple and the same every time:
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
import { inCapOf, outCapOf } from "../goods/workshopStock.ts";
import { collectFrom, wantsFeed } from "./haul.ts";
import { distanceBetween, reachable, reachableAround } from "../roads/links.ts";
import { leftByTrain } from "../mono/pickup.ts";
import { why } from "../people/walking.ts";
import { startByScore } from "./scoreChoice.ts";
import { canGive, leftAt, neededBy, startCollect, startExchange, startFeed, startWalkToTake } from "./tripStarts.ts";
import { release } from "../people/leaving.ts";
import { feedOf, isDepot, isFeed, isHeap, isSchool, isShop, isWorkshop, loadOf, stocked, stockRatio } from "../goods/carried.ts";
import { heapPickedAt, pickedAt } from "./promised.ts";
import { carries, groupOf, isHis } from "./homeStore.ts";
import { ageWorkOf } from "../rules/ageBands.ts";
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
  cit.why = noStoreWhy(c, at, cit.carry!.id, cit);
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

/** `ordered`: the feeds and works in the fixed order (without `haul.choice`). */
function candidatesOf(c: Ctx, cit: Citizen, at: number, ordered = true): Candidates {
  // the buildings set to priority 2 come first, then 1, then 0
  const walks = new Map<Placed, number>(), walk = (p: Placed) => walks.get(p) ?? walks.set(p, distanceBetween(c, at, p.id)).get(p)!;
  const closer = (a: Placed, b: Placed) => walk(a) === walk(b) ? 0 : walk(a) - walk(b);
  const byPriority = (a: Placed, b: Placed) => priorityOf(b) - priorityOf(a) || closer(a, b);
  const near = reachable(c, at), around = reachableAround(c, at); // the rest of the camp cannot be served from here
  const works = kindAmong(c.s, c.rules, near, "shop")
    .filter((p) => (isWorkshop(c, p) || (isShop(c, p) && (p.store.length > 0 || (!!p.by?.length && !!ageWorkOf(c.rules))))));
  if (ordered) works.sort(byPriority);
  const feeds = kindAmong(c.s, c.rules, around, "fed").filter((p) => isFeed(c, p));
  // worked out once each: asked at every comparison, it walked through all the carriers each time
  const ratios = new Map(ordered ? feeds.map((p) => [p, stockRatio(c, feedOf(c, p)!, p, cit)]) : []);
  const order = !ordered ? feeds : [...feeds].sort((a, b) => {
    const ra = ratios.get(a)!, rb = ratios.get(b)!;
    return priorityOf(b) - priorityOf(a) || (ra === rb ? 0 : ra - rb) || a.id - b.id;
  });
  // where something can be loaded at all, picked once (in the order of the camp)
  const sources = kindAmong(c.s, c.rules, near, "source").filter((d) => (isDepot(c, d) || isSchool(c, d) || (!!d.by?.length && d.built)));
  return { works, order, ratios, sources };
}

/** Goes down the priorities and starts the first trip found. True: started. */
function startByPriority(c: Ctx, cit: Citizen, at: number): boolean {
  // with `settings.haul.choice`, one score for all the trips instead of the fixed order below
  if (c.rules.settings.haul?.choice) return startByScore(c, cit, at, candidatesOf(c, cit, at, false));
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
  const group = groupOf(c, cit);
  cit.why = why(group && !group.own.size ? "no_path_reserve" : "nothing_to_carry");
  waitHere(cit, at);
  if (shouldMove(c, cit)) release(c, cit); // the second carrier is needed elsewhere
}

/** A trip for these workshops, in their order. True: started. */
function serve(c: Ctx, cit: Citizen, at: number, carry: number, works: Placed[], order: Placed[], ratios: ReadonlyMap<Placed, number>, sources: Placed[]): boolean {
  return emptyStopped(c, cit, at, works) || feedShortest(c, cit, at, carry, order, ratios, sources) || emptyLoaded(c, cit, at, carry, works) ||
    emptyHeaps(c, cit, at, carry, works);
}

/** A heap less than this waits, unless a load is smaller. */
const HEAP_LOAD = 4;

/** 4. With `ageWork`, a heap of by-products goes to his storage (its trip: the workshop as source, no item). */
function emptyHeaps(c: Ctx, cit: Citizen, at: number, carry: number, works: Placed[]): boolean {
  const group = groupOf(c, cit);
  if (!group) return false;
  for (const p of works) {
    const taken = p.by?.length ? heapPickedAt(c, cit, p.id) : 0;
    const st = p.by?.find((x) => x.n - taken >= Math.min(carry, HEAP_LOAD) && carries(c, group, x.id));
    if (!st || roomLeft(c, cit, st.id, p.id) <= 0) continue;
    if (startWalkToTake(c, cit, at, p, p.id)) return true;
  }
  return false;
}

/** 1. A workshop that is stopped by its full output. */
function emptyStopped(c: Ctx, cit: Citizen, at: number, works: Placed[]): boolean {
  for (const p of works) {
    const def = buildOf(c.rules, p.build)!;
    const full = (def.tableOf ? tickedBuilds(c.rules, p) : [def]).some((b) => !outputRoom(p, b.workshop!, outCapOf(c.s, c.rules, p, b.workshop!)));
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
      const cap = inCapOf(c.s, c.rules, p, need.id, w), coming = stocked(c, p, need.id, cit), room = cap - coming;
      const wanted = wantsFeed(c, p, need.id, need.n, cap, coming);
      if (!wanted || room < Math.min(carry, need.n)) continue;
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

/** 3. A workshop with a load of finished pieces. */
function emptyLoaded(c: Ctx, cit: Citizen, at: number, carry: number, works: Placed[]): boolean {
  for (const p of works) {
    const left = leftAt(c, cit, p);
    if (left > 0 && left >= collectFrom(c, cit, p, carry) && startCollect(c, cit, at, p)) return true;
  }
  return false;
}

