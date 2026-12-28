/**
 * Cities: one biome each, opened by age. A raw item is made in the city of its biome when that city is open, else in the
 * first city (prairie). A transformed item is made in the city that holds its first ingredient. Pure.
 * The raw table is a proposal ("à valider"), editable here.
 */
export const BIOMES: { id: string; name: string }[] = [
  { id: "prairie", name: "Prairie" },
  { id: "forest", name: "Forêt" },
  { id: "hills", name: "Collines" },
  { id: "mountain", name: "Montagne" },
  { id: "coast", name: "Côte" },
  { id: "desert", name: "Désert" },
];

/** Cities open at each age (index = age - 1). */
export const CITIES_OF_AGE = [1, 1, 2, 3, 4, 5, 6];

/** Cities open at an age (the last value holds for the ages after the table). */
export const citiesAt = (age: number): number => CITIES_OF_AGE[Math.min(age, CITIES_OF_AGE.length) - 1] ?? 1;

/** Raw items by biome, in order of preference (the first open biome of the list is where the item is made). "à valider". */
export const RAW_BIOME: Record<string, string[]> = {
  prairie: ["fiber", "wood", "root", "meat", "grain", "flax", "hide", "seed_tree", "milk", "wool", "egg"],
  forest: ["wood", "resin", "hide", "meat"],
  hills: ["stone", "clay", "coal", "iron_ore"],
  mountain: ["copper_ore", "stone", "selenite"],
  coast: ["fish", "coral", "salt", "sand"],
  desert: ["sand", "crude_oil"],
};

/** The city index of a raw item: the first of its biomes that is open, else 0 (prairie). */
export function rawCity(item: string, cities: number): number {
  let best = -1;
  for (const [biome, items] of Object.entries(RAW_BIOME)) {
    if (!items.includes(item)) continue;
    const i = BIOMES.findIndex((b) => b.id === biome);
    if (i >= 0 && i < cities && (best < 0 || i < best)) best = i;
  }
  return best < 0 ? 0 : best;
}
