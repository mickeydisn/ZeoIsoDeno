/**
 * The robot's world: the real map of the page (iso-config/generator-map/bois-vallee), read without a
 * browser (libs/engine/world/mayor/world.ts).
 */
import { campPatch } from "../../engine/generator/city/campPatch.ts";
import { checkCityConf } from "../../engine/generator/city/conf.ts";
import { landConf } from "../../engine/generator/map/lands/lands.ts";
import { parseMapFiles } from "../../engine/generator/map/conf.ts";
import { MAP_FILES } from "../../engine/generator/map/types.ts";
import { MAP_CONFIG_DIR } from "../map/mapConfigs.ts";
import { type RobotWorld, worldOf } from "../../engine/world/mayor/world.ts";
import type { Rules } from "../../engine/game/types.ts";

export type { RobotWorld } from "../../engine/world/mayor/world.ts";

/** The map where a game starts. */
const HOME = "bois-vallee";

export function realWorld(rules: Rules, half?: number, name = HOME, code = ""): RobotWorld {
  const { conf } = parseMapFiles(Object.fromEntries(MAP_FILES.map((k) => [k, Deno.readTextFileSync(`${MAP_CONFIG_DIR}/${name}/${k}.json`)])));
  // a drawn land (lands.ts), when its code is given
  const land = code ? landConf(conf, code) : conf;
  // the page clears the start of its first map, and the mayor plays on that ground (landOf.ts: another planet has no camp)
  const camp = name === HOME ? checkCityConf(JSON.parse(Deno.readTextFileSync(new URL(`../../../iso-config/generator-city/${HOME}.json`, import.meta.url)))).conf?.camp : undefined;
  return worldOf(rules, land, half, camp ? campPatch(land, camp) : undefined);
}
