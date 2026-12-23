/** Which of the drawn lands a biome of the map is (names of iso-config/generator-map, `biomes.json`). */
import { LANDS } from "@iso-engine/asset/isoLife/ground.ts";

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
