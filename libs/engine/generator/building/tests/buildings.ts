/** The real buildings for the tests: the files of iso-config/, put together as the game gets them. */
import type { BuildingConfig } from "../types.ts";
import { type BuildingFiles, readLibrary } from "../assemble/library.ts";
import { graphConfig } from "../assemble/assemble.ts";

const root = new URL("../../../../../iso-config/", import.meta.url);

/** Every JSON file of a folder of iso-config/, parsed, by name. */
export function readConf(folder: string): Record<string, unknown> {
  const dir = new URL(`${folder}/`, root);
  return Object.fromEntries(
    [...Deno.readDirSync(dir)].filter((e) => e.isFile && e.name.endsWith(".json")).map((e) => e.name.slice(0, -5)).sort()
      .map((name) => [name, JSON.parse(Deno.readTextFileSync(new URL(`${name}.json`, dir)))]),
  );
}

export const FILES: BuildingFiles = {
  graphs: readConf("generator-building-graph"),
  kits: readConf("asset-building-kit"),
  kits3d: readConf("asset-voxel-building-kit"),
  buildings: readConf("building-config"),
};
export const LIBRARY = readLibrary(FILES);
export const BUILDINGS: Record<string, BuildingConfig> = LIBRARY.configs;

/** An old building kept for the tests (house_a, manor_a...), else a real building, else a graph. A copy. */
export function building(name: string): BuildingConfig {
  try {
    return JSON.parse(Deno.readTextFileSync(new URL(`./fixtures/${name}.json`, import.meta.url)));
  } catch {
    return structuredClone(BUILDINGS[name] ?? graphConfig(name, LIBRARY.parts.graphs[name]));
  }
}
