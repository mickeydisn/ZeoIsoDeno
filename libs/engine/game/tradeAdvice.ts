/**
 * What a mayor does about trade, one move at a time: when a village gives a good the city lacks, a road to it, a
 * trading post, a route with one merchant; a route that is of no more use is closed. A route set by the player is never
 * touched, and nothing is sold below the guard of the route (planks more than the rest). Pure.
 */
import { builtOf } from "./kinds.ts";
import { growsOf, unitsOf } from "./growLookup.ts";
import { amountOf } from "./piles.ts";
import { asked, canTrace, isPost, tradePosts } from "./tradeRoutes.ts";
import { tradeWay } from "./tradePath.ts";
import type { Action, GameState, Placed, Rules, WorldView } from "./types.ts";

export type TradeMove = Extract<Action, { type: "traceRoad" | "tradeRoute" | "growOrder" }>;

/** Under this many in the reserves the city lacks a good; from this many on it has enough of it. */
const LOW = 15, HIGH = 60;
/** Pieces of a wanted good kept at home by a route of the mayor. */
const KEEP: Record<string, number> = { plank: 60 };

export function tradeMove(s: GameState, rules: Rules, view?: WorldView): TradeMove | null {
  const settings = rules.settings.trade;
  if (!settings || s.planet || !rules.neighbours?.length) return null;
  const depots = builtOf(s, rules, "depot"), stock = (id: string) => depots.reduce((n, p) => n + amountOf(p.store, id), 0);
  const posts = tradePosts(s, rules), villages = rules.neighbours.filter((v) => v.age <= s.age);
  // what stands: closed when the city has enough, opened again when it lacks
  for (const p of posts) {
    for (const r of p.trade ?? []) {
      const def = villages.find((v) => v.id === r.village);
      if (r.hand || !def) continue;
      const set = (workers: number): TradeMove => ({ type: "tradeRoute", id: p.id, village: r.village, workers });
      if (r.workers && def.gives.every((g) => stock(g.id) >= HIGH)) return set(0);
      if (!r.workers && def.gives.some((g) => stock(g.id) < LOW) && asked(p) < settings.postMost) return set(1);
    }
  }
  const taken = new Set(posts.flatMap((p) => (p.trade ?? []).map((r) => r.village)));
  const keepOf = (id: string) => Math.max(KEEP[id] ?? 0, settings.keep);
  const wish = villages.filter((v) =>
    !taken.has(v.id) && v.gives.some((g) => stock(g.id) < LOW) && v.wants.every((w) => stock(w.id) >= keepOf(w.id) + w.n)
  );
  for (const v of wish) {
    const post = posts.find((p) => asked(p) < settings.postMost);
    if (!tradeWay(s, rules, post ?? null, v.id, view)) {
      if (!canTrace(s, rules, v.id, view) && (post || newPost(s, rules, stock))) return { type: "traceRoad", id: v.id };
      continue;
    }
    if (post) return { type: "tradeRoute", id: post.id, village: v.id, workers: 1, keep: Math.max(...v.wants.map((w) => keepOf(w.id))) };
    const order = newPost(s, rules, stock);
    if (order) return order;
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
