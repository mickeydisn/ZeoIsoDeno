/**
 * The meal of a fed village. Some food is also wanted elsewhere (a workshop's input, the launch
 * pad), so the village eats in this order:
 *   1. the food of its research, then the other foods, but only what nothing else is waiting for;
 *   2. when that is not enough (a real famine) it eats anything, and says so (`famine`).
 * No citizen goes hungry while there is food that nobody else waits for.
 */
import { isOff } from "../conf.ts";
import type { Ctx } from "../ctx.ts";
import { launchNeeds } from "../goals/ending.ts";
import { mealSize } from "../people/needs.ts";
import { buildOf } from "../rules/lookup.ts";
import { used } from "../goods/stats.ts";
import { amountIn, amountOf, takeFrom } from "../goods/piles.ts";
import { fedEffect } from "../research/effects.ts";
import { builtOf } from "../kinds.ts";
import { reachable } from "../roads/links.ts";
import type { Placed } from "../types.ts";

/** Pieces of `item` kept for work: what the linked workshops still want at their input, and what the launch pad lacks. */
export function reserved(c: Ctx, item: string, depots: Placed[]): number {
  const holding = depots.filter((d) => amountOf(d.store, item) > 0);
  if (!holding.length) return 0;
  let n = 0;
  for (const p of c.s.placed) {
    if (!p.built || isOff(p)) continue;
    const def = buildOf(c.rules, p.build);
    if (def?.role === "launchpad" && !c.s.ended) n += Math.max(0, amountOf(launchNeeds(c.rules), item) - amountOf(p.store, item));
    const w = def?.workshop;
    if (w?.in.some((x) => x.id === item) && holding.some((d) => reachable(c, p.id).has(d.id))) n += Math.max(0, w.inCap - amountOf(p.input, item));
  }
  return n;
}

/** When the meal is due and the reserves hold enough food, the village eats it. */
export function stepMeal(c: Ctx) {
  const { s, rules } = c;
  const f = fedEffect(s, rules);
  if (!f || (s.fedUntil ?? 0) > s.time || !s.citizens.length) return;
  const depots = builtOf(s, rules, "depot");
  const stock = (item: string) => amountIn(depots, item);
  // what people ate by themselves since the last one counts (dailyLife.ts)
  const need = Math.max(0, mealSize(s, rules) - (s.lunches ?? 0));
  const foods = [f.item, ...(rules.settings.foods ?? []).filter((id) => id !== f.item)];
  const all = foods.map((item) => ({ item, n: stock(item) })).filter((x) => x.n > 0);
  if (all.reduce((n, x) => n + x.n, 0) < need) return;
  const free = all.map((x) => ({ item: x.item, n: Math.max(0, x.n - reserved(c, x.item, depots)) }));
  const famine = free.reduce((n, x) => n + x.n, 0) < need;
  let left = need;
  // what nobody waits for first; then, only in a famine, the rest
  for (const list of famine ? [free, all] : [free]) {
    for (const { item, n } of list) {
      const eaten = Math.min(left, n, stock(item));
      if (eaten <= 0) continue;
      let rest = eaten;
      for (const p of depots) {
        const take = Math.min(rest, amountOf(p.store, item));
        if (take <= 0) continue;
        p.store = p.store.map((x) => ({ ...x }));
        takeFrom(p.store, item, take);
        rest -= take;
      }
      left -= eaten;
      used(c, item, eaten);
      c.events.push({ type: "ate", item, n: eaten });
    }
  }
  if (famine) s.famine = true;
  else delete s.famine;
  if (s.lunches) {
    s.lunches = Math.max(0, s.lunches - mealSize(s, rules));
    if (!s.lunches) delete s.lunches;
  }
  s.fedUntil = s.time + rules.settings.mealSeconds;
}
