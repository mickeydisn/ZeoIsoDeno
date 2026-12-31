/**
 * Trade with the neighbour villages (documents/refonte-ages/commerce.md): the routes of a trading post, the trips of
 * its merchants, and what the window and the drawing read of them. A merchant is a citizen at work at the post; its
 * trip is only a time of departure and of return. Pure.
 */
import type { Ctx } from "../ctx.ts";
import { release } from "../people/leaving.ts";
import { buildOf } from "../rules/lookup.ts";
import { along } from "../roads/trips.ts";
import { addTo, amountOf, takeFrom } from "../goods/piles.ts";
import { roomFor } from "../goods/stacks.ts";
import { traded, used } from "../goods/stats.ts";
import { dealKey, linkedStores, possible, servedByTrain, tripSeconds } from "./deals.ts";
import { tradeWay } from "./path.ts";
import type { Trader, TradeRoute } from "./types.ts";
import type { GameState, Placed, Point, Rules, Stack, Why, WorldView } from "../types.ts";

export type { OutpostView, Trader, TradeRoute, TradeTrip } from "./types.ts";

export const isPost = (rules: Rules, p: Placed): boolean => buildOf(rules, p.build)?.role === "trade";
export const tradePosts = (s: GameState, rules: Rules): Placed[] => s.placed.filter((p) => p.built && isPost(rules, p));

const postOf = (s: GameState, post: Placed | number | null | undefined): Placed | null =>
  typeof post === "number" ? s.placed.find((p) => p.id === post) ?? null : post ?? null;

/** Merchants asked for on all the routes of a post. */
export const asked = (p: Placed): number => (p.trade ?? []).reduce((n, r) => n + r.workers, 0);

/** The citizens on the road: they neither eat nor sleep before they are back. */
export function onTrip(s: GameState): Set<number> {
  const out = new Set<number>();
  for (const p of s.placed) for (const r of p.trade ?? []) for (const t of r.trips ?? []) if (t.who !== undefined && s.time < t.back) out.add(t.who);
  return out;
}

/** The points the merchants of `post` walk to this village, or null when no path goes there. */
export const tradePath = (s: GameState, rules: Rules, post: Placed | number | null, village: string, view?: WorldView): Point[] | null =>
  tradeWay(s, rules, postOf(s, post), village, view)?.points ?? null;

/** The merchants on the road now, placed from the time of their trip. */
export function tradersAt(s: GameState, rules: Rules, view?: WorldView): Trader[] {
  const out: Trader[] = [];
  for (const p of s.placed) {
    for (const r of p.trade ?? []) {
      for (const t of r.trips ?? []) {
        if (s.time >= t.back) continue;
        const way = tradeWay(s, rules, p, r.village, view);
        if (!way) continue;
        // there, then back with the goods
        const k = 2 * (s.time - t.out) / (t.back - t.out), home = k > 1, road = home ? [...way.points].reverse() : way.points;
        let length = 0;
        for (let i = 1; i < road.length; i++) length += Math.hypot(road[i].x - road[i - 1].x, road[i].y - road[i - 1].y);
        out.push({ ...along(road, (home ? k - 1 : k) * length), loaded: home, post: p.id, village: r.village });
      }
    }
  }
  return out;
}

export interface RouteSet {
  village: string;
  workers: number;
}

/** The citizens in excess of the places of a post leave the counter, the ones on the road last. */
function trim(c: Ctx, p: Placed): void {
  const places = (p.trade ?? []).reduce((n, r) => n + (r.rail ? 0 : r.workers), 0);
  const away = onTrip(c.s), crew = c.s.citizens.filter((z) => z.job === p.id).sort((a, b) => Number(away.has(a.id)) - Number(away.has(b.id)));
  for (const z of crew.slice(0, Math.max(0, crew.length - places))) release(c, z);
}

/** Sends, changes or calls back the merchants of a route. `hand`: asked by the player, the mayor leaves it alone from then on. */
export function setRoute(c: Ctx, id: number, set: RouteSet, hand = true): Why | null {
  const { s, rules } = c, settings = rules.settings.trade, p = s.placed.find((q) => q.id === id);
  const def = rules.neighbours?.find((v) => v.id === set.village);
  if (!settings || !p?.built || !isPost(rules, p) || !def || def.age > s.age) return { code: "unknown" };
  if (!Number.isInteger(set.workers) || set.workers < 0) return { code: "unknown" };
  const old = p.trade?.find((r) => r.village === set.village);
  const most = Math.min(settings.most, settings.postMost - asked(p) + (old?.workers ?? 0));
  if (set.workers > most) return { code: "trade_too_many", vars: { n: most } };
  if (set.workers > 0 && !old?.workers) {
    if (!s.tradeRoads?.[def.id]) return { code: "trade_closed" };
    if (!tradeWay(s, rules, p, def.id, c.view)) return { code: "trade_no_path" };
  }
  const route: TradeRoute = { ...old, village: def.id, workers: set.workers, ...(hand ? { hand: true as const } : {}) };
  p.trade = [...(p.trade ?? []).filter((r) => r.village !== def.id), route];
  trim(c, p);
  return null;
}

/** A route open and linked that no post has an entry for gets one merchant from the first post with a free place. */
function firstMerchants(c: Ctx, posts: Placed[]): void {
  const { s, rules } = c;
  for (const id of Object.keys(s.tradeRoads ?? {})) {
    const def = rules.neighbours?.find((v) => v.id === id);
    if (!def || def.age > s.age || servedByTrain(s, rules, id) || posts.some((p) => p.trade?.some((r) => r.village === id))) continue;
    const post = posts.find((p) => !p.conf?.off && asked(p) < rules.settings.trade!.postMost && tradeWay(s, rules, p, id, c.view));
    if (post) post.trade = [...post.trade ?? [], { village: id, workers: 1 }];
  }
}

/** Once a game second: the merchants come back with their goods, those at the counter leave again. */
export function stepTrade(c: Ctx, dt: number): void {
  const { s, rules } = c;
  if (!rules.settings.trade || s.planet || Math.floor(s.time) === Math.floor(s.time - dt)) return;
  const posts = tradePosts(s, rules);
  if (!posts.length) return;
  firstMerchants(c, posts);
  for (const p of posts) {
    if (!p.trade?.length) continue;
    const stores = linkedStores(c, p);
    for (const r of p.trade) comeBack(c, p, r, stores);
    let changed = false;
    for (const r of p.trade) {
      const rail = servedByTrain(s, rules, r.village);
      if (rail === !!r.rail) continue;
      if (rail) r.rail = true;
      else delete r.rail;
      changed = true;
    }
    if (changed) trim(c, p);
    if (p.conf?.off) continue;
    const away = onTrip(s);
    const free = s.citizens.filter((z) => z.job === p.id && z.phase === "work" && !z.stuck && !away.has(z.id));
    for (const r of p.trade) {
      while (!r.rail && free.length && (r.trips?.length ?? 0) < r.workers && leave(c, p, r, stores, free[free.length - 1].id)) free.pop();
    }
  }
}

function comeBack(c: Ctx, p: Placed, r: TradeRoute, stores: Placed[]): void {
  if (!r.trips?.length) return;
  r.trips = r.trips.filter((t) => {
    if (c.s.time < t.back) return true;
    const got: Stack[] = [];
    for (const g of t.load) {
      for (const d of stores) {
        const n = Math.min(g.n, roomFor(c.rules, d, g.id));
        if (n <= 0) continue;
        addTo(d.store, g.id, n);
        addTo(got, g.id, n);
        g.n -= n;
      }
    }
    for (const g of got) traded(c, g.id, g.n);
    if (got.length) c.events.push({ type: "tradeBack", id: p.id, village: r.village, got });
    t.load = t.load.filter((g) => g.n > 0);
    return t.load.length > 0; // the reserves are full: the rest waits with the merchant
  });
}

/** One merchant leaves for the next possible exchange after the last one made. False: it waits. */
function leave(c: Ctx, p: Placed, r: TradeRoute, stores: Placed[], who: number): boolean {
  const { s, rules } = c, def = rules.neighbours?.find((v) => v.id === r.village);
  if (!def || !s.tradeRoads?.[def.id]) return false;
  const way = tradeWay(s, rules, p, def.id, c.view);
  if (!way) return false;
  const list = def.exchanges, last = list.findIndex((x) => dealKey(x) === r.last);
  for (let k = 1; k <= list.length; k++) {
    const x = list[(last + k) % list.length], next = possible(c, stores, def.id, x);
    if ("why" in next) continue;
    let left = next.pay.n;
    for (const d of stores) {
      const take = Math.min(left, amountOf(d.store, next.pay.id) - (d.conf?.keep?.[next.pay.id] ?? 0));
      if (take <= 0) continue;
      takeFrom(d.store, next.pay.id, take);
      left -= take;
    }
    used(c, next.pay.id, next.pay.n);
    r.last = dealKey(x);
    const back = s.time + tripSeconds(s, rules.settings.trade!, def.id, way);
    r.trips = [...r.trips ?? [], { out: s.time, back, load: next.load, who, deal: r.last }];
    return true;
  }
  return false;
}
