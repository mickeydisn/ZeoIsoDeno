/** The actions on the orders of the capsule: take one, drop it, choose a plan or refuse them. */
import { Refusal } from "./common.ts";
import type { Ctx } from "./ctx.ts";
import { offeredPlans, openOrders } from "./goals/objectives.ts";
import { learn, startNext } from "./research/research.ts";
import { unlockOf } from "./rules/lookup.ts";

// ---------- orders of the capsule ----------

export function takeOrder(c: Ctx, id: string) {
  const { s, rules } = c;
  if (s.offer && offeredPlans(s, rules).length) throw new Refusal("order_choose");
  if (s.order) throw new Refusal("order_busy");
  if (!openOrders(s, rules).some((o) => o.id === id)) throw new Refusal("order_unknown");
  s.order = { id, held: 0 };
}

export function dropOrder(c: Ctx) {
  if (!c.s.order) throw new Refusal("order_none");
  delete c.s.order;
}

/** No plan is wanted: they all stay to be researched the normal way. */
export function refusePlans(c: Ctx) {
  const n = offeredPlans(c.s, c.rules).length;
  if (!n) throw new Refusal("plan_unknown");
  delete c.s.offer;
  c.s.plansRefused = (c.s.plansRefused ?? 0) + n;
}

/**
 * The plan chosen is known at once, whatever its age and the researches it needs. It leaves the
 * line of the next researches; if it was the one running, the next one starts.
 */
export function choosePlan(c: Ctx, id: string) {
  const { s, rules } = c;
  const u = unlockOf(rules, id);
  if (!u || !offeredPlans(s, rules).includes(id)) throw new Refusal("plan_unknown");
  delete s.offer;
  s.studies = s.studies.filter((x) => x !== id);
  const running = s.research?.unlock === id;
  if (running) s.research = null;
  learn(c, u);
  if (running) startNext(c);
}
