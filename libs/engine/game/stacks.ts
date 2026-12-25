/**
 * The inventory of a storage (a depot): the player sets how many stacks of 20 of each item it keeps (`conf.stacks`).
 * With stacks set it takes the chosen items only, each up to its stacks; with none set, anything up to its capacity.
 * A growing storage may give places by age (levels.ts, `capacityByAge`): places of age N hold items of age N or older
 * ones only; an older item fills the places of its age first.
 * Lowering a number destroys nothing: what is in excess stays until it is taken. Pure.
 */
import { capacityByAge, capacityOf, itemAge } from "./levels.ts";
import { buildOf } from "./rules.ts";
import { amountOf, depotRoom } from "./walking.ts";
import { accepts } from "./conf.ts";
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

/** The oldest places come first; `Infinity`: places for any item. */
const sortsFor = (rules: Rules, p: Placed) => capacityByAge(buildOf(rules, p.build), p);

/** May the storage hold this item at all, by its age? */
export const holdsAge = (rules: Rules, p: Placed, item: string): boolean => {
  const last = sortsFor(rules, p).at(-1);
  return !last || itemAge(rules, item) <= last.age;
};

/** Does the storage take this item: its age, and the choice of the player. */
export const takes = (rules: Rules, p: Placed, item: string): boolean => accepts(p, item) && holdsAge(rules, p, item);

/** How many more pieces of `item` the storage takes. */
export function roomFor(rules: Rules, p: Placed, item: string): number {
  if (!holdsAge(rules, p, item)) return 0;
  let room = depotRoom(p, buildOf(rules, p.build));
  const sorts = sortsFor(rules, p), age = itemAge(rules, item);
  // what is older than a sort of places must fit in the places after it
  for (const { age: under } of sorts.filter((x) => x.age < age)) {
    const places = sorts.reduce((n, x) => n + (x.age > under ? x.places : 0), 0);
    const held = p.store.reduce((n, x) => n + (itemAge(rules, x.id) > under ? x.n : 0), 0);
    room = Math.min(room, places - held);
  }
  const stacks = p.conf?.stacks;
  if (stacks) room = Math.min(room, (stacks[item] ?? 0) * STORE_STACK - amountOf(p.store, item));
  return Math.max(0, room);
}

/** The age whose older items would be given more stacks than their places hold, and more than before; null: all fits. */
export function overAge(rules: Rules, p: Placed, stacks: Record<string, number>): { over: number; total: number } | null {
  const sorts = sortsFor(rules, p), before = p.conf?.stacks ?? {};
  for (const over of [0, ...sorts.map((x) => x.age).filter((a) => a !== Infinity)]) {
    const sum = (map: Record<string, number>) => Object.entries(map).reduce((n, [id, x]) => n + (over === 0 || itemAge(rules, id) > over ? x : 0), 0);
    const total = Math.floor(sorts.reduce((n, x) => n + (x.age > over ? x.places : 0), 0) / STORE_STACK);
    if (sum(stacks) > total && sum(stacks) > sum(before)) return { over, total };
  }
  return null;
}

/** The stacks of each sort of places, those given out: an item fills the places of the oldest sort it may, first. */
export function stackSorts(rules: Rules, p: Placed): { age: number; used: number; total: number }[] {
  const sorts = sortsFor(rules, p), chosen = Object.entries(p.conf?.stacks ?? {});
  let carry = 0, under = 0;
  return sorts.map(({ age, places }, i) => {
    const last = i === sorts.length - 1;
    const asked = carry + chosen.reduce((n, [id, x]) => n + (itemAge(rules, id) > under && (last || itemAge(rules, id) <= age) ? x : 0), 0);
    const total = Math.floor(places / STORE_STACK), used = last ? asked : Math.min(asked, total);
    carry = asked - used;
    under = age;
    return { age, used, total };
  });
}

export const STORE_TEXTS: Record<string, string> = {
  stacks_too_many: "Pas assez de piles : {n} en tout.",
  stacks_age: "Pas de place pour l'âge {age} : {n} piles." };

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
