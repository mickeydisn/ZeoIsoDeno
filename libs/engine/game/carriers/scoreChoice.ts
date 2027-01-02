/**
 * The choice of a trip with `settings.haul.choice` (documents/refonte-ages/metiers-par-age.md §9): one score for all
 * the allowed trips (collect, heap, feed, exchange), the highest player priority first (a site counts as the highest).
 *   score = fill × share + wait × seconds waited - distance × tiles of the whole walk (to the loading, then to the drop)
 * `share`: input, how empty it is; output blocked, 1; else the mean of how full it is and how short the reserves are of
 * the item; exchange, how short the storage that receives is. Goods at their limit are collected only to free a
 * blocked workshop that makes something else still wanted (or one switched off).
 */
import type { Ctx } from "../ctx.ts";
import { isOff, priorityOf } from "../conf.ts";
import { buildOf } from "../rules/lookup.ts";
import { amountOf } from "../goods/piles.ts";
import { feedOf, loadOf, stocked } from "../goods/carried.ts";
import { bestStoreDepot, consumerOf, nextOutput, roomLeft } from "../goods/destinations.ts";
import { exchangeLevels, type Exchange, exchanges } from "../goods/storeFlow.ts";
import { STORE_STACK, takes } from "../goods/stacks.ts";
import { limitIn, productsOf } from "../goods/limits.ts";
import { inCapOf, outCapOf } from "../goods/workshopStock.ts";
import { distanceBetween, reachable } from "../roads/links.ts";
import { tickedBuilds } from "../work/tableWork.ts";
import { outputRoom } from "../work/workshops.ts";
import { takesOf } from "../research/effects.ts";
import { placedOf } from "../kinds.ts";
import { collectFrom, wantsFeed } from "./haul.ts";
import { carries, groupOf, type Group } from "./homeStore.ts";
import { heapPickedAt, promisedBy } from "./promised.ts";
import { canCollect, canGive, leftAt, neededBy, startCollect, startExchange, startFeed, startWalkToTake } from "./tripStarts.ts";
import type { Citizen, HaulChoice, Placed } from "../types.ts";

/** A heap less than this waits, unless a load is smaller. */
const HEAP_LOAD = 4;

/** The highest priority of a building (conf.ts). */
const URGENT = 2;

/** What the reserves hold of an item, and what is wanted of it. */
interface Level {
  /** 1: none in the reserves; 0: as much as wanted. */
  lack: number;
  /** At its production limit. */
  full: boolean;
}

interface Candidate {
  p: Placed;
  kind: "collect" | "heap" | "feed";
  /** Fill and wait: the score before the walk. */
  worth: number;
  /** The best the score can be: the walk is at least the way to `p`. */
  most: number;
}

interface Best {
  priority: number;
  score: number;
  work: Placed | null;
  start: () => boolean;
}

interface Search {
  c: Ctx;
  cit: Citizen;
  at: number;
  /** His load, and it with the beasts of his relay. */
  carry: number;
  load: number;
  w: HaulChoice;
  group: Group | null;
  sources: Placed[];
  /** What the linked reserves hold and are brought, by item: counted once for a choice. */
  held: Map<string, { have: number; given: number }>;
  depots?: Placed[];
}

/** The pieces of `item` in the linked reserves (on their way included), and the places given to it (0: not limited by stacks). */
function held(x: Search, item: string) {
  let v = x.held.get(item);
  if (v) return v;
  x.depots ??= x.sources.filter((d) => buildOf(x.c.rules, d.build)?.role === "depot");
  const coming = promisedBy(x.c, x.cit).stores;
  let have = 0, given = 0, open = false;
  for (const d of x.depots) {
    have += amountOf(d.store, item) + (coming.get(d.id)?.get(item) ?? 0);
    // one reserve with no stacks set takes it without a number
    if (d.conf?.stacks) given += (d.conf.stacks[item] ?? 0) * STORE_STACK;
    else if (takes(x.c.rules, d, item)) open = true;
  }
  x.held.set(item, v = { have, given: open ? 0 : given });
  return v;
}

/** How short the reserves are of `item`, made by `p`: against its given stacks or its production limit (else one stack). */
function levelOf(x: Search, p: Placed, item: string): Level {
  const { have, given } = held(x, item);
  const limit = limitIn(x.c.s, x.c.rules, p, item, (a, b) => reachable(x.c, a).has(b));
  const target = limit === null ? given || STORE_STACK : given ? Math.min(given, limit) : limit;
  // (full stacks need no rule here: nothing is fetched without room for it)
  return { lack: Math.max(0, 1 - have / Math.max(1, target)), full: limit !== null && have >= limit };
}

function isBlocked(x: Search, p: Placed): boolean {
  const def = buildOf(x.c.rules, p.build)!;
  return (def.tableOf ? tickedBuilds(x.c.rules, p) : [def]).some((b) => !outputRoom(p, b.workshop!, outCapOf(x.c.s, x.c.rules, p, b.workshop!)));
}

/** How much `p` is worth emptying (0 to 1); null: not now. */
function collectShare(x: Search, p: Placed): number | null {
  const left = leftAt(x.c, x.cit, p);
  if (left <= 0) return null;
  const w = buildOf(x.c.rules, p.build)!.workshop!, blocked = isBlocked(x, p);
  // (half a load passes `collectFrom` for sure: it is not asked, it is long)
  if (!blocked && left < Math.ceil(loadOf(x.c, x.cit) / 2) && left < collectFrom(x.c, x.cit, p, x.carry)) return null;
  let lack = 0, wanted = false;
  for (const st of p.store) {
    if (x.group && !carries(x.c, x.group, st.id)) continue;
    const level = levelOf(x, p, st.id);
    if (level.full) continue;
    wanted = true;
    lack = Math.max(lack, level.lack);
  }
  if (!wanted && !isOff(p)) {
    // surplus: fetched only when it stops the workshop from making something else
    if (!blocked || !productsOf(x.c.rules, p).some((item) => !p.store.some((st) => st.id === item) && !levelOf(x, p, item).full)) return null;
  }
  const cap = outCapOf(x.c.s, x.c.rules, p, w);
  // stopped: it counts as full, whatever the reserves hold
  return blocked ? 1 : (Math.min(1, left / Math.max(1, cap)) + lack) / 2;
}

/** The by-product of `p` he would fetch, and what it is worth. */
function heapOf(x: Search, p: Placed): { item: string; share: number } | null {
  if (!x.group || !p.by?.length) return null;
  const taken = heapPickedAt(x.c, x.cit, p.id), byCap = buildOf(x.c.rules, p.build)?.workshop?.byCap;
  let best: { item: string; share: number } | null = null;
  for (const st of p.by) {
    const n = st.n - taken;
    if (n < Math.min(x.carry, HEAP_LOAD) || !carries(x.c, x.group, st.id)) continue;
    const level = levelOf(x, p, st.id), full = byCap !== undefined && st.n >= byCap;
    if (level.full && !full) continue;
    const share = ((byCap ? Math.min(1, n / byCap) : 1) + level.lack) / 2;
    if (!best || share > best.share) best = { item: st.id, share };
  }
  return best;
}

/** The input of `p` he may bring first: the most short one that wants it, and how empty it is. */
function wanted(x: Search, p: Placed) {
  const w = feedOf(x.c, p)!, out = [];
  for (const need of neededBy(x.c, x.cit, p, w)) {
    const cap = inCapOf(x.c.s, x.c.rules, p, need.id, w), coming = stocked(x.c, p, need.id, x.cit);
    if (cap - coming < Math.min(x.carry, need.n) || !wantsFeed(x.c, p, need.id, need.n, cap, coming)) continue;
    // an extra input only makes it better: half as urgent
    out.push({ need, share: Math.max(0, 1 - coming / Math.max(1, cap)) * (need.id === w.aux?.item ? 0.5 : 1) });
  }
  return out;
}

/** The priority of a trip: a quarter that waits for what its order lacks has no setting, it stands with the most urgent. */
const rankOf = (c: Ctx, p: Placed): number => buildOf(c.rules, p.build)?.grows ? URGENT : priorityOf(p);

const before = (priority: number, score: number, best: Best | null): boolean => !best || priority > best.priority || (priority === best.priority && score > best.score);

/** Notes that `p` waits for a carrier, and gives what that is worth. */
function waited(x: Search, p: Placed, share: number): number {
  return x.w.fill * share + x.w.wait * (x.c.s.time - (p.waiting ??= x.c.s.time));
}

/** All that wants a carrier, the most promising first. */
function candidates(x: Search, works: Placed[], feeds: Placed[]): Candidate[] {
  const out: Candidate[] = [];
  const add = (p: Placed, kind: Candidate["kind"], share: number) => {
    const worth = waited(x, p, share), way = distanceBetween(x.c, x.at, p.id);
    if (way !== Infinity) out.push({ p, kind, worth, most: worth - x.w.distance * way });
  };
  for (const p of works) {
    const share = collectShare(x, p);
    if (share !== null) add(p, "collect", share);
    const heap = heapOf(x, p);
    if (heap) add(p, "heap", heap.share);
  }
  for (const p of feeds) {
    const list = wanted(x, p);
    if (list.length) add(p, "feed", Math.max(...list.map((n) => n.share)));
  }
  return out.sort((a, b) => rankOf(x.c, b.p) - rankOf(x.c, a.p) || b.most - a.most || a.p.id - b.p.id);
}

/** Is there room in his storages for half a load of `item` (or the `n` there are)? Else they are full before he is back. */
const worthRoom = (x: Search, item: string, from: number, n: number): boolean => roomLeft(x.c, x.cit, item, from) >= Math.max(1, Math.min(n, Math.ceil(x.load / 2)));

/** The trip of a candidate, if it can be made and beats the best so far. */
function weigh(x: Search, k: Candidate, best: Best | null): Best | null {
  const { c, cit, at, w } = x, { p } = k, priority = rankOf(c, p);
  const score = (walk: number, worth = k.worth) => worth - w.distance * walk;
  const toWork = distanceBetween(c, at, p.id);
  if (k.kind === "feed") {
    for (const { need, share } of wanted(x, p)) {
      const worth = waited(x, p, share);
      let src: Placed | null = null, least = Infinity;
      for (const d of x.sources) {
        const from = distanceBetween(c, at, d.id);
        // the distances first: what is no shorter is not looked at
        if (from >= least || !canGive(c, cit, x.load, p, need, d)) continue;
        const walk = from + distanceBetween(c, d.id, p.id);
        if (walk < least) src = d, least = walk;
      }
      if (!src) continue;
      const s = score(least, worth), source = src;
      return before(priority, s, best) ? { priority, score: s, work: p, start: () => startFeed(c, cit, at, p, source, need.id) } : null;
    }
    return null;
  }
  if (k.kind === "heap") {
    const item = heapOf(x, p)!.item, depot = bestStoreDepot(c, cit, p.id, item);
    if (!depot) return null;
    const s = score(toWork + distanceBetween(c, p.id, depot.id));
    if (!before(priority, s, best) || !worthRoom(x, item, p.id, amountOf(p.by!, item))) return null;
    return { priority, score: s, work: p, start: () => startWalkToTake(c, cit, at, p, p.id) };
  }
  const next = nextOutput(c, cit, p);
  if (!next) return null;
  const to = bestStoreDepot(c, cit, p.id, next.id) ?? (x.group ? null : consumerOf(c, cit, p, next.id, Math.min(next.n, takesOf(c.s, c.rules, cit, placedOf(c.s, at)))));
  if (!to) return null;
  const s = score(toWork + distanceBetween(c, p.id, to.id));
  if (!before(priority, s, best) || !canCollect(c, cit, at, p) || (x.group && !worthRoom(x, next.id, p.id, next.n))) return null;
  return { priority, score: s, work: p, start: () => startCollect(c, cit, at, p) };
}

/** The exchange between reserves of the highest priority that has one, if it beats the best so far. */
function weighExchange(x: Search, best: Best | null): Best | null {
  const levels = exchangeLevels(x.c);
  if (!levels.length) return best;
  const at = exchanges(x.c, x.cit, x.at, x.load);
  for (const level of levels) {
    if (best && level < best.priority) break;
    const e: Exchange | null = at(level);
    if (!e) continue;
    const stacks = e.dest.conf?.stacks;
    const target = stacks ? (stacks[e.item] ?? 0) * STORE_STACK : buildOf(x.c.rules, e.dest.build)?.capacity ?? STORE_STACK;
    const lack = target > 0 ? Math.max(0, 1 - amountOf(e.dest.store, e.item) / target) : 1;
    const score = x.w.fill * lack - x.w.distance * (distanceBetween(x.c, x.at, e.source.id) + distanceBetween(x.c, e.source.id, e.dest.id));
    return before(level, score, best) ? { priority: level, score, work: null, start: () => startExchange(x.c, x.cit, x.at, e) } : best;
  }
  return best;
}

/** Starts the trip of the highest score. `found`: the buildings seen from where he stands. True: started. */
export function startByScore(c: Ctx, cit: Citizen, at: number, found: { works: Placed[]; order: Placed[]; sources: Placed[] }): boolean {
  const load = loadOf(c, cit);
  const x: Search = { c, cit, at, carry: takesOf(c.s, c.rules, cit, placedOf(c.s, at)), load, w: c.rules.settings.haul!.choice!, group: groupOf(c, cit), sources: found.sources, held: new Map() };
  let best: Best | null = null;
  for (const k of candidates(x, found.works, found.order)) {
    const priority = rankOf(c, k.p);
    // sorted: nothing after can beat it
    if (best && (priority < best.priority || (priority === best.priority && k.most <= best.score))) break;
    best = weigh(x, k, best) ?? best;
  }
  best = weighExchange(x, best);
  if (!best?.start()) return false;
  if (best.work) delete best.work.waiting;
  return true;
}
