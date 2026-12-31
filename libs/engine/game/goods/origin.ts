/**
 * Where things come from. `reachable` says what can be had at all (the camp, the villages, the
 * towns); `originOf` how many lands a thing needs (1: the camp alone).
 */
import type { Rules, Stack } from "../types.ts";

interface Maker {
  in: Stack[];
  out: Stack[];
}

const makersOf = (rules: Rules): Maker[] => [
  ...rules.recipes.map((r) => ({ in: r.in, out: [r.out] })),
  ...rules.builds.filter((b) => b.workshop).map((b) => b.workshop!),
];

/** What the camp itself gives: its plants and veins, its posts, the parts found. */
function local(rules: Rules): string[] {
  return [
    ...rules.harvest.flatMap((h) => h.gives ? [h.gives.id, ...(h.also ? [h.also.id] : [])] : []),
    ...rules.builds.flatMap((b) => b.extractor ? [b.extractor.item] : []),
    ...(rules.parts ?? []).map((p) => p.item),
    ...(rules.biomes ?? []).filter((b) => b.home).flatMap((b) => b.gives.map((g) => g.id)),
  ];
}

/** Everything that can be had, each with the foreign lands (biome ids) it takes. */
export function originsOf(rules: Rules): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>(local(rules).map((id) => [id, new Set<string>()]));
  const offer = (id: string, lands: Set<string>) => {
    const old = out.get(id);
    if (old && old.size <= lands.size) return false;
    out.set(id, lands);
    return true;
  };
  const far = [
    ...(rules.biomes ?? []).filter((b) => !b.home && !b.world).map((b) => ({ land: b.id, gives: b.gives })),
    ...(rules.neighbours ?? []).map((n) => ({ land: n.biome, gives: n.exchanges.map((x) => x.give) })),
  ];
  for (const f of far) for (const g of f.gives) offer(g.id, new Set([f.land]));
  const makers = makersOf(rules);
  for (let changed = true; changed;) {
    changed = false;
    for (const m of makers) {
      if (!m.in.every((s) => out.has(s.id))) continue;
      const lands = new Set(m.in.flatMap((s) => [...out.get(s.id)!]));
      for (const o of m.out) changed = offer(o.id, lands) || changed;
    }
  }
  return out;
}

/** Tier of a thing: 1 for the camp alone, +1 per other land; 0 when it cannot be had. */
export function originOf(rules: Rules, item: string): number {
  const lands = originsOf(rules).get(item);
  return lands ? lands.size + 1 : 0;
}
