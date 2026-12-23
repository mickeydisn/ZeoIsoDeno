/**
 * What a player can HAVE at a given age on a set of rules, said from the rules alone: found on the land, taken
 * by a post, made by a workshop or a recipe he can build and research at that age. Nothing is given.
 */
import type { BuildDef, Rules, Stack, UnlockDef } from "@iso-engine/game/types.ts";

export interface Reach {
  items: Set<string>;
  builds: Set<string>;
  unlocks: Set<string>;
  /** Who gives each item the first time: "kiln", "the land"… */
  from: Map<string, string>;
}

export function reachAt(rules: Rules, age: number): Reach {
  const got: Reach = { items: new Set(), builds: new Set(), unlocks: new Set(), from: new Map() };
  let moved = true;
  const have = (list: Stack[]) => list.every((x) => got.items.has(x.id));
  const item = (id: string, who: string) => {
    if (got.items.has(id)) return;
    got.items.add(id);
    got.from.set(id, who);
    moved = true;
  };
  const gate = (b: BuildDef) => rules.unlocks.filter((u) => u.effects.builds?.includes(b.id));
  const open = (u: UnlockDef) => (u.age ?? 1) <= age && (u.needs ?? []).every((n) => got.unlocks.has(n)) && have(u.cost);
  for (const b of rules.builds) for (const x of b.salvage ?? []) item(x.id, "the wreck");
  while (moved) {
    moved = false;
    for (const h of rules.harvest) {
      if (h.gives) item(h.gives.id, "the land");
      if (h.bonus && got.unlocks.has(h.bonus.needs)) item(h.bonus.id, "the land");
    }
    // a research with nothing to pay and `auto` is given by the game itself
    for (const u of rules.unlocks) if (!got.unlocks.has(u.id) && open(u)) (got.unlocks.add(u.id), moved = true);
    for (const b of rules.builds) {
      const locks = gate(b);
      if (b.age > age || (locks.length && !locks.some((u) => got.unlocks.has(u.id)))) continue;
      if (!have([...b.cost, ...(b.stages ?? []).flatMap((s) => s.cost)])) continue;
      if (!got.builds.has(b.id)) (got.builds.add(b.id), moved = true);
      if (b.extractor) item(b.extractor.item, b.id);
      if (b.workshop && have(b.workshop.in)) for (const x of b.workshop.out) item(x.id, b.id);
    }
    for (const r of rules.recipes) {
      if ((r.at === "hand" || got.builds.has(r.at)) && have(r.in)) item(r.out.id, `recipe ${r.id}`);
    }
  }
  return got;
}
