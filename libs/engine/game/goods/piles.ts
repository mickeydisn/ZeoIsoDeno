/** Lists of stacks: the stock of a building, what waits at its door. Counting, adding, taking. */
import { capacityOf } from "../sites/levels.ts";
import type { BuildDef, Placed } from "../types.ts";

export const stockTotal = (p: Placed) => p.store.reduce((n, st) => n + st.n, 0);

/** Pieces that still fit in a depot. */
export function depotRoom(p: Placed, def: BuildDef | undefined): number {
  return Math.max(0, capacityOf(def, p) - stockTotal(p));
}

/** The pieces of `item` in a list of stacks. */
export const amountOf = (list: { id: string; n: number }[], item: string) => list.find((x) => x.id === item)?.n ?? 0;

/** The pieces of `item` in the stores of these buildings. */
export const amountIn = (places: readonly Placed[], item: string) => places.reduce((n, p) => n + amountOf(p.store, item), 0);

/** Adds `n` of `item` to a list of stacks. */
export function addTo(list: { id: string; n: number }[], item: string, n: number) {
  const slot = list.find((x) => x.id === item);
  if (slot) slot.n += n;
  else list.push({ id: item, n });
}

/** Takes `n` of `item` out of a list of stacks (the stack goes when it is empty). */
export function takeFrom(list: { id: string; n: number }[], item: string, n: number) {
  const i = list.findIndex((x) => x.id === item);
  if (i < 0) return;
  list[i].n -= n;
  if (list[i].n <= 0) list.splice(i, 1);
}
