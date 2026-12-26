/** The real buildings for the tests: the files of iso-config/, put together as the game gets them. */
import type { BuildingConfig } from "../types.ts";
import { type BuildingFiles, readLibrary } from "../assemble/library.ts";
import { graphConfig } from "../assemble/assemble.ts";
import { confFolder as readConf } from "../../../config/tests/realConfig.ts";

/** Every JSON file of a folder of iso-config/, parsed, by name. */
export { readConf };

export const FILES: BuildingFiles = {
  graphs: readConf("generator-building-graph"),
  kits: readConf("asset-building-kit"),
  kits3d: readConf("asset-voxel-building-kit"),
  buildings: readConf("building-config"),
};
export const LIBRARY = readLibrary(FILES);
export const BUILDINGS: Record<string, BuildingConfig> = LIBRARY.configs;

/** An old building kept for the tests (house_a, townhouse_a...), else a real building, else a graph. A copy. */
export function building(name: string): BuildingConfig {
  try {
    return JSON.parse(Deno.readTextFileSync(new URL(`./fixtures/${name}.json`, import.meta.url)));
  } catch {
    return structuredClone(BUILDINGS[name] ?? graphConfig(name, LIBRARY.parts.graphs[name]));
  }
}
