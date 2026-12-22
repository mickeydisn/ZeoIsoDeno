/**
 * What the handlers of the actions share: the refusal, a few checks, and the bag that receives.
 * Used by state.ts and by the modules of the actions (paths.ts, research.ts, orderActions.ts...).
 */
import type { Ctx } from "./ctx.ts";
import { add, count, pay } from "./inventory.ts";
import { buildOf } from "./rules.ts";
import { used } from "./stats.ts";
import { amountOf, takeFrom } from "./walking.ts";
import type { GameState, Point } from "./types.ts";

export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const placedOf = (s: GameState, id: number) => s.placed.find((p) => p.id === id);
export const finite = (...n: unknown[]) => n.every((v) => typeof v === "number" && Number.isFinite(v));

export class Refusal {
  /** `keep`: the refusal still keeps what it learned (the state is not given back untouched). */
  constructor(readonly code: string, readonly vars: Record<string, string | number> = {}, readonly keep = false) {}
}

/** The bag takes `n` of `item`, or the action is refused. */
export function give(c: Ctx, item: string, n: number) {
  const r = add(c.s.inventory, c.rules.items, item, n);
  if (r.left > 0) throw new Refusal("bag_full");
  c.s.inventory = r.inv;
  c.events.push({ type: "gain", item, n });
}

/** Takes `n` of `item` from the bag, then from the reserves (the caller checked that they are there). */
export function spend(c: Ctx, item: string, n: number) {
  const { s, rules } = c;
  const fromBag = Math.min(n, count(s.inventory, item));
  if (fromBag > 0) s.inventory = pay(s.inventory, [{ id: item, n: fromBag }])!;
  let left = n - fromBag;
  for (const p of s.placed) {
    if (left <= 0) break;
    if (!p.built || buildOf(rules, p.build)?.role !== "depot") continue;
    const k = Math.min(left, amountOf(p.store, item));
    if (k > 0) takeFrom(p.store, item, k);
    left -= k;
  }
  used(c, item, n);
}
