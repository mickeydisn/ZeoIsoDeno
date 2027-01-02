/** The order of a growing building and its payment: what is still to bring, what each unit got, what comes back. */

import type { Ctx } from "../ctx.ts";
import { sizeOf } from "../sites/levels.ts";
import { roomContext } from "../quarters/room.ts";
import type { GrowOrder, GrowsDef, GrowState } from "./types.ts";
import { add } from "../goods/inventory.ts";
import { roomFor } from "../goods/stacks.ts";
import type { Placed, Rules, Stack } from "../types.ts";
import { defOf, growsOf, kindOf, sum, unitsOf, merged, growCost, growSeconds } from "./lookup.ts";
import { growRoom } from "./room.ts";

/** What is still to bring for the order (nothing without one), what its first units lack first. `waiting`: what lies at the input already. */
export function growMissing(rules: Rules, p: Placed, waiting: Stack[] = []): Stack[] {
  const g = growsOf(rules, p), o = p.grow?.order;
  // a save of before whose seconds run: paid as a whole, even if the price rose since
  if (!g || !o || (o.since !== undefined && !o.paid)) return [];
  const has = (id: string) => [...o.got, ...waiting].reduce((n, s) => n + (s.id === id ? s.n : 0), 0), all = unitsOf(o.units), paid = o.paid?.length ?? 0;
  return growCost(g, merged(all.slice(paid)), merged([...unitsOf(p.grow!.done), ...all.slice(0, paid)]), p.grow!.price).map((s) => ({ id: s.id, n: s.n - has(s.id) })).filter((s) => s.n > 0);
}

/** One unit of the order, for the window: what it costs and has, and how far its seconds are. */
export interface GrowStep {
  kind: string;
  state: "growing" | "paid" | "waits";
  cost: { id: string; n: number; has: number }[];
  seconds: number;
  /** Seconds done. */
  since: number;
}

/** The queue unit by unit: what was brought goes to the first ones. */
export function growQueue(rules: Rules, p: Placed): GrowStep[] {
  const g = growsOf(rules, p), o = p.grow?.order;
  if (!g || !o) return [];
  const pool = new Map(sum([...o.got, ...p.input]).map((s) => [s.id, s.n])), before = unitsOf(p.grow!.done), all = unitsOf(o.units);
  const paid = o.paid?.length ?? (o.since !== undefined ? all.length : 0);
  let time = o.since ?? 0;
  return all.map((kind, i) => {
    const cost = growCost(g, [{ kind, n: 1 }], merged([...before, ...all.slice(0, i)]), p.grow!.price).map((s) => {
      const has = i < paid ? s.n : Math.min(s.n, pool.get(s.id) ?? 0);
      if (i >= paid) pool.set(s.id, (pool.get(s.id) ?? 0) - has);
      return { ...s, has };
    });
    const seconds = kindOf(g, kind)?.seconds ?? 0, since = i < paid ? Math.min(seconds, time) : 0;
    time -= since;
    return { kind, state: i >= paid ? "waits" as const : i ? "paid" as const : "growing" as const, cost, seconds, since };
  });
}

/** A save of before: the pieces of an order paid as a whole are shared between its units. */
export function settlePaid(g: GrowsDef, grow: GrowState): void {
  const o = grow.order!;
  if (o.paid) return;
  o.paid = [];
  if (o.since === undefined) return;
  const all = unitsOf(o.units);
  all.forEach((kind, i) => {
    const cost = growCost(g, [{ kind, n: 1 }], merged([...unitsOf(grow.done), ...all.slice(0, i)]), grow.price);
    o.paid!.push(cost.flatMap((s) => take(o, s.id, s.n)));
  });
}

/** Takes up to `n` pieces out of what was brought. */
export function take(o: GrowOrder, id: string, n: number): Stack[] {
  const slot = o.got.find((s) => s.id === id), k = Math.min(n, slot?.n ?? 0);
  if (k > 0) o.got = o.got.flatMap((s) => s !== slot ? [s] : s.n > k ? [{ id, n: s.n - k }] : []);
  return k > 0 ? [{ id, n: k }] : [];
}

/** What was brought pays the units one after another, the first one first. */
export function payUnits(g: GrowsDef, grow: GrowState): void {
  const o = grow.order!, all = unitsOf(o.units);
  for (let i = (o.paid ??= []).length; i < all.length; i++) {
    const cost = growCost(g, [{ kind: all[i], n: 1 }], merged([...unitsOf(grow.done), ...all.slice(0, i)]), grow.price);
    if (cost.some((s) => (o.got.find((x) => x.id === s.id)?.n ?? 0) < s.n)) return;
    o.paid = [...o.paid, cost.flatMap((s) => take(o, s.id, s.n))];
  }
}

/** The first unit is no longer in the order: the seconds that ran past its own are those of the next one. */
export function shiftUnit(g: GrowsDef, o: GrowOrder): void {
  const [first, ...rest] = unitsOf(o.units);
  o.units = merged(rest);
  o.since = Math.max(0, (o.since ?? 0) - growSeconds(g, [{ kind: first, n: 1 }]));
  if (!o.paid?.length) delete o.since;
}

/** The order is over: what is left of its pieces comes back. */
export function endOrder(c: Ctx, p: Placed): void {
  const o = p.grow!.order!;
  delete p.grow!.order;
  giveBack(c, p, [...o.got, ...o.paid?.flat() ?? []]);
}

/**
 * The researches as an order sees them: a kind closed since (or in an older save) keeps the units already ordered
 * (`was`), it only takes no more of them.
 */
export function openFor(g: GrowsDef, unlocks: string[], was: readonly string[], next: readonly string[]): string[] {
  const n = (list: readonly string[], id: string) => list.filter((k) => k === id).length;
  const kept = g.kinds.filter((k) => k.unlock && was.includes(k.id) && g.kinds.every((q) => q.unlock !== k.unlock || n(next, q.id) <= n(was, q.id)));
  return [...unlocks, ...kept.map((k) => k.unlock!)];
}

/** Takes the first `n` units off the order with their price, then those the rules no longer allow without them. */
export function dropUnits(c: Ctx, p: Placed, n: number): { kind: string; n: number }[] {
  const g = growsOf(c.rules, p)!, grow = p.grow!, o = grow.order!, all = unitsOf(o.units), gone = all.slice(0, n), back = o.paid?.slice(0, n).flat() ?? [];
  o.paid = o.paid?.slice(n);
  o.units = merged(all.slice(n));
  o.since = Math.max(0, (o.since ?? 0) - growSeconds(g, merged(gone)));
  // what was ordered already stays ordered, whatever its age
  const at = roomContext(c.s, c.rules, p);
  if (at) delete at.barred;
  for (;;) {
    const no = growRoom(g, grow.done, o.units, openFor(g, c.s.unlocks, all, unitsOf(o.units)), sizeOf(defOf(c.rules, p.build), p), at).refused;
    if (!no) break;
    const left = unitsOf(o.units);
    gone.push(...left.splice(no.at, 1));
    back.push(...o.paid?.[no.at] ?? []);
    o.paid = o.paid?.filter((_, i) => i !== no.at);
    o.units = merged(left);
  }
  if (!o.paid?.length) delete o.since;
  // pieces brought for the units that left
  const need = growCost(g, merged(unitsOf(o.units).slice(o.paid?.length ?? 0)), merged([...unitsOf(grow.done), ...unitsOf(o.units).slice(0, o.paid?.length ?? 0)]), grow.price);
  for (const s of o.got) back.push(...take(o, s.id, s.n - (need.find((x) => x.id === s.id)?.n ?? 0)));
  if (!o.units.length) endOrder(c, p);
  giveBack(c, p, back);
  return merged(gone);
}

/** Into the bag, then into the reserves; `left`: what fits nowhere. */
export function stowStacks(c: Ctx, list: Stack[], but?: Placed): { left: Stack[] } {
  const left: Stack[] = [];
  for (const s of sum(list.filter((x) => x.n > 0))) {
    const r = add(c.s.inventory, c.rules.items, s.id, s.n);
    c.s.inventory = r.inv;
    let rest = r.left;
    for (const d of c.s.placed) {
      if (rest <= 0) break;
      if (d === but || !d.built || defOf(c.rules, d.build)?.role !== "depot") continue;
      const put = Math.min(rest, roomFor(c.rules, d, s.id)), slot = d.store.find((x) => x.id === s.id);
      if (put <= 0) continue;
      if (slot) slot.n += put;
      else d.store.push({ id: s.id, n: put });
      rest -= put;
    }
    if (s.n > rest) c.events.push({ type: "gain", item: s.id, n: s.n - rest });
    if (rest > 0) left.push({ id: s.id, n: rest });
  }
  return { left };
}

/** Gives pieces back when nobody can be refused: what fits nowhere lies at the building's input, for its next orders. */
export function giveBack(c: Ctx, p: Placed, list: Stack[]): void {
  for (const s of stowStacks(c, list).left) {
    const slot = p.input.find((x) => x.id === s.id);
    if (slot) slot.n += s.n;
    else p.input.push(s);
  }
}

/** The unit that grows now, which nothing takes out of the order. */
export const heldOf = (o: GrowOrder | undefined): string | undefined => o?.paid?.length || o?.since !== undefined || o?.asked ? o.units[0]?.kind : undefined;

/** What the building will have once the unit that grows is there and those to take back are gone: what the rules judge. */
export function settledOf(p: Placed): string[] {
  const held = heldOf(p.grow!.order), all = [...unitsOf(p.grow!.done), ...held ? [held] : []];
  const gone = new Set(p.grow!.cut?.units);
  return all.filter((_, i) => !gone.has(i));
}
