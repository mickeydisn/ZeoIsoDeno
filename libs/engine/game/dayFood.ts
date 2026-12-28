/**
 * The food of the day (dailyLife.ts): what anybody may take out of the buildings, the walk to it, the piece one takes,
 * and the share of the village that found some.
 */
import type { Ctx } from "./ctx.ts";
import { change, hereOf, leave, onWay, straight } from "./dayMoves.ts";
import type { DayRules, Now } from "./dayRules.ts";
import { fedEffect } from "./effects.ts";
import { centerOf } from "./graph.ts";
import { placedOf } from "./kinds.ts";
import { nearestOf, routeBetween } from "./links.ts";
import { reserved } from "./meals.ts";
import { overUnlocks } from "./overUnlocks.ts";
import { amountOf, takeFrom } from "./piles.ts";
import { buildOf } from "./rules.ts";
import { used } from "./stats.ts";
import type { Citizen, GameState, Placed, Rules } from "./types.ts";
import { goTo } from "./walking.ts";

/** Pieces of `item` that stay for a research one can make now: the village does not eat its next lesson. */
function kept(s: GameState, rules: Rules, item: string): number {
  return overUnlocks(s, rules, `kept ${item}`, () => {
    let n = 0;
    const known = new Set(s.unlocks);
    for (const u of rules.unlocks) if ((u.age ?? 1) <= s.age && !known.has(u.id)) n = Math.max(n, u.cost.find((x) => x.id === item)?.n ?? 0);
    return n;
  });
}

const holdsFood = (rules: Rules, p: Placed) => {
  const def = p.built ? buildOf(rules, p.build) : undefined;
  return !!def && (def.role === "depot" || !!def.workshop);
};

/** The foods anybody may take, with how many of each (what work waits for is left, as in a meal of the village). */
export function freeFood(c: Ctx): Map<string, number> {
  const out = new Map<string, number>(), { s, rules } = c, places = s.placed.filter((p) => holdsFood(rules, p) && p.store.length);
  const depots = places.filter((p) => buildOf(rules, p.build)!.role === "depot");
  for (const item of rules.settings.foods ?? []) {
    const all = places.reduce((n, p) => n + amountOf(p.store, item), 0);
    if (!all) continue;
    const free = all - kept(s, rules, item) - reserved(c, item, depots);
    if (free > 0) out.set(item, free);
  }
  return out;
}

/** What one takes out of `p`: another food than the last ones, when there is a choice. */
function pickFood(z: Citizen, p: Placed, free: Map<string, number>): string | null {
  const last = z.day?.last ?? [], here = p.store.filter((x) => x.n > 0 && free.has(x.id)).map((x) => x.id);
  return here.sort((a, b) => last.indexOf(a) - last.indexOf(b) || free.get(b)! - free.get(a)!)[0] ?? null;
}

/** The foods found free are looked for once for all those who are hungry at the same step. */
const FREE = new WeakMap<Ctx, Map<string, number>>();
const freeNow = (c: Ctx) => {
  let f = FREE.get(c);
  if (!f) FREE.set(c, f = freeFood(c));
  return f;
};

/** Sets off to the nearest food, by the paths or straight on. False: none it can reach. */
export function goEat(c: Ctx, z: Citizen, d: DayRules): boolean {
  const { s, rules } = c, free = freeNow(c), from = hereOf(c, z);
  const places = free.size ? s.placed.filter((p) => holdsFood(rules, p) && p.store.some((x) => x.n > 0 && free.has(x.id))) : [];
  let to = places.length ? nearestOf(c, from, places) : null, way = to && (to.id === from ? [centerOf(to)] : routeBetween(c, from, to.id));
  if (!way) {
    to = places.map((p) => ({ p, d: Math.hypot(centerOf(p).x - z.x, centerOf(p).y - z.y) })).sort((a, b) => a.d - b.d)[0]?.p ?? null;
    way = to && straight(c, z, centerOf(to), d.reach);
  }
  if (!to || !way) {
    change(z, { hungry: true, next: s.time + 30 });
    return false;
  }
  leave(z);
  change(z, { at: to.id }, "seat", "food");
  goTo(c, z, "toFood", onWay(z, way));
  return true;
}

/** The one at the food takes one piece out of the building. False: somebody took the last one. */
export function takeFood(c: Ctx, z: Citizen, now: Now): boolean {
  const { s } = c, t = z.day ?? {};
  const p = t.at === undefined ? undefined : placedOf(s, t.at), food = p && pickFood(z, p, freeNow(c));
  if (!p || !food) return false;
  p.store = p.store.map((x) => ({ ...x }));
  takeFrom(p.store, food, 1);
  FREE.delete(c);
  used(c, food, 1, p.id);
  c.events.push({ type: "ate", item: food, n: 1 });
  // the meals of the village (meals.ts) count it as eaten
  if (fedEffect(s, c.rules)) s.lunches = (s.lunches ?? 0) + 1;
  change(z, { ate: now.day, food, last: [food, ...t.last ?? []].slice(0, 3) }, "hungry", "stood", "cosy");
  return true;
}

/** The share of the village that found something to eat (1 with no day). */
export function eatenShare(s: GameState): number {
  return s.citizens.length ? 1 - s.citizens.filter((z) => z.day?.hungry).length / s.citizens.length : 1;
}
