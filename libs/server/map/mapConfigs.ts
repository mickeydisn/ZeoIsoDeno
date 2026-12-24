/**
 * Map config folders on the server: iso-config/generator-map/<name>/, one JSON file
 * per step. Read by the Map Generator (apps/generator-map/configFiles.ts), the
 * City Generator (apps/generator-city/) and the 3D Render page (apps/game-world3d/savedMaps.ts).
 */
import { pathFrom } from "../webApp.ts";
import { exists } from "../files.ts";
import { ASSET_CONF_NAME, MAP_CONF_DIR } from "@iso-engine/config/paths.ts";
import {
  defaultMapConf,
  formatMapFiles,
} from "@iso-engine/generator/map/conf.ts";
import { MAP_TEMPLATE } from "@iso-engine/generator/map/model.ts";
import { MAP_FILES, type MapFiles } from "@iso-engine/generator/map/types.ts";

/** The folder iso-config/generator-map/ (three levels below the repo root). */
export const MAP_CONFIG_DIR = pathFrom(import.meta.url, `../../../${MAP_CONF_DIR}`);

const dirOf = (name: string) => `${MAP_CONFIG_DIR}/${name}`;
const fileOf = (name: string, key: string) => `${dirOf(name)}/${key}.json`;

/** Writes the game's values in default/ for each file that is missing there. */
async function ensureTemplate(): Promise<void> {
  await Deno.mkdir(dirOf(MAP_TEMPLATE), { recursive: true });
  const files = formatMapFiles(defaultMapConf());
  for (const k of MAP_FILES) {
    if (!(await exists(fileOf(MAP_TEMPLATE, k)))) {
      await Deno.writeTextFile(fileOf(MAP_TEMPLATE, k), files[k]);
    }
  }
}

/** The files of every config folder, by name (default first). A missing file is left out. */
export async function readMapConfigs(): Promise<
  Record<string, Partial<MapFiles>>
> {
  await ensureTemplate();
  const names: string[] = [];
  for await (const e of Deno.readDir(MAP_CONFIG_DIR)) {
    if (e.isDirectory && ASSET_CONF_NAME.test(e.name)) names.push(e.name);
  }
  names.sort((
    a,
    b,
  ) => (a === MAP_TEMPLATE ? -1 : b === MAP_TEMPLATE ? 1 : a.localeCompare(b)));
  const out: Record<string, Partial<MapFiles>> = {};
  for (const name of names) {
    const files: Partial<MapFiles> = {};
    for (const k of MAP_FILES) {
      try {
        files[k] = await Deno.readTextFile(fileOf(name, k));
      } catch {
        // missing: the client takes the defaults and reports it
      }
    }
    out[name] = files;
  }
  return out;
}
