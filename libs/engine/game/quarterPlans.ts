/**
 * Quarter plans (from `settings.quarters.from.plans`): a quarter is kept as a list of blocks and given to others of its
 * family; a quarter with a plan orders its next block by itself when its queue is empty and the reserves hold the price
 * over what the player's orders and the monument under way still wait for. Also the lots. Pure.
 */
import { Refusal } from "./common.ts";
import type { Ctx } from "./ctx.ts";
import { growOrder } from "./growing.ts";
import { builtOf, placedOf } from "./kinds.ts";
import { buildOf } from "./rulesLookup.ts";
import { amountOf } from "./piles.ts";
import type { GameState, Placed, QuarterPlan, Rules, Stack } from "./types.ts";
import { growCost, growsOf, kindOf, merged, unitsOf } from "./growLookup.ts";
import { growMissing } from "./growPay.ts";

/** Blocks of one kind ordered in one gesture at this age. */
export function lotOf(s: GameState, rules: Rules): number {
  const lots = rules.settings.quarters?.lots;
  return lots?.[Math.min(s.age, lots.length) - 1] || 1;
}

/** May the player keep and give plans now? */
export const plansOpen = (s: GameState, rules: Rules): boolean => !!rules.settings.quarters && s.age >= rules.settings.quarters.from.plans;

function open(c: Ctx): void {
  const q = c.rules.settings.quarters;
  if (!q) throw new Refusal("unknown");
  if (c.s.age < q.from.plans) throw new Refusal("plan_age", { n: q.from.plans });
}

const quarterAt = (c: Ctx, id: number) => {
  const p = placedOf(c.s, id), g = p?.grow && growsOf(c.rules, p);
  if (!p || !g?.family) throw new Refusal("unknown");
  return { p, g, family: g.family };
};

/** Keeps the blocks of the quarter `id`, grown then ordered, as a plan. */
export function planSave(c: Ctx, id: number, name: string): void {
  open(c);
  const { p, family } = quarterAt(c, id);
  const blocks = unitsOf([...p.grow!.done, ...p.grow!.order?.units ?? []]), label = typeof name === "string" ? name.trim().slice(0, 40) : "";
  if (!blocks.length) throw new Refusal("plan_empty");
  const plan = (c.s.plans ?? []).reduce((n, x) => Math.max(n, x.id), 0) + 1;
  c.s.plans = [...c.s.plans ?? [], { id: plan, name: label || `Plan ${plan}`, family, blocks }];
  c.events.push({ type: "planSaved", plan });
}

/** Gives a plan to the quarter `id`, or takes it back (null: allowed at any age). */
export function planUse(c: Ctx, id: number, plan: number | null): void {
  const { p, family } = quarterAt(c, id);
  if (plan === null) return void delete p.plan;
  open(c);
  const found = c.s.plans?.find((x) => x.id === plan);
  if (!found) throw new Refusal("unknown");
  if (found.family !== family) throw new Refusal("plan_kind");
  p.plan = plan;
}

export function planDrop(c: Ctx, plan: number): void {
  if (!c.s.plans?.some((x) => x.id === plan)) throw new Refusal("unknown");
  c.s.plans = c.s.plans.filter((x) => x.id !== plan);
  for (const p of c.s.placed) if (p.plan === plan) delete p.plan;
}

/** The blocks of the plan the quarter `p` does not have yet, in the order of the plan. */
export function planLeft(rules: Rules, p: Placed, plan: QuarterPlan): string[] {
  const g = growsOf(rules, p), have = new Map<string, number>();
  for (const d of p.grow?.done ?? []) have.set(d.kind, (have.get(d.kind) ?? 0) + d.n);
  return plan.blocks.filter((kind) => {
    const n = have.get(kind) ?? 0;
    have.set(kind, n - 1);
    return n <= 0 && !!g && !!kindOf(g, kind);
  });
}

/** What the orders, the sites and the stage of a monument under way still wait for. */
function awaited(c: Ctx): Map<string, number> {
  const out = new Map<string, number>(), add = (list: Stack[]) => list.forEach((x) => out.set(x.id, (out.get(x.id) ?? 0) + x.n));
  for (const p of c.s.placed) {
    if (p.grow?.order) add(growMissing(c.rules, p, p.input));
    if (p.due) add(p.due);
    else {
      const stages = !p.built ? buildOf(c.rules, p.build)?.stages : undefined;
      if (stages) add(stages[p.stage ?? 0]?.cost ?? []);
    }
    if (p.rise) add(p.rise.due);
  }
  return out;
}

/** Once a game second: each quarter with a plan and an empty queue orders its next block, when the reserves can pay it. */
export function stepPlans(c: Ctx, dt: number): void {
  const { s, rules } = c;
  if (!s.plans?.length || !plansOpen(s, rules) || Math.floor(s.time) === Math.floor(s.time - dt)) return;
  let wanted: Map<string, number> | undefined;
  for (const p of s.placed) {
    const plan = p.plan === undefined ? undefined : s.plans.find((x) => x.id === p.plan);
    const grow = p.grow, g = plan && growsOf(rules, p);
    if (!plan || !g || !grow || !p.built || !grow.grown.length || grow.order?.units.length || grow.cut || grow.redo) continue;
    wanted ??= awaited(c);
    const depots = builtOf(s, rules, "depot").filter((d) => d.built);
    const free = (id: string) => depots.reduce((n, d) => n + amountOf(d.store, id), 0) - (wanted!.get(id) ?? 0);
    for (const kind of new Set(planLeft(rules, p, plan))) {
      const cost = growCost(g, [{ kind, n: 1 }], merged(unitsOf(grow.done)));
      if (cost.some((x) => free(x.id) < x.n)) break; // the plan keeps its order: it waits for this one
      try {
        growOrder(c, p.id, [{ kind, n: 1 }]);
      } catch (e) {
        if (!(e instanceof Refusal)) throw e;
        continue; // not allowed here yet (locked, no room for it): the next of the plan
      }
      for (const x of cost) wanted.set(x.id, (wanted.get(x.id) ?? 0) + x.n);
      break;
    }
  }
}
