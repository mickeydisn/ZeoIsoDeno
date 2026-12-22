/** The land of the game: the valley keeps its camp, a planet gets its own map and no city of blocks. */
import { assertEquals } from "jsr:@std/assert@1";
import type { CityConf } from "@iso-engine/generator/city/conf.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { landOf } from "../web/landOf.ts";

const conf = (seed: string) => ({ world: { seed } }) as unknown as MapConf;
const town = { camp: {} } as unknown as CityConf;

Deno.test("the valley keeps its camp", () => {
  const valley = conf("vallee");
  assertEquals(landOf(valley, null, 5, town), { conf: valley, town, city: true });
});

Deno.test("a planet: its map with the seed of the save, and no city", () => {
  const land = landOf(conf("vallee"), conf("oceane12"), 77, town);
  assertEquals([land.conf.world.seed, land.town, land.city], ["77", null, false]);
});
