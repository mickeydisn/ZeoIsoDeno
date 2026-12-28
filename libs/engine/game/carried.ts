/**
 * What a building asks of the carriers or offers them (its inputs, its heap, what it needs for its order), what one
 * carrier takes at once, and what the other carriers are already bringing.
 */
import { growMissing } from "./growing.ts";
import { intakeOf } from "./tableWork.ts";
import { haulIn } from "./herds.ts";
import type { Ctx, Others } from "./ctx.ts";
import { carriers, isOff } from "./conf.ts";
import { buildOf, unlockOf } from "./rules.ts";
import { amountOf } from "./piles.ts";
import { carryOf } from "./effects.ts";
import type { Citizen, Placed, Stack } from "./types.ts";

export const isDepot = (c: Ctx, p: Placed) => p.built && buildOf(c.rules, p.build)?.role === "depot";
// a building that is switched off gets nothing more, but what it made is still fetched (`isShop`)
export const isShop = (c: Ctx, p: Placed) => p.built && !!buildOf(c.rules, p.build)?.workshop;
export const isWorkshop = (c: Ctx, p: Placed) => p.built && !isOff(p) && !!buildOf(c.rules, p.build)?.workshop;
export const isSchool = (c: Ctx, p: Placed) => p.built && !isOff(p) && !!buildOf(c.rules, p.build)?.school;
/** What this carrier takes at once: the `carry` rule, more beside a stocked stable. */
export const loadOf = (c: Ctx, cit: Citizen) => Math.floor(carryOf(c.s, c.rules) * (cit.job === null ? 1 : haulIn(c, cit.job).load));

/** A workshop with a by-product heap of this item (switched off too: what lies there stays good to take). */
export const isHeap = (c: Ctx, p: Placed, item: string) => isShop(c, p) && !!p.by && amountOf(p.by, item) > 0;
const isGenerator = (c: Ctx, p: Placed) => p.built && !isOff(p) && !!buildOf(c.rules, p.build)?.power?.fuel;
const isGrowing = (c: Ctx, p: Placed) => p.built && !isOff(p) && !!buildOf(c.rules, p.build)?.grows;
/** A building the carriers feed: a workshop, a school, a generator, or one that grows. */
export const isFeed = (c: Ctx, p: Placed) => isWorkshop(c, p) || isSchool(c, p) || isGenerator(c, p) || isGrowing(c, p);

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
  if (def?.power?.fuel) return { in: [{ id: def.power.fuel.item, n: 1 }], inCap: c.rules.settings.fuelCap };
  if (!def?.school) return null;
  const r = c.s.research;
  const u = r && unlockOf(c.rules, r.unlock);
  if (!r || !u) return { in: [], inCap: def.school.inCap };
  return { in: u.cost.filter((st) => (r.fed[st.id] ?? 0) < st.n).map((st) => ({ id: st.id, n: 1 })), inCap: def.school.inCap };
}

/** What the others bring. During the step of `self` they do not move: counted once, at the first question. */
export function othersOf(c: Ctx, self: Citizen): Others {
  if (c.others?.self === self) return c.others;
  const out: Others = { self, works: new Map(), stores: new Map() }, load = carryOf(c.s, c.rules);
  for (const z of carriers(c.s)) {
    if (z === self) continue;
    const t = z.trip, carry = z.carry;
    if (t && t.item !== null && !t.store) {
      let items = out.works.get(t.work);
      if (!items) out.works.set(t.work, items = new Map());
      items.set(t.item, (items.get(t.item) ?? 0) + (carry && carry.id === t.item ? carry.n : load));
    }
    if (carry && z.phase === "toStore" && z.depot !== null) {
      const list = out.stores.get(z.depot);
      if (list) list.push(carry);
      else out.stores.set(z.depot, [carry]);
    }
  }
  if (c.others === null) c.others = out;
  return out;
}

/**
 * What the workshop has of `item` at its input, plus what other carriers are already bringing
 * (so two carriers do not take the same trip). A carrier on its way to load counts for a full load.
 */
export function stocked(c: Ctx, p: Placed, item: string, self: Citizen): number {
  return amountOf(p.input, item) + (othersOf(c, self).works.get(p.id)?.get(item) ?? 0);
}

/** How full of inputs a workshop is, in batches: 0 = nothing, 1 = one batch ready... */
export function stockRatio(c: Ctx, w: { in: Stack[] }, p: Placed, self: Citizen): number {
  return w.in.length ? Math.min(...w.in.map((need) => stocked(c, p, need.id, self) / need.n)) : Infinity;
}
