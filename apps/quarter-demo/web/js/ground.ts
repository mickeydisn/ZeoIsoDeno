/**
 * The grounds of the demonstrator, made from the map of the game: its meadow everywhere (same colours, same
 * plants), with no water nor mountain, and a relief of their own; or nothing but one grey, to look at the quarters alone. The page and the drawing make the same land from it. Pure.
 */
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { VOID_BIOME } from "@iso-game/render/scene/landKinds.ts";

export type Ground = "flat" | "slope" | "void";
export const GROUNDS: { id: Ground; name: string }[] = [{ id: "flat", name: "Plat" }, { id: "slope", name: "Pente" }, { id: "void", name: "Transparent" }];

/** The meadow of the map of the game. */
const MEADOW = "1";
/** Of the plants the map would have, the part kept: the quarters are what one looks at. */
const PLANTS = 60;
/** The level in the middle, far above the water. */
const MIDDLE = 144;

/** The levels over the bytes 0 to 255 of the noise, from `MIDDLE`. */
const RELIEF: Record<Ground, [number, number][]> = {
  flat: [[0, 0], [255, 0]],
  slope: [[0, -10], [255, 10]],
  void: [[0, 0], [255, 0]],
};

export function groundConf(base: MapConf, kind: Ground): MapConf {
  const conf = structuredClone(base), { biomes, relief, noise, items, world } = conf, type = biomes.biomes.find((b) => b.id === MEADOW)!.lvlType;
  biomes.matrix = biomes.matrix.map((row) => row.map(() => MEADOW));
  for (const k of Object.keys(biomes.special)) (biomes.special as unknown as Record<string, string>)[k] = MEADOW;
  delete biomes.climate;
  biomes.beachBand = 0;
  Object.assign(relief.peak, Object.fromEntries(Object.keys(relief.peak).map((k) => [k, 0])), { hillPeak: 1, hillPow: 6, riverErosion: 1 });
  relief.ridgeMountain = relief.ridgeAll = 0, relief.gain = 1;
  relief.types[type] = RELIEF[kind].map(([byte, up]) => ({ byte, lvl: MIDDLE + up, pin: false }));
  // one wide wave: hills to climb, not lumps
  noise.layers.lvl = { fold: "none", big: null, octaves: [{ a: 1, f: 1, t: 0 }] };
  world.waterLvl = 0, world.mountLvl = 255, world.frequencyScale = 1, world.noiseBase = 1 / 110, world.smoothPasses = 2;
  delete world.shape;
  delete items.deposits;
  delete items.banks;
  items.items = items.items.filter((i) => i.b.includes(MEADOW) && !/ore/.test(i.key)).map((i) => ({ ...i, b: [MEADOW], flore: { ...i.flore, max: PLANTS } }));
  if (kind === "void") items.items = [], Object.assign(biomes.biomes.find((b) => b.id === MEADOW)!, { name: VOID_BIOME, rgb: ["122", "124", "128"] });
  return conf;
}
