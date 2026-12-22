/**
 * The land drawn under the game: the valley with its camp, or a planet's own map. Pure.
 */
import type { CityConf } from "@iso-engine/generator/city/conf.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";

export interface Land {
  conf: MapConf;
  /** The camp laid by the map (`CityConf.camp`), or null. */
  town: CityConf | null;
  /** Whether the map grows a city. A planet has none: without a camp it grew one of plain preview blocks. */
  city: boolean;
}

/** Maps drawn with their own seed: their shape was chosen (islands, the start on land) and another seed loses it. */
const OWN_SEED = ["oceane"];

/** `planet`: the name and the config of its map when the game is there (null: the valley), drawn with the seed of the save. */
export function landOf(valley: MapConf, planet: { map: string; conf: MapConf } | null, planetSeed: unknown, town: CityConf | null): Land {
  if (!planet) return { conf: valley, town, city: true };
  const seed = OWN_SEED.includes(planet.map) ? planet.conf.world.seed : String(planetSeed);
  return { conf: { ...planet.conf, world: { ...planet.conf.world, seed } }, town: null, city: false };
}
