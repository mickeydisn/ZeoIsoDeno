/**
 * The inventory of a storage (a depot): the player sets how many stacks of 60 of each item it keeps (`conf.stacks`).
 * With stacks set it takes the chosen items only, each up to its stacks; with none set, anything up to its capacity.
 * A growing storage may give places by age (levels.ts, `capacityByAge`): places of age N hold items of age N only.
 * Lowering a number destroys nothing: what is in excess, or has no place of its age, stays until it is taken. Pure.
 */
import { capacityByAge, capacityOf, itemAge } from "./levels.ts";
import { buildOf } from "./rules.ts";
import { amountOf, depotRoom } from "./walking.ts";
import { accepts } from "./conf.ts";
import type { BuildDef, GameState, Placed, Rules, Stack, Why } from "./types.ts";

/** Pieces in one stack of a storage. */
export const STORE_STACK = 60;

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

/** What a list adds up to, age by age. */
function byAge(rules: Rules, list: Iterable<readonly [item: string, n: number]>): Map<number, number> {
  const out = new Map<number, number>();
  for (const [id, n] of list) out.set(itemAge(rules, id), (out.get(itemAge(rules, id)) ?? 0) + n);
  return out;
}

export interface AgePlaces {
  /** `Infinity`: places for any item. */
  age: number;
  places: number;
  /** Pieces in them. */
  held: number;
}

/**
 * The places of each age and what lies in them. An item goes to the places of its own age, then to those for any item.
 * What has no place of its own (goods of before) is counted nowhere here: `misplaced`.
 */
export function placesByAge(rules: Rules, p: Placed): AgePlaces[] {
  const held = byAge(rules, p.store.map((x) => [x.id, x.n] as const));
  let rest = [...held.values()].reduce((a, n) => a + n, 0);
  return sortsFor(rules, p).map(({ age, places }) => {
    const n = Math.min(places, age === Infinity ? rest : held.get(age) ?? 0);
    rest -= n;
    return { age, places, held: n };
  });
}

/** An archive takes the things of research only. */
const outOf = (rules: Rules, p: Placed, item: string): boolean => buildOf(rules, p.build)?.archive?.includes(item) === false;

/** May the storage hold this item at all, by its age? */
export const holdsAge = (rules: Rules, p: Placed, item: string): boolean => {
  if (outOf(rules, p, item)) return false;
  const sorts = sortsFor(rules, p);
  return !sorts.length || sorts.some((x) => x.age === Infinity || x.age === itemAge(rules, item));
};

/** What lies in a storage that has no place of its age: it stays until it is taken. */
export const misplaced = (rules: Rules, p: Placed): Stack[] => p.store.filter((x) => x.n > 0 && !holdsAge(rules, p, x.id));

/** Does the storage take this item: its age, and the choice of the player. */
export const takes = (rules: Rules, p: Placed, item: string): boolean => accepts(p, item) && holdsAge(rules, p, item);

/** The free places an item of this age finds, whatever the player chose. */
function ageRoom(rules: Rules, p: Placed, age: number): number {
  const free = placesByAge(rules, p).reduce((n, x) => n + (x.age === age || x.age === Infinity ? x.places - x.held : 0), 0);
  // goods with no place of their age lie on those of the others
  return Math.min(free, depotRoom(p, buildOf(rules, p.build)));
}

/** How many more pieces of `item` the storage takes. */
export function roomFor(rules: Rules, p: Placed, item: string): number {
  if (outOf(rules, p, item)) return 0;
  let room = ageRoom(rules, p, itemAge(rules, item));
  const stacks = p.conf?.stacks;
  if (stacks) room = Math.min(room, (stacks[item] ?? 0) * STORE_STACK - amountOf(p.store, item));
  return Math.max(0, room);
}

/** The age whose items would be given more stacks than their places hold, and more than before; null: all fits. */
export function overAge(rules: Rules, p: Placed, stacks: Record<string, number>): { age: number; total: number } | null {
  const sorts = sortsFor(rules, p), sum = byAge(rules, Object.entries(stacks)), before = byAge(rules, Object.entries(p.conf?.stacks ?? {}));
  const own = (age: number) => Math.floor((sorts.find((x) => x.age === age)?.places ?? 0) / STORE_STACK);
  const spill = [...sum].reduce((n, [age, x]) => n + Math.max(0, x - own(age)), 0);
  if (spill <= own(Infinity)) return null;
  for (const [age, n] of [...sum].sort((a, b) => a[0] - b[0])) {
    if (n > own(age) && n > (before.get(age) ?? 0)) return { age, total: own(age) + own(Infinity) };
  }
  return null;
}

/** The stacks of each sort of places, those given out: an item takes the places of its age, then those for any item. */
export function stackSorts(rules: Rules, p: Placed): { age: number; used: number; total: number }[] {
  const sum = byAge(rules, Object.entries(p.conf?.stacks ?? {}));
  let rest = [...sum.values()].reduce((a, n) => a + n, 0);
  return sortsFor(rules, p).map(({ age, places }) => {
    const total = Math.floor(places / STORE_STACK), used = age === Infinity ? rest : Math.min(total, sum.get(age) ?? 0);
    rest -= used;
    return { age, used, total };
  });
}

/** What the player builds to hold things of this age: a kind of one of `near`, else a storage of the rules. */
export function storageFor(rules: Rules, age: number, near: readonly Placed[] = []): string {
  for (const p of near) {
    const def = buildOf(rules, p.build), kind = p.grow && def?.grows?.kinds.find((k) => k.gives?.capacity && k.gives.storeAge === age);
    if (kind) return `${kind.name} (${def!.name})`;
  }
  const depots = rules.builds.filter((b) => b.role === "depot" && b.capacity && !b.archive).sort((a, b) => a.age - b.age);
  return (depots.find((b) => b.storeAge === age) ?? depots.findLast((b) => b.storeAge === undefined && b.age <= age) ?? depots[0])?.name ?? "";
}

/**
 * Why none of these reserves takes `item` when it is a matter of age: none has places of its age, or those are full
 * while others are free. Null: another reason (the player's choice, or a full reserve).
 */
export function ageWhy(rules: Rules, depots: readonly Placed[], item: string): Why | null {
  const age = itemAge(rules, item), willing = depots.filter((d) => accepts(d, item) && !outOf(rules, d, item)), fit = willing.filter((d) => holdsAge(rules, d, item));
  if (!willing.length) return null;
  const vars = { item: rules.items.find((i) => i.id === item)?.name ?? item, age };
  if (!fit.length) return { code: "store_no_age", vars: { ...vars, build: storageFor(rules, age, willing) } };
  const full = fit.find((d) => ageRoom(rules, d, age) <= 0 && depotRoom(d, buildOf(rules, d.build)) > 0);
  if (!full || fit.some((d) => roomFor(rules, d, item) > 0)) return null;
  return { code: "store_age_full", vars: { ...vars, build: buildOf(rules, full.build)?.name ?? "" } };
}

export const STORE_TEXTS: Record<string, string> = {
  stacks_too_many: "Pas assez de piles : {n} en tout.",
  stacks_age: "Pas assez de places pour l'âge {age} : {n} piles en tout.",
  store_no_age: "{item} : aucune place pour l'âge {age} ici. Il faut : {build}.",
  store_age_full: "{build} : les places de l'âge {age} sont pleines ({item}).",
};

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
