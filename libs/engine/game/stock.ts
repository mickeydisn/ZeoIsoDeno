/**
 * The goods of the camp for the world systems: the bag first, then the reserves (their `keep` is
 * respected), and the other way round to put something away.
 */
import type { Ctx } from "./ctx.ts";
import { add, count, remove } from "./inventory.ts";
import { buildOf } from "./rules.ts";
import { made, used } from "./stats.ts";
import type { Placed, Stack } from "./types.ts";
import { depotRoom } from "./workers.ts";

export const amount = (list: Stack[], item: string): number => list.find((x) => x.id === item)?.n ?? 0;

/** Adds `n` of `item` to a list of stacks (a town's stock). */
export function pile(list: Stack[], item: string, n: number): void {
  const slot = list.find((x) => x.id === item);
  if (slot) slot.n += n;
  else list.push({ id: item, n });
}

const reserves = (c: Ctx): Placed[] => c.s.placed.filter((p) => p.built && buildOf(c.rules, p.build)?.role === "depot");

const spare = (p: Placed, item: string) => Math.max(0, amount(p.store, item) - (p.conf?.keep?.[item] ?? 0));

/** Takes up to `n` from the reserves; returns how many were taken (not counted as used). */
export function fromReserves(c: Ctx, item: string, n: number): number {
  let left = n;
  for (const p of reserves(c)) {
    const take = Math.min(left, spare(p, item));
    if (take <= 0) continue;
    const slot = p.store.find((x) => x.id === item)!;
    slot.n -= take;
    if (slot.n <= 0) p.store = p.store.filter((x) => x !== slot);
    left -= take;
  }
  return n - left;
}

/** Puts up to `n` in the reserves; returns how many fitted. */
export function toReserves(c: Ctx, item: string, n: number): number {
  let left = n;
  for (const p of reserves(c)) {
    if (p.conf?.only && !p.conf.only.includes(item)) continue;
    const put = Math.min(left, depotRoom(p, buildOf(c.rules, p.build)!));
    if (put <= 0) continue;
    pile(p.store, item, put);
    left -= put;
  }
  return n - left;
}

/** The first thing of `cost` that the bag and the reserves cannot pay, or null. */
export function lacking(c: Ctx, cost: Stack[]): { id: string; need: number; have: number } | null {
  for (const st of cost) {
    const have = count(c.s.inventory, st.id) + reserves(c).reduce((n, p) => n + spare(p, st.id), 0);
    if (have < st.n) return { id: st.id, need: st.n, have };
  }
  return null;
}

/** Pays `cost` (check it with `lacking` first). */
export function spend(c: Ctx, cost: Stack[]): void {
  for (const st of cost) {
    const bag = Math.min(st.n, count(c.s.inventory, st.id));
    if (bag > 0) c.s.inventory = remove(c.s.inventory, st.id, bag)!;
    fromReserves(c, st.id, st.n - bag);
    used(c, st.id, st.n);
  }
}

/** Receives goods: the bag, then the reserves. False when they do not all fit. */
export function receive(c: Ctx, goods: Stack[]): boolean {
  for (const st of goods) {
    const r = add(c.s.inventory, c.rules.items, st.id, st.n);
    c.s.inventory = r.inv;
    if (r.left > 0 && toReserves(c, st.id, r.left) < r.left) return false;
    made(c, st.id, st.n);
    c.events.push({ type: "gain", item: st.id, n: st.n });
  }
  return true;
}
