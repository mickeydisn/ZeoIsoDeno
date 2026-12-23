/** Which of the drawn lands a biome of the map is (names of iso-config/generator-map, `biomes.json`). */
import { LANDS } from "@iso-engine/asset/isoLife/ground.ts";
import { treePicture } from "@iso-engine/asset/isoLife/trees.ts";

/** The kind after the five of LANDS. */
export const WATER = LANDS.length;

const [STONE, DIRT, SAND, GRASS, SNOW] = LANDS.map((_, i) => i);
const KINDS: Record<string, number> = {
  Volcanic: STONE,
  "Ashen Desert": STONE,
  Montagne: STONE,
  Mont: STONE,
  "Sand Desert": SAND,
  Beach: SAND,
  Plateau: DIRT,
  Savannah: DIRT,
  "Frozen Desert": SNOW,
  "Ice Taiga": SNOW,
  "Ice Desert": SNOW,
  "Alpine Tundra": SNOW,
  Ocean: WATER,
  River: WATER,
};
/** The forests, meadows and steppes, and any biome made later: grass. */
export const landKind = (biome: string, water: boolean): number => water ? WATER : KINDS[biome] ?? GRASS;

/** The picture of a plant of the map in the cartoon look: a tree becomes a tall drawn one (white on snow); the rest is kept. */
export function plantLabel(key: string, kind: number, seed: number): string {
  if (!/^(tree_|VoxTree)/.test(key) || /^tree_[a-z]+_\d/.test(key)) return key;
  const [name] = key.split("#"), label = name.replace(/_(NE|NW|SE|SW)$/, ""), drawn = treePicture(label, seed, kind === SNOW ? "winter" : "summer");
  return drawn === label ? key : `${drawn}_${TURNS[seed >>> 4 & 3]}`;
}
const TURNS = ["NE", "NW", "SW", "SE"];
