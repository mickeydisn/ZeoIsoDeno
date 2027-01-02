/**
 * The player's bag: a few slots, each holding a pile of one item.
 *
 * Every function is pure: it returns a new Inventory and never changes the one
 * it was given. `items` is the list of ItemDef of the rules (it says how big a pile is).
 */
import type { Inventory, ItemDef, Stack } from "../types.ts";

const DEFAULT_PILE = 20;

export const emptyInventory = (size: number): Inventory => ({ size, slots: [] });

const pileOf = (items: readonly ItemDef[], id: string) => items.find((i) => i.id === id)?.stack ?? DEFAULT_PILE;

/** How many pieces of `id` the bag holds. */
export function count(inv: Inventory, id: string): number {
  let n = 0;
  for (const s of inv.slots) if (s.id === id) n += s.n;
  return n;
}

/** How many more pieces of `id` fit: the free room of its piles, plus the empty slots. */
export function room(inv: Inventory, items: readonly ItemDef[], id: string): number {
  const pile = pileOf(items, id);
  let n = Math.max(0, inv.size - inv.slots.length) * pile;
  for (const s of inv.slots) if (s.id === id) n += Math.max(0, pile - s.n);
  return n;
}

/** Adds `n` pieces. `left` is what did not fit (the bag is full): it is never lost silently, the caller decides. */
export function add(inv: Inventory, items: readonly ItemDef[], id: string, n: number): { inv: Inventory; left: number } {
  const pile = pileOf(items, id);
  const slots = inv.slots.map((s) => ({ ...s }));
  let left = Math.max(0, Math.floor(n));
  for (const s of slots) {
    if (left <= 0) break;
    if (s.id !== id || s.n >= pile) continue;
    const put = Math.min(left, pile - s.n);
    s.n += put;
    left -= put;
  }
  while (left > 0 && slots.length < inv.size) {
    const put = Math.min(left, pile);
    slots.push({ id, n: put });
    left -= put;
  }
  return { inv: { size: inv.size, slots }, left };
}

/** True when all the stacks fit together. */
export function canAdd(inv: Inventory, items: readonly ItemDef[], stacks: readonly Stack[]): boolean {
  let cur = inv;
  for (const st of stacks) {
    const r = add(cur, items, st.id, st.n);
    if (r.left > 0) return false;
    cur = r.inv;
  }
  return true;
}

/** Removes `n` pieces, or returns null when there are fewer (nothing is removed). Small piles go first, to free slots. */
export function remove(inv: Inventory, id: string, n: number): Inventory | null {
  if (count(inv, id) < n) return null;
  const slots = inv.slots.map((s) => ({ ...s }));
  let left = n;
  const order = slots.filter((s) => s.id === id).sort((a, b) => a.n - b.n);
  for (const s of order) {
    if (left <= 0) break;
    const take = Math.min(left, s.n);
    s.n -= take;
    left -= take;
  }
  return { size: inv.size, slots: slots.filter((s) => s.n > 0) };
}

export function canPay(inv: Inventory, cost: readonly Stack[]): boolean {
  return cost.every((c) => count(inv, c.id) >= c.n);
}

/** The first thing missing for `cost`, or null when it can be paid. */
export function missing(inv: Inventory, cost: readonly Stack[]): { id: string; need: number; have: number } | null {
  for (const c of cost) {
    const have = count(inv, c.id);
    if (have < c.n) return { id: c.id, need: c.n, have };
  }
  return null;
}

/** Pays `cost`, or returns null when something is missing (nothing is removed). */
export function pay(inv: Inventory, cost: readonly Stack[]): Inventory | null {
  if (!canPay(inv, cost)) return null;
  let cur = inv;
  for (const c of cost) cur = remove(cur, c.id, c.n)!;
  return cur;
}

/** A bigger (or smaller, never below what it holds) bag. */
export function resize(inv: Inventory, size: number): Inventory {
  return { size: Math.max(size, inv.slots.length), slots: inv.slots.map((s) => ({ ...s })) };
}
