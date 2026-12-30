/**
 * The robot's world: the real map of the page (iso-config/generator-map/bois-vallee), read without a
 * browser (libs/engine/game/mayor/see/world.ts).
 */
import { landConf } from "../../engine/generator/map/lands/lands.ts";
import { parseMapFiles } from "../../engine/generator/map/conf.ts";
import { MAP_FILES } from "../../engine/generator/map/types.ts";
import { MAP_CONFIG_DIR } from "../map/mapConfigs.ts";
import { type RobotWorld, worldOf } from "../../engine/game/mayor/see/world.ts";
import type { Rules } from "../../engine/game/types.ts";

export type { RobotWorld } from "../../engine/game/mayor/see/world.ts";

export function realWorld(rules: Rules, half?: number, name = "bois-vallee", code = ""): RobotWorld {
  const { conf } = parseMapFiles(Object.fromEntries(MAP_FILES.map((k) => [k, Deno.readTextFileSync(`${MAP_CONFIG_DIR}/${name}/${k}.json`)])));
  // a drawn land (lands.ts), when its code is given
  return worldOf(rules, code ? landConf(conf, code) : conf, half);
}
