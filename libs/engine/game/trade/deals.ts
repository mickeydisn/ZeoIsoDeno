/**
 * The exchanges of a village: how each is set (`NeighbourState.deals`), what one trip of it pays and brings, and whether
 * a merchant could leave for it now. Pure.
 */
import type { Ctx } from "../ctx.ts";
import { builtOf } from "../kinds.ts";
import { reachable } from "../roads/links.ts";
import { amountIn, amountOf } from "../goods/piles.ts";
import { roomFor, STORE_STACK } from "../goods/stacks.ts";
import { nameOf } from "../rules/lookup.ts";
import { TRADE_SOONER, villagePeople, villageRank } from "../towns/settlers.ts";
import type { TradeWay } from "./path.ts";
import type { DealSet, DealView, TradeSettings } from "./types.ts";
import type { ExchangeDef, OutpostSize } from "../types/world.ts";
import type { GameState, Placed, Rules, Stack, Why } from "../types.ts";

export const dealKey = (x: ExchangeDef): string => `${x.want.id}>${x.give.id}`;

export const outpostSize = (s: GameState, village: string): OutpostSize => s.neighbours?.[village]?.size ?? 1;

/** A train left or took goods lately: the merchants of this village stay home. */
export function servedByTrain(s: GameState, rules: Rules, village: string): boolean {
  const rail = s.neighbours?.[village]?.rail;
  return rail !== undefined && !!rules.settings.trade && s.time - rail <= rules.settings.trade.railRest;
}

/** Whole pieces: never one more than what is due. */
export const whole = (n: number): number => Math.floor(n + 1e-9);

/** How many times its goods a village gives: more with its rank, and with the choice of crafts. */
function bonus(s: GameState, rules: Rules, village: string): number {
  const { rankMore, craftMore } = rules.settings.trade!;
  return 1 + rankMore * villageRank(villagePeople(s, village)) + (s.neighbours?.[village]?.choice === "craft" ? craftMore : 0);
}

/** What one trip pays and brings: more for a larger outpost. */
export function dealAmounts(s: GameState, rules: Rules, village: string, x: ExchangeDef): { want: Stack; give: Stack } {
  const size = outpostSize(s, village);
  return { want: { id: x.want.id, n: x.want.n * size }, give: { id: x.give.id, n: whole(x.give.n * size * bonus(s, rules, village)) } };
}

export const tripSeconds = (s: GameState, settings: TradeSettings, village: string, way: TradeWay): number =>
  Math.ceil((2 * way.dirt / settings.speed + settings.stay) * (s.neighbours?.[village]?.choice === "trade" ? TRADE_SOONER : 1));

/** The reserves a path links to the post; without a post, all of them. */
export function linkedStores(c: Ctx, post: Placed | null): Placed[] {
  const all = builtOf(c.s, c.rules, "depot");
  if (!post) return all;
  const linked = reachable(c, post.id);
  return all.filter((d) => linked.has(d.id));
}

const count = (list: readonly Stack[], item: string): number => list.reduce((n, x) => n + (x.id === item ? x.n : 0), 0);

/** What waits at the dock of a village or rides the trains of its line. */
export const onTheWay = (s: GameState, village: string, item: string): number =>
  count(s.neighbours?.[village]?.dock ?? [], item) +
  (s.mono?.trains ?? []).reduce((n, t) => n + (s.mono!.lines.some((l) => l.id === t.line && l.trade === village) ? count(t.cargo, item) : 0), 0);

/** What is already coming to the city: with the merchants, and what the villages gave to the trains. */
export function coming(s: GameState, rules: Rules, item: string): number {
  let n = 0;
  for (const p of s.placed) for (const r of p.trade ?? []) for (const t of r.trips ?? []) n += amountOf(t.load, item);
  for (const v of rules.neighbours ?? []) if (v.exchanges.some((x) => x.give.id === item)) n += onTheWay(s, v.id, item);
  return n;
}

function setOf(s: GameState, rules: Rules, village: string, x: ExchangeDef): { on: boolean; keep: number; limit: number; auto: boolean; hand: boolean } {
  const set = s.neighbours?.[village]?.deals?.[dealKey(x)], stack = (rules.settings.trade?.stacks ?? 1) * STORE_STACK;
  return { on: !!set?.on, keep: set?.keep ?? stack, limit: set?.limit ?? stack, auto: set?.keep === undefined && set?.limit === undefined, hand: !!set?.hand };
}

export const held = (stores: Placed[], item: string): number => stores.reduce((n, p) => n + Math.min(amountOf(p.store, item), p.conf?.keep?.[item] ?? 0), 0);

/** What a trip of this exchange would pay and bring now, or why no merchant leaves for it. */
export function possible(c: Ctx, stores: Placed[], village: string, x: ExchangeDef): { pay: Stack; load: Stack[] } | { why: Why } {
  const { s, rules } = c, set = setOf(s, rules, village, x), size = x.size ?? 1;
  if (size > outpostSize(s, village)) return { why: { code: "trade_small", vars: { n: size } } };
  if (!set.on) return { why: { code: "trade_no_deal" } };
  const { want, give } = dealAmounts(s, rules, village, x);
  if (amountIn(stores, want.id) - held(stores, want.id) - set.keep < want.n) {
    return { why: { code: "trade_no_wants", vars: { item: nameOf(rules, want.id), need: want.n + set.keep } } };
  }
  const under = set.limit - amountIn(stores, give.id) - coming(s, rules, give.id);
  if (under <= 0) return { why: { code: "trade_full_limit" } };
  const n = Math.min(give.n, under, stores.reduce((a, p) => a + roomFor(rules, p, give.id), 0));
  // less room, less paid
  return n > 0 ? { pay: { id: want.id, n: Math.ceil(want.n * n / give.n) }, load: [{ id: give.id, n }] } : { why: { code: "trade_full_store" } };
}

/** The exchanges that are on and open, one at a time (no size factor): what the trains serve. What is given is not rounded: many go at once. */
export function onDeals(s: GameState, rules: Rules, village: string): { want: Stack; give: Stack; keep: number; limit: number }[] {
  const def = rules.neighbours?.find((v) => v.id === village);
  return (def?.exchanges ?? []).flatMap((x) => {
    const { on, keep, limit } = setOf(s, rules, village, x);
    return on && (x.size ?? 1) <= outpostSize(s, village) ? [{ want: x.want, give: { id: x.give.id, n: x.give.n * bonus(s, rules, village) }, keep, limit }] : [];
  });
}

export function dealsOf(s: GameState, rules: Rules, village: string, stores?: Placed[]): DealView[] {
  const def = rules.neighbours?.find((v) => v.id === village);
  if (!def) return [];
  const c: Ctx = { s, rules, events: [] }, list = stores ?? linkedStores(c, null);
  return def.exchanges.map((x) => {
    const { hand: _, ...set } = setOf(s, rules, village, x), { want, give } = dealAmounts(s, rules, village, x), size = x.size ?? 1;
    const open = size <= outpostSize(s, village), next = possible(c, list, village, x);
    const why = "why" in next && !(open && !set.on) ? next.why : null;
    return { key: dealKey(x), want, give, size, open, ...set, haveWant: amountIn(list, want.id), haveGive: amountIn(list, give.id), why };
  });
}

export interface DealChange {
  village: string;
  deal: string;
  on?: boolean;
  keep?: number | null;
  limit?: number | null;
}

/** Sets an exchange. `hand`: asked by the player, the mayor leaves it alone from then on. */
export function setDeal(c: Ctx, change: DealChange, hand = true): Why | null {
  const { s, rules } = c, def = rules.neighbours?.find((v) => v.id === change.village);
  const x = def?.exchanges.find((e) => dealKey(e) === change.deal);
  if (!rules.settings.trade || !def || def.age > s.age || !x) return { code: "unknown" };
  const count = (n: unknown) => n === undefined || n === null || (typeof n === "number" && Number.isInteger(n) && n >= 0);
  if (!count(change.keep) || !count(change.limit)) return { code: "unknown" };
  const size = x.size ?? 1;
  if (change.on && size > outpostSize(s, def.id)) return { code: "trade_small", vars: { n: size } };
  const state = s.neighbours?.[def.id] ?? { trust: 0, trades: 0, nextAt: 0 };
  const set: DealSet = { ...state.deals?.[change.deal] };
  if (!hand && set.hand) return null;
  if (change.on !== undefined) set.on = !!change.on;
  for (const k of ["keep", "limit"] as const) {
    if (change[k] === null) delete set[k];
    else if (change[k] !== undefined) set[k] = change[k];
  }
  if (hand) set.hand = true;
  s.neighbours = { ...s.neighbours, [def.id]: { ...state, deals: { ...state.deals, [change.deal]: set } } };
  return null;
}
