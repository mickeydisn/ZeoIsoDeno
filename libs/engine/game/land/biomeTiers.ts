/** The craft level of an item: how many biomes its raw materials ask for (1 = the camp's land is enough). */
import type { GameState, Rules } from "../types.ts";

/** The raw materials of an item: down its recipes to what no recipe makes. */
function rawsOf(rules: Rules, item: string, seen = new Set<string>()): Set<string> {
  const out = new Set<string>();
  if (seen.has(item)) return out;
  seen.add(item);
  const recipe = rules.recipes.find((r) => r.out.id === item);
  if (!recipe) return out.add(item);
  for (const st of recipe.in) for (const raw of rawsOf(rules, st.id, seen)) out.add(raw);
  return out;
}

/**
 * The fewest biomes that together give every raw material of `item` which comes from a biome.
 * The camp's own biome (`home`) always counts as one.
 */
export function biomeLevel(rules: Rules, item: string): number {
  const biomes = rules.biomes ?? [];
  const home = new Set(biomes.filter((b) => b.home).flatMap((b) => b.gives.map((g) => g.id)));
  const away = [...rawsOf(rules, item)].filter((id) => !home.has(id) && biomes.some((b) => b.gives.some((g) => g.id === id)));
  if (!away.length) return 1;
  // the smallest set of the other biomes that holds them all (there are few biomes: every set is tried)
  const others = biomes.filter((b) => !b.home);
  let best = others.length;
  for (let mask = 1; mask < 1 << others.length; mask++) {
    const picked = others.filter((_, i) => mask & (1 << i));
    if (picked.length < best && away.every((id) => picked.some((b) => b.gives.some((g) => g.id === id)))) best = picked.length;
  }
  return 1 + best;
}

/** How many biomes the village reaches: its own land, and each other biome of a town that a link joins. */
export function biomesLinked(s: GameState, rules: Rules): number {
  const home = rules.biomes?.find((b) => b.home)?.id;
  const joined = new Set((s.links ?? []).flatMap((l) => [l.a, l.b]));
  const reached = (s.towns ?? []).filter((t) => joined.has(t.id) && t.biome !== home).map((t) => t.biome);
  return 1 + new Set(reached).size;
}
