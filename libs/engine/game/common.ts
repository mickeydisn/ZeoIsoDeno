/**
 * What the handlers of the actions share: the refusal, a few checks, and the bag that receives.
 * Used by state.ts and by the modules of the actions (paths.ts, research.ts, orderActions.ts...).
 */
import type { Ctx } from "./ctx.ts";
import { add } from "./inventory.ts";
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
