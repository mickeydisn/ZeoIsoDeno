/**
 * What a building asks of the carriers or offers them (its inputs, its heap, what it needs for its order), what one
 * carrier takes at once, and what the other carriers are already bringing.
 */
import { placedOf } from "../kinds.ts";
import { growMissing } from "../growing/pay.ts";
import { intakeOf } from "../work/tableWork.ts";
import { haulIn } from "../work/herds.ts";
import type { Ctx } from "../ctx.ts";
import { promisedBy } from "../carriers/promised.ts";
import { isOff } from "../conf.ts";
import { buildOf, unlockOf } from "../rules/lookup.ts";
import { amountOf } from "./piles.ts";
import { takesOf } from "../research/effects.ts";
import type { Citizen, Placed, Stack } from "../types.ts";

export const isDepot = (c: Ctx, p: Placed) => p.built && buildOf(c.rules, p.build)?.role === "depot";
// a building that is switched off gets nothing more, but what it made is still fetched (`isShop`)
export const isShop = (c: Ctx, p: Placed) => p.built && !!buildOf(c.rules, p.build)?.workshop;
export const isWorkshop = (c: Ctx, p: Placed) => p.built && !isOff(p) && !!buildOf(c.rules, p.build)?.workshop;
export const isSchool = (c: Ctx, p: Placed) => p.built && !isOff(p) && !!buildOf(c.rules, p.build)?.school;
/** What this carrier takes at once: the `carry` rule, more beside a stocked stable. */
export const loadOf = (c: Ctx, cit: Citizen) => Math.floor(takesOf(c.s, c.rules, cit, cit.job === null ? undefined : placedOf(c.s, cit.job)) * (cit.job === null ? 1 : haulIn(c, cit.job).load));

/** A workshop with a by-product heap of this item (switched off too: what lies there stays good to take). */
export const isHeap = (c: Ctx, p: Placed, item: string) => isShop(c, p) && !!p.by && amountOf(p.by, item) > 0;
/** A building the carriers feed: a workshop, a school, a generator, or one that grows. */
export function isFeed(c: Ctx, p: Placed) {
  if (!p.built || isOff(p)) return false;
  const def = buildOf(c.rules, p.build);
  return !!(def?.workshop || def?.school || def?.power?.fuel || def?.grows);
}

/**
 * What a building takes at its input: a workshop, its inputs; a school, one vial of each colour the
 * research in progress still needs (nothing when no research runs).
 */
export function feedOf(c: Ctx, p: Placed): { in: Stack[]; inCap: number; caps?: Record<string, number>; aux?: { item: string; n: number } } | null {
  const def = buildOf(c.rules, p.build);
  // a growing building takes what its order still lacks, no more
  if (def?.grows) {
    const want = growMissing(c.rules, p);
    return { in: want.map((st) => ({ id: st.id, n: 1 })), inCap: 0, caps: Object.fromEntries(want.map((st) => [st.id, st.n])) };
  }
  const w = def?.workshop && intakeOf(c.rules, p);
  if (w) return { in: w.in, inCap: w.inCap, caps: w.caps, aux: w.aux };
  // a batch of fuel is a third of what fits: an engine that holds a few pieces is short, as a workshop with no batch ready
  const cap = c.rules.settings.fuelCap;
  if (def?.power?.fuel) return { in: [{ id: def.power.fuel.item, n: Math.ceil(cap / 3) }], inCap: cap };
  if (!def?.school) return null;
  const r = c.s.research;
  const u = r && unlockOf(c.rules, r.unlock);
  if (!r || !u) return { in: [], inCap: def.school.inCap };
  return { in: u.cost.filter((st) => (r.fed[st.id] ?? 0) < st.n).map((st) => ({ id: st.id, n: 1 })), inCap: def.school.inCap };
}

/**
 * What the workshop has of `item` at its input, plus what other carriers are already bringing
 * (promised.ts).
 */
export function stocked(c: Ctx, p: Placed, item: string, self: Citizen): number {
  return amountOf(p.input, item) + (promisedBy(c, self).works.get(p.id)?.get(item) ?? 0);
}

/** How full of inputs a workshop is, in batches: 0 = nothing, 1 = one batch ready... */
export function stockRatio(c: Ctx, w: { in: Stack[] }, p: Placed, self: Citizen): number {
  let least = Infinity;
  for (const need of w.in) least = Math.min(least, stocked(c, p, need.id, self) / need.n);
  return least;
}
