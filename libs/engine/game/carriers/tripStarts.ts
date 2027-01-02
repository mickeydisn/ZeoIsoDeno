/** The checks and the first step of the trips a carrier may choose: used by both ways of choosing (tripChoice.ts, scoreChoice.ts). */
import type { Ctx } from "../ctx.ts";
import { keptOf } from "../conf.ts";
import { placedOf } from "../kinds.ts";
import { takesOf } from "../research/effects.ts";
import { amountOf, stockTotal } from "../goods/piles.ts";
import { feedOf, isDepot, isHeap, isSchool, stocked } from "../goods/carried.ts";
import { bestStoreDepot, consumerOf, nextOutput, roomLeft } from "../goods/destinations.ts";
import type { Exchange } from "../goods/storeFlow.ts";
import { leftByTrain } from "../mono/pickup.ts";
import { ageWorkOf } from "../rules/ageBands.ts";
import { carries, groupOf, isHis } from "./homeStore.ts";
import { pickedAt } from "./promised.ts";
import { go, load, loadStore } from "./loading.ts";
import type { Citizen, Placed, Stack, Trip } from "../types.ts";

/** What a workshop has at its output for this carrier, once those on their way have taken theirs. */
export const leftAt = (c: Ctx, cit: Citizen, p: Placed): number => {
  const group = groupOf(c, cit);
  const here = group ? p.store.reduce((n, x) => n + (carries(c, group, x.id) ? x.n : 0), 0) : stockTotal(p);
  return here - pickedAt(c, cit, p.id);
};

/** The inputs of a building, the most short first. */
export function neededBy(c: Ctx, cit: Citizen, p: Placed, w: NonNullable<ReturnType<typeof feedOf>>): Stack[] {
  const items = [...w.in].sort((a, b) => stocked(c, p, a.id, cit) / a.n - stocked(c, p, b.id, cit) / b.n);
  if (w.aux) items.push({ id: w.aux.item, n: w.aux.n }); // the extra input comes last, from a heap
  return items;
}

/** May `d` be loaded from for this need of `p`: a reserve, a school with more of it, or a heap. */
export function canGive(c: Ctx, cit: Citizen, carry: number, p: Placed, need: Stack, d: Placed): boolean {
  // with `ageWork` a building is fed from his storage alone: no school, no heap
  if (ageWorkOf(c.rules)) {
    const group = groupOf(c, cit);
    const spare = isDepot(c, d) && (!group || isHis(c, group, d.id, need.id)) ? amountOf(d.store, need.id) - keptOf(d, need.id) : 0;
    return spare > 0 && leftByTrain(c, d, p.id, need.id, spare) > 0;
  }
  const fromSchool = isSchool(c, d) && d.id !== p.id && amountOf(d.input, need.id) >= stocked(c, p, need.id, cit) + 2;
  // a reserve gives only what is above its `keep` for this item
  // (nothing above its `keep`: the trains are not asked)
  const spare = amountOf(d.store, need.id) - keptOf(d, need.id);
  return (spare > 0 && isDepot(c, d) && leftByTrain(c, d, p.id, need.id, spare) > 0) || fromSchool ||
    (isHeap(c, d, need.id) && amountOf(d.by!, need.id) >= Math.min(carry, need.n * 2));
}

/** Walks to the source of a feeding trip, or loads there. True: started. */
export function startFeed(c: Ctx, cit: Citizen, at: number, work: Placed, src: Placed, item: string): boolean {
  const trip: Trip = { work: work.id, source: src.id, item };
  cit.trip = trip;
  cit.why = null;
  if (src.id === at) {
    load(c, cit, src);
    return true;
  }
  if (go(c, cit, "toSource", at, src.id)) return true;
  delete cit.trip;
  return false;
}

/** Walks to the storage an exchange starts from, or loads there. True: on its way. */
export function startExchange(c: Ctx, cit: Citizen, at: number, x: Exchange): boolean {
  cit.trip = { work: x.dest.id, source: x.source.id, item: x.item, store: true };
  cit.why = null;
  if (x.source.id === at) {
    loadStore(c, cit, x.source);
    return true;
  }
  if (go(c, cit, "toSource", at, x.source.id)) return true;
  delete cit.trip;
  return false;
}

/** A trip with nothing to load: go to the workshop and bring what it made to a reserve. */
export function startCollect(c: Ctx, cit: Citizen, at: number, work: Placed): boolean {
  return canCollect(c, cit, at, work) && startWalkToTake(c, cit, at, work, null);
}

/** May `work` be emptied now: its next output has somewhere to go (a reserve with room, or a workshop that lacks it). */
export function canCollect(c: Ctx, cit: Citizen, at: number, work: Placed): boolean {
  // (a workshop's output goes straight to a workshop that lacks it, or to a reserve that takes it)
  const next = nextOutput(c, cit, work), made = next?.id;
  // with `ageWork` it only goes to his storage, and only if it has room
  if (ageWorkOf(c.rules)) return made !== undefined && roomLeft(c, cit, made, work.id) > 0;
  if (bestStoreDepot(c, cit, work.id, made) && roomLeft(c, cit, made, work.id) > 0) return true;
  // only a consumer that really lacks it counts (same test as the direct chain), else the carrier would collect and put back for ever
  return made !== undefined && !!consumerOf(c, cit, work, made, Math.min(next!.n, takesOf(c.s, c.rules, cit, placedOf(c.s, at))));
}

/** Walks to the workshop to take something there (`source`: null for its output, itself for its heap). */
export function startWalkToTake(c: Ctx, cit: Citizen, at: number, work: Placed, source: number | null): boolean {
  cit.trip = { work: work.id, source, item: null };
  if (at === work.id) {
    cit.phase = "handle";
    cit.timer = 0;
    cit.why = null;
    return true;
  }
  if (!go(c, cit, "toWork", at, work.id)) {
    delete cit.trip;
    return false;
  }
  cit.why = null;
  return true;
}
