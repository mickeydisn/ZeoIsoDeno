/**
 * What a mayor does about trade, one move at a time and at the player's prices: when a village gives a good the city
 * lacks, a paid route to it, a trading post; its exchanges switched on and off, its merchant sent or kept home, its
 * outpost grown when the stock is well above the price. What the player set is never touched. Pure.
 */
import { builtOf } from "../kinds.ts";
import { growsOf, unitsOf } from "../growing/lookup.ts";
import { amountIn } from "../goods/piles.ts";
import { dealsOf } from "./deals.ts";
import { canGrow, canOpen } from "./outposts.ts";
import { asked, isPost, tradePosts } from "./routes.ts";
import { tradeWay } from "./path.ts";
import type { Action, GameState, Placed, Rules, Stack, WorldView } from "../types.ts";

export type TradeMove = Extract<Action, { type: "openRoute" | "tradeRoute" | "setDeal" | "growOutpost" | "growOrder" }>;

/** Under this many in the reserves the city lacks a good; from this many on it has enough of it. */
const LOW = 15, HIGH = 60;
/** Pieces of a wanted good kept at home by an exchange of the mayor. */
const KEEP: Record<string, number> = { plank: 60 }, USUAL = 20;

export function tradeMove(s: GameState, rules: Rules, view?: WorldView): TradeMove | null {
  const settings = rules.settings.trade;
  if (!settings || s.planet || !rules.neighbours?.length) return null;
  const depots = builtOf(s, rules, "depot"), stock = (id: string) => amountIn(depots, id);
  const posts = tradePosts(s, rules), villages = rules.neighbours.filter((v) => v.age <= s.age);
  const open = villages.filter((v) => s.tradeRoads?.[v.id]);
  const keepOf = (id: string) => KEEP[id] ?? USUAL;
  // the exchanges of the open routes: shut when the city has enough, opened when it lacks
  for (const v of open) {
    for (const d of dealsOf(s, rules, v.id, depots)) {
      if (s.neighbours?.[v.id]?.deals?.[d.key]?.hand) continue;
      const move = { type: "setDeal" as const, village: v.id, deal: d.key };
      if (d.on && stock(d.give.id) >= HIGH) return { ...move, on: false };
      const keep = keepOf(d.want.id);
      if (!d.on && d.open && stock(d.give.id) < LOW && stock(d.want.id) >= keep + d.want.n) return { ...move, on: true, keep };
    }
  }
  // the merchants: home when nothing is exchanged
  for (const p of posts) {
    for (const r of p.trade ?? []) {
      if (r.hand || !open.some((v) => v.id === r.village)) continue;
      const wanted = dealsOf(s, rules, r.village, depots).some((d) => d.on);
      const set = (workers: number): TradeMove => ({ type: "tradeRoute", id: p.id, village: r.village, workers });
      if (r.workers && !wanted) return set(0);
      if (!r.workers && wanted && asked(p) < settings.postMost) return set(1);
    }
  }
  const taken = new Set(posts.flatMap((p) => (p.trade ?? []).map((r) => r.village)));
  const margin = (cost: Stack[], times = 1) => cost.every((c) => stock(c.id) >= c.n * times + LOW);
  for (const v of villages) {
    const useful = v.exchanges.some((x) => (x.size ?? 1) === 1 && stock(x.give.id) < LOW && stock(x.want.id) >= keepOf(x.want.id) + x.want.n);
    const linked = !!tradeWay(s, rules, null, v.id, view), isOpen = !!s.tradeRoads?.[v.id];
    // a route cut is laid again, free
    if ((isOpen ? !linked : useful && margin(v.road)) && !canOpen(s, rules, v.id, view)) {
      if (isOpen || posts.length || newPost(s, rules, stock)) return { type: "openRoute", id: v.id };
    }
    if (useful && isOpen && linked && !taken.has(v.id) && !posts.some((p) => asked(p) < settings.postMost)) {
      const order = newPost(s, rules, stock);
      if (order) return order;
    }
  }
  for (const v of open) {
    const price = settings.grow[(s.neighbours?.[v.id]?.size ?? 1) - 1];
    if (price && margin(price, 3) && dealsOf(s, rules, v.id, depots).some((d) => d.on) && !canGrow(s, rules, v.id, view)) return { type: "growOutpost", id: v.id };
  }
  return null;
}

/** The order of one trading post, in a storage quarter that has none; null: one is on its way, or none can be paid. */
function newPost(s: GameState, rules: Rules, stock: (id: string) => number): TradeMove | null {
  const free: { p: Placed; kind: string }[] = [];
  for (const p of s.placed) {
    if (!p.grow || !p.built) continue;
    const kind = growsOf(rules, p)?.kinds.find((k) => k.gives?.work && isPost(rules, { ...p, build: k.gives.work.build }));
    if (!kind) continue;
    const units = [...unitsOf(p.grow.done), ...unitsOf(p.grow.order?.units ?? [])];
    if (units.includes(kind.id)) {
      // ordered and not there yet: wait for it
      if (!s.placed.some((q) => q.part?.of === p.id && q.part.kind === kind.id && q.built)) return null;
    } else if (p.grow.grown.length && !p.grow.order && kind.cost.every((c) => stock(c.id) >= c.n)) free.push({ p, kind: kind.id });
  }
  const [first] = free;
  return first ? { type: "growOrder", id: first.p.id, units: [{ kind: first.kind, n: 1 }] } : null;
}
