/**
 * The inventory of a storage (a depot): the player sets how many stacks of 20 of each item it keeps (`conf.stacks`).
 * With stacks set it takes the chosen items only, each up to its stacks; with none set, anything up to its capacity.
 * Lowering a number destroys nothing: what is in excess stays until it is taken. Pure.
 */
import { capacityOf } from "./levels.ts";
import { buildOf } from "./rules.ts";
import { amountOf, depotRoom } from "./walking.ts";
import type { BuildDef, GameState, Placed, Rules } from "./types.ts";

/** Pieces in one stack of a storage. */
export const STORE_STACK = 20;

/** The stacks a storage has in all. */
export const stacksTotal = (def: BuildDef | undefined, p: Placed): number => Math.floor(capacityOf(def, p) / STORE_STACK);

/** The stacks allotted to items. */
export const stacksUsed = (p: Placed): number => Object.values(p.conf?.stacks ?? {}).reduce((n, x) => n + x, 0);

export interface StoreLine {
  item: string;
  have: number;
  /** Pieces it may hold (0: no longer chosen, what is inside waits to be taken); null: no stacks set. */
  max: number | null;
}

/** One line for each chosen item in the chosen order, then what is inside and no longer chosen. */
export function storeLines(_rules: Rules, p: Placed): StoreLine[] {
  const stacks = p.conf?.stacks;
  if (!stacks) return p.store.map((s) => ({ item: s.id, have: s.n, max: null }));
  return [
    ...Object.entries(stacks).map(([item, n]) => ({ item, have: amountOf(p.store, item), max: n * STORE_STACK })),
    ...p.store.filter((s) => !(s.id in stacks)).map((s) => ({ item: s.id, have: s.n, max: 0 })),
  ];
}

/** How many more pieces of `item` the storage takes. */
export function roomFor(rules: Rules, p: Placed, item: string): number {
  const room = depotRoom(p, buildOf(rules, p.build)), stacks = p.conf?.stacks;
  return stacks ? Math.max(0, Math.min(room, (stacks[item] ?? 0) * STORE_STACK - amountOf(p.store, item))) : room;
}

export const STORE_TEXTS: Record<string, string> = { stacks_too_many: "Pas assez de piles : {n} en tout." };

/** The stacks of a storage shared equally between `items`, at least one each. */
export function sharedStacks(total: number, items: string[]): Record<string, number> {
  const n = Math.max(1, Math.floor(total / Math.max(1, items.length)));
  return Object.fromEntries(items.map((item) => [item, n]));
}

/** An older save: the items a storage was limited to (`conf.only`) get an equal share of its stacks. */
export function convertFilters(s: GameState, rules: Rules): void {
  for (const p of s.placed) {
    if (!p.conf?.only) continue;
    const def = buildOf(rules, p.build);
    if (def?.role !== "depot") continue;
    const { only, ...conf } = p.conf;
    p.conf = { ...conf, stacks: sharedStacks(stacksTotal(def, p), only) };
  }
}

/** The items a storage is limited to; undefined: it takes anything. */
export const chosenItems = (p: Placed): string[] | undefined => p.conf?.stacks ? Object.keys(p.conf.stacks) : p.conf?.only;
