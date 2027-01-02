/**
 * What the rules say of each good. Level 1: gathered, dug or fished; level n: made of goods of level n - 1 at most. With
 * several recipes, that of a workshop counts before one by hand, then the first that can be had, then the simplest. `uses`: what asks for it in the rules.
 * Imported by read/resources.ts and balance/ (compare, control, uses); prints nothing.
 */
import { ageOf } from "../../../../libs/engine/game/research/research.ts";
import type { Rules, Stack } from "../../../../libs/engine/game/types.ts";

export interface Good {
  id: string;
  name: string;
  level: number;
  /** The age from which it can be had. */
  age: number;
  uses: { recipes: number; sites: number; studies: number; food: boolean };
}
interface Way {
  out: string[];
  in: Stack[];
  age: number;
  hand: boolean;
}

export function goodsOf(rules: Rules): Map<string, Good> {
  const ageOfNeed = (id?: string) => {
    const u = rules.unlocks.find((x) => x.id === id);
    return u ? ageOf(rules, u) : 1;
  };
  const works = rules.builds.filter((b) => b.workshop), shops = works.filter((b) => !b.id.includes("~"));
  const ways: Way[] = [
    ...shops.map((b) => ({ out: b.workshop!.out.map((o) => o.id), in: b.workshop!.in, age: b.age, hand: false })),
    // made by hand, or at the slab: as soon as its goods are there, and the research it waits for
    ...rules.recipes.map((r) => ({ out: [r.out.id], in: r.in, age: ageOfNeed(r.needs), hand: true })),
  ];
  const dug = new Map<string, number>();
  for (const b of rules.builds) if (b.extractor) dug.set(b.extractor.item, Math.min(b.age, dug.get(b.extractor.item) ?? 99));
  const made = new Set(ways.flatMap((w) => w.out)), ages = new Map<string, number>(), levels = new Map<string, number>();
  for (const i of rules.items) if (dug.has(i.id) || !made.has(i.id)) ages.set(i.id, dug.get(i.id) ?? 1), levels.set(i.id, 1);
  /** Known once all its goods are: the largest of them. */
  const most = (w: Way, of: Map<string, number>) => w.in.every((c) => of.has(c.id)) ? Math.max(0, ...w.in.map((c) => of.get(c.id)!)) : undefined;
  for (let moved = true; moved;) {
    moved = false;
    for (const w of ways) {
      const from = most(w, ages);
      if (from === undefined) continue;
      for (const id of w.out) if (Math.max(w.age, from) < (ages.get(id) ?? 99)) ages.set(id, Math.max(w.age, from)), moved = true;
    }
  }
  // the way that names the level: a workshop, the earliest, the simplest
  const wayOf = (id: string) => ways.filter((w) => w.out.includes(id) && most(w, ages) !== undefined).sort((a, b) => Number(a.hand) - Number(b.hand) || Math.max(a.age, most(a, ages)!) - Math.max(b.age, most(b, ages)!) || a.in.length - b.in.length)[0];
  for (let moved = true; moved;) {
    moved = false;
    for (const id of made) {
      const way = levels.has(id) ? undefined : wayOf(id), from = way && most(way, levels);
      if (from !== undefined) levels.set(id, 1 + from), moved = true;
    }
  }
  const foods = new Set(rules.settings.foods ?? []), has = (list: readonly Stack[] | undefined, id: string) => !!list?.some((c) => c.id === id);
  return new Map(rules.items.filter((i) => levels.has(i.id)).map((i) => [i.id, {
    id: i.id,
    name: i.name,
    level: levels.get(i.id)!,
    age: ages.get(i.id)!,
    uses: {
      recipes: new Set(ways.filter((w) => has(w.in, i.id)).map((w) => w.out.join())).size,
      sites: rules.builds.reduce((n, b) => n + (has(b.cost, i.id) ? 1 : 0) + (b.stages ?? []).filter((s) => has(s.cost, i.id)).length + (b.grows?.kinds ?? []).filter((k) => has(k.cost, i.id)).length, 0),
      studies: rules.unlocks.filter((u) => has(u.cost, i.id)).length,
      food: foods.has(i.id),
    },
  }]));
}
