/**
 * Trade with the neighbour villages (documents/refonte-ages/commerce.md): the routes of a trading post, the trips of
 * its merchants, and what the window and the drawing read of them. A merchant is a citizen at work at the post; its
 * trip is only a time of departure and of return. Pure.
 */
import type { Ctx } from "../ctx.ts";
import { release } from "../people/leaving.ts";
import { pileLimit } from "../goods/limits.ts";
import { reachable } from "../roads/links.ts";
import { builtOf } from "../kinds.ts";
import { addTo, amountIn, amountOf, takeFrom } from "../goods/piles.ts";
import { buildOf, nameOf } from "../rules/lookup.ts";
import { along } from "../roads/trips.ts";
import { CRAFT_MORE, TRADE_SOONER, villagePeople, villageRank } from "../towns/settlers.ts";
import { roomFor } from "../goods/stacks.ts";
import { made, used } from "../goods/stats.ts";
import { tradeWay, type TradeWay, villageDoor } from "./path.ts";
import type { RouteView, Trader, TradeRoute, TradeSettings } from "./types.ts";
import type { GameState, Placed, Point, Rules, Stack, Why, WorldView } from "../types.ts";

export type { RouteView, Trader, TradeRoute, TradeTrip } from "./types.ts";
export { canTrace, traceRoad } from "./trace.ts";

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

/** What a village gives a trip: its goods once for each of its ranks, more of them where it chose its crafts. */
export function tradeGoods(s: GameState, rules: Rules, village: string): Stack[] {
  const def = rules.neighbours?.find((v) => v.id === village);
  if (!def) return [];
  const rank = Math.max(1, villageRank(villagePeople(s, village))), more = s.neighbours?.[village]?.choice === "craft" ? CRAFT_MORE : 1;
  return def.gives.map((g) => ({ id: g.id, n: Math.ceil(g.n * rank * more) }));
}

const tripSeconds = (s: GameState, settings: TradeSettings, village: string, way: TradeWay): number =>
  Math.ceil((2 * way.dirt / settings.speed + settings.stay) * (s.neighbours?.[village]?.choice === "trade" ? TRADE_SOONER : 1));

/** The points the merchants of `post` walk to this village, or null when no path goes there. */
export const tradePath = (s: GameState, rules: Rules, post: Placed | number | null, village: string, view?: WorldView): Point[] | null =>
  tradeWay(s, rules, postOf(s, post), village, view)?.points ?? null;

/** The reserves a path links to the post. */
function linkedStores(c: Ctx, post: Placed | null): Placed[] {
  const all = builtOf(c.s, c.rules, "depot");
  if (!post) return all;
  const linked = reachable(c, post.id);
  return all.filter((d) => linked.has(d.id));
}

const stockIn = (stores: Placed[], item: string): number => amountIn(stores, item);
const held = (stores: Placed[], item: string): number => stores.reduce((n, p) => n + Math.min(amountOf(p.store, item), p.conf?.keep?.[item] ?? 0), 0);
const roomIn = (c: Ctx, stores: Placed[], item: string): number => stores.reduce((n, p) => n + roomFor(c.rules, p, item), 0);

/** What the merchants of the city are already bringing of an item. */
function coming(s: GameState, item: string): number {
  let n = 0;
  for (const p of s.placed) for (const r of p.trade ?? []) for (const t of r.trips ?? []) n += amountOf(t.load, item);
  return n;
}

const limitOfRoute = (s: GameState, rules: Rules, route: TradeRoute | undefined, item: string): number =>
  route?.limits?.[item] ?? pileLimit(s, rules, item);

/** What a trip would bring now, or why the merchant waits. */
function nextLoad(c: Ctx, stores: Placed[], route: TradeRoute): { load: Stack[] } | { why: Why } {
  const { s, rules } = c, def = rules.neighbours!.find((v) => v.id === route.village)!, keep = route.keep ?? rules.settings.trade!.keep;
  for (const w of def.wants) {
    if (stockIn(stores, w.id) - held(stores, w.id) - keep < w.n) return { why: { code: "trade_no_wants", vars: { item: nameOf(rules, w.id), need: w.n + keep } } };
  }
  let full = false;
  const load = tradeGoods(s, rules, route.village).flatMap((g) => {
    const under = limitOfRoute(s, rules, route, g.id) - stockIn(stores, g.id) - coming(s, g.id);
    const n = Math.min(g.n, under, roomIn(c, stores, g.id));
    if (under > 0 && n <= 0) full = true;
    return n > 0 ? [{ id: g.id, n }] : [];
  });
  return load.length ? { load } : { why: { code: full ? "trade_full_store" : "trade_full_limit" } };
}

/** Every village of the ages reached, seen from `post` (its number or itself; null: from the city, no route). */
export function tradeViews(s: GameState, rules: Rules, post: Placed | number | null, view?: WorldView): RouteView[] {
  const settings = rules.settings.trade;
  if (!settings || s.planet) return [];
  const p = postOf(s, post), c: Ctx = { s, rules, events: [], view }, stores = linkedStores(c, p);
  return (rules.neighbours ?? []).filter((v) => v.age <= s.age).map((def) => {
    const route = p?.trade?.find((r) => r.village === def.id), workers = route?.workers ?? 0;
    const way = tradeWay(s, rules, p, def.id, view), seconds = way ? tripSeconds(s, settings, def.id, way) : 0;
    const gives = tradeGoods(s, rules, def.id);
    let why: Why | null = !way ? { code: "trade_no_path" } : !p ? { code: "trade_no_post" } : !workers ? { code: "trade_no_worker" } : null;
    if (!why) {
      const next = nextLoad(c, stores, route!);
      why = "why" in next ? next.why : s.citizens.some((z) => z.job === p!.id) ? null : { code: "trade_no_worker" };
    }
    return {
      village: def.id,
      name: def.name,
      at: villageDoor(s, rules, def.id, view)!,
      linked: !!way,
      tiles: way?.tiles ?? 0,
      seconds,
      wants: def.wants,
      gives,
      workers,
      most: Math.max(0, Math.min(settings.most, settings.postMost - (p ? asked(p) - workers : 0))),
      limits: gives.map((g) => ({ item: g.id, limit: limitOfRoute(s, rules, route, g.id), auto: route?.limits?.[g.id] === undefined, have: stockIn(stores, g.id) })),
      perMin: seconds && workers ? gives.map((g) => ({ id: g.id, n: Math.round(g.n * workers * 600 / seconds) / 10 })) : [],
      why,
    };
  });
}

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
  limits?: Record<string, number | null>;
  keep?: number;
}

/** Opens, changes or closes a route. `hand`: asked by the player, the mayor leaves it alone from then on. */
export function setRoute(c: Ctx, id: number, set: RouteSet, hand = true): Why | null {
  const { s, rules } = c, settings = rules.settings.trade, p = s.placed.find((q) => q.id === id);
  const def = rules.neighbours?.find((v) => v.id === set.village);
  if (!settings || !p?.built || !isPost(rules, p) || !def || def.age > s.age) return { code: "unknown" };
  const count = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
  if (!count(set.workers) || (set.keep !== undefined && !count(set.keep))) return { code: "unknown" };
  const old = p.trade?.find((r) => r.village === set.village);
  const most = Math.min(settings.most, settings.postMost - asked(p) + (old?.workers ?? 0));
  if (set.workers > most) return { code: "trade_too_many", vars: { n: most } };
  if (set.workers > 0 && !old?.workers && !tradeWay(s, rules, p, set.village, c.view)) return { code: "trade_no_path" };
  const limits = { ...old?.limits };
  for (const [item, n] of Object.entries(set.limits ?? {})) {
    if (!def.gives.some((g) => g.id === item) || (n !== null && !count(n))) return { code: "unknown" };
    if (n === null) delete limits[item];
    else limits[item] = n;
  }
  const route: TradeRoute = { ...old, village: set.village, workers: set.workers, ...(set.keep !== undefined ? { keep: set.keep } : {}), ...(hand ? { hand: true as const } : {}) };
  if (Object.keys(limits).length) route.limits = limits;
  else delete route.limits;
  p.trade = [...(p.trade ?? []).filter((r) => r.village !== set.village), route];
  // those in excess leave the counter, the ones on the road last
  const away = onTrip(s), crew = s.citizens.filter((z) => z.job === p.id).sort((a, b) => Number(away.has(a.id)) - Number(away.has(b.id)));
  for (const z of crew.slice(0, Math.max(0, crew.length - asked(p)))) release(c, z);
  return null;
}

/** Once a game second: the merchants come back with their goods, those at the counter leave again. */
export function stepTrade(c: Ctx, dt: number): void {
  const { s, rules } = c;
  if (!rules.settings.trade || s.planet || Math.floor(s.time) === Math.floor(s.time - dt)) return;
  const posts = tradePosts(s, rules).filter((p) => p.trade?.length);
  if (!posts.length) return;
  const away = onTrip(s);
  for (const p of posts) {
    const stores = linkedStores(c, p);
    for (const r of p.trade!) comeBack(c, p, r, stores);
    if (p.conf?.off) continue;
    const free = s.citizens.filter((z) => z.job === p.id && z.phase === "work" && !z.stuck && !away.has(z.id));
    for (const r of p.trade!) {
      while (free.length && (r.trips?.length ?? 0) < r.workers && leave(c, p, r, stores, free[free.length - 1].id)) free.pop();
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
    for (const g of got) made(c, g.id, g.n);
    if (got.length) c.events.push({ type: "tradeBack", id: p.id, village: r.village, got });
    t.load = t.load.filter((g) => g.n > 0);
    return t.load.length > 0; // the reserves are full: the rest waits with the merchant
  });
}

/** One merchant leaves, with what the village wants. False: it waits. */
function leave(c: Ctx, p: Placed, r: TradeRoute, stores: Placed[], who: number): boolean {
  const { s, rules } = c, way = tradeWay(s, rules, p, r.village, c.view);
  if (!way) return false;
  const next = nextLoad(c, stores, r);
  if ("why" in next) return false;
  for (const w of rules.neighbours!.find((v) => v.id === r.village)!.wants) {
    let left = w.n;
    for (const d of stores) {
      const take = Math.min(left, amountOf(d.store, w.id) - (d.conf?.keep?.[w.id] ?? 0));
      if (take <= 0) continue;
      takeFrom(d.store, w.id, take);
      left -= take;
    }
    used(c, w.id, w.n);
  }
  r.trips = [...r.trips ?? [], { out: s.time, back: s.time + tripSeconds(s, rules.settings.trade!, r.village, way), load: next.load, who }];
  return true;
}
