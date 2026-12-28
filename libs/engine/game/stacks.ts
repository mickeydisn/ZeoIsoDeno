/**
 * The inventory of a storage (a depot): the player sets how many stacks of 60 of each item it keeps (`conf.stacks`).
 * With stacks set it takes the chosen items only, each up to its stacks; with none set, anything up to its capacity.
 * A growing storage may give places by age (levels.ts, `capacityByAge`): places of age N hold items of age N only.
 * Lowering a number destroys nothing: what is in excess, or has no place of its age, stays until it is taken. Pure.
 */
import { type AgeCapacity, capacityByAge, capacityOf, itemAge } from "./levels.ts";
import { buildOf, nameOf } from "./rules.ts";
import { amountOf, depotRoom } from "./piles.ts";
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
  /** `Infinity`: places for any item, or for the things of `accepts`. */
  age: number;
  accepts?: readonly string[];
  places: number;
  /** Pieces in them. */
  held: number;
}

/** Do these places take the item? */
const sortTakes = (rules: Rules, x: AgeCapacity, item: string): boolean => x.accepts ? x.accepts.includes(item) : x.age === Infinity || x.age === itemAge(rules, item);

/**
 * Amounts of items put in the places: those with fewer choices first, each in the places listed for it, then those of
 * its age, then those for any item. `held`: what each sort then holds. `spill`: what found no place, by item.
 */
function fill(rules: Rules, sorts: readonly AgeCapacity[], list: Iterable<readonly [item: string, n: number]>, room = sorts.map((x) => x.places)): { held: number[]; spill: Map<string, number> } {
  const held = sorts.map(() => 0), spill = new Map<string, number>();
  const rank = (x: AgeCapacity) => x.accepts ? 0 : x.age === Infinity ? 2 : 1;
  const items = [...list].map(([item, n]) => ({ item, n, at: sorts.map((_, i) => i).filter((i) => sortTakes(rules, sorts[i], item)).sort((a, b) => rank(sorts[a]) - rank(sorts[b])) }));
  for (const x of items.sort((a, b) => a.at.length - b.at.length)) {
    let n = x.n;
    for (const i of x.at) {
      const put = Math.min(n, room[i] - held[i]);
      held[i] += put, n -= put;
    }
    if (n > 0) spill.set(x.item, (spill.get(x.item) ?? 0) + n);
  }
  return { held, spill };
}

/**
 * The places of each sort and what lies in them. An item goes to the places listed for it or of its own age, then to
 * those for any item. What has no place of its own (goods of before) is counted nowhere here: `misplaced`.
 */
export function placesByAge(rules: Rules, p: Placed): AgePlaces[] {
  const sorts = sortsFor(rules, p), { held } = fill(rules, sorts, p.store.map((x) => [x.id, x.n] as const));
  return sorts.map((x, i) => ({ ...x, held: held[i] }));
}

/** The places of `p` an item goes to first: those listed for it, those of its age, then those for any item. */
export function sortOf<T extends AgePlaces>(rules: Rules, sorts: readonly T[], item: string): T | undefined {
  const fit = sorts.filter((x) => sortTakes(rules, x, item));
  return fit.find((x) => x.accepts) ?? fit.find((x) => x.age !== Infinity) ?? fit[0];
}

/** What these places are called: listed ones by the block that gives them, the others by their age. */
export function placesName(rules: Rules, p: Placed, x: Pick<AgePlaces, "age" | "accepts">): string {
  if (!x.accepts) return x.age === Infinity ? "Tous âges" : `Âge ${x.age}`;
  const kind = buildOf(rules, p.build)?.grows?.kinds.find((k) => k.accepts === x.accepts);
  return kind?.name ?? x.accepts.slice(0, 3).map((id) => nameOf(rules, id)).join(", ");
}

/** An archive takes the things of research only. */
const outOf = (rules: Rules, p: Placed, item: string): boolean => buildOf(rules, p.build)?.archive?.includes(item) === false;

/** May the storage hold this item at all, by its age? */
export const holdsAge = (rules: Rules, p: Placed, item: string): boolean => {
  if (outOf(rules, p, item)) return false;
  const sorts = sortsFor(rules, p);
  return !sorts.length || sorts.some((x) => sortTakes(rules, x, item));
};

/** What lies in a storage that has no place of its age: it stays until it is taken. */
export const misplaced = (rules: Rules, p: Placed): Stack[] => p.store.filter((x) => x.n > 0 && !holdsAge(rules, p, x.id));

/** Does the storage take this item: its age, and the choice of the player. */
export const takes = (rules: Rules, p: Placed, item: string): boolean => accepts(p, item) && holdsAge(rules, p, item);

/** The free places this item finds, whatever the player chose. */
function itemRoom(rules: Rules, p: Placed, item: string): number {
  const free = placesByAge(rules, p).reduce((n, x) => n + (sortTakes(rules, x, item) ? x.places - x.held : 0), 0);
  // goods with no place of their own lie on those of the others
  return Math.min(free, depotRoom(p, buildOf(rules, p.build)));
}

/** How many more pieces of `item` the storage takes. */
export function roomFor(rules: Rules, p: Placed, item: string): number {
  if (outOf(rules, p, item)) return 0;
  let room = itemRoom(rules, p, item);
  const stacks = p.conf?.stacks;
  if (stacks) room = Math.min(room, (stacks[item] ?? 0) * STORE_STACK - amountOf(p.store, item));
  return Math.max(0, room);
}

/** The stacks given out, in the whole stacks of each sort of places. */
function stackFill(rules: Rules, p: Placed, stacks: Record<string, number>) {
  const sorts = sortsFor(rules, p), room = sorts.map((x) => Math.floor(x.places / STORE_STACK));
  return { sorts, room, ...fill(rules, sorts, Object.entries(stacks), room) };
}

/** The age whose items would be given more stacks than their places hold, and more than before; null: all fits. */
export function overAge(rules: Rules, p: Placed, stacks: Record<string, number>): { age: number; total: number } | null {
  const { sorts, room, spill } = stackFill(rules, p, stacks), before = p.conf?.stacks ?? {};
  if (!sorts.length) return null;
  for (const [item] of [...spill].sort((a, b) => itemAge(rules, a[0]) - itemAge(rules, b[0]))) {
    if ((stacks[item] ?? 0) > (before[item] ?? 0)) return { age: itemAge(rules, item), total: sorts.reduce((n, x, i) => n + (sortTakes(rules, x, item) ? room[i] : 0), 0) };
  }
  return null;
}

/** The stacks of each sort of places, those given out. */
export function stackSorts(rules: Rules, p: Placed): { age: number; accepts?: readonly string[]; used: number; total: number }[] {
  const { sorts, room, held } = stackFill(rules, p, p.conf?.stacks ?? {});
  return sorts.map((x, i) => ({ age: x.age, ...(x.accepts ? { accepts: x.accepts } : {}), used: held[i], total: room[i] }));
}

/** The block that lists this item, "Grenier (Les greniers)": of one of `near`, else of the oldest quarter. */
function kindStorage(rules: Rules, item: string, near: readonly Placed[]): string | undefined {
  const defs = [...near.map((p) => p.grow ? buildOf(rules, p.build) : undefined), ...[...rules.builds].sort((a, b) => a.age - b.age)];
  for (const def of defs) {
    const kind = def?.grows?.kinds.find((k) => k.gives?.capacity && k.accepts?.includes(item));
    if (kind) return `${kind.name} (${def!.name})`;
  }
}

/** What the player builds to hold this item, or things of this age: a kind of one of `near`, else a storage of the rules. */
export function storageFor(rules: Rules, age: number, near: readonly Placed[] = [], item?: string): string {
  const listed = item === undefined ? undefined : kindStorage(rules, item, near);
  if (listed) return listed;
  for (const p of near) {
    const def = buildOf(rules, p.build), kind = p.grow && def?.grows?.kinds.find((k) => k.gives?.capacity && !k.accepts && k.gives.storeAge === age);
    if (kind) return `${kind.name} (${def!.name})`;
  }
  const depots = rules.builds.filter((b) => b.role === "depot" && b.capacity && !b.archive).sort((a, b) => a.age - b.age);
  return (depots.find((b) => b.storeAge === age) ?? depots.findLast((b) => b.storeAge === undefined && b.age <= age) ?? depots[0])?.name ?? "";
}

/**
 * Why none of these reserves takes `item` when it is a matter of places: none has any for it, or those are full while
 * others are free. Null: another reason (the player's choice, or a full reserve).
 */
export function ageWhy(rules: Rules, depots: readonly Placed[], item: string): Why | null {
  const age = itemAge(rules, item), willing = depots.filter((d) => accepts(d, item) && !outOf(rules, d, item)), fit = willing.filter((d) => holdsAge(rules, d, item));
  if (!willing.length) return null;
  const vars = { item: rules.items.find((i) => i.id === item)?.name ?? item, age }, listed = kindStorage(rules, item, willing);
  if (!fit.length) return { code: listed ? "store_no_kind" : "store_no_age", vars: { ...vars, build: listed ?? storageFor(rules, age, willing) } };
  const full = fit.find((d) => itemRoom(rules, d, item) <= 0 && depotRoom(d, buildOf(rules, d.build)) > 0);
  if (!full || fit.some((d) => roomFor(rules, d, item) > 0)) return null;
  return { code: listed ? "store_kind_full" : "store_age_full", vars: { ...vars, build: listed ?? buildOf(rules, full.build)?.name ?? "" } };
}

export const STORE_TEXTS: Record<string, string> = {
  stacks_too_many: "Pas assez de piles : {n} en tout.",
  stacks_age: "Pas assez de places pour l'âge {age} : {n} piles en tout.",
  store_no_age: "{item} : aucune place pour l'âge {age} ici. Il faut : {build}.",
  store_age_full: "{build} : les places de l'âge {age} sont pleines ({item}).",
  store_no_kind: "{item} : aucune réserve ici ne le prend. Il faut : {build}.",
  store_kind_full: "{item} : les places sont pleines. Il en faut encore : {build}.",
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
