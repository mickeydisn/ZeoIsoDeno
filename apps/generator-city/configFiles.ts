/**
 * City config files: the JSON files of iso-config/generator-city/ (format: @iso-engine/generator/city/conf.ts).
 *
 *   GET    /generator-city/api/state          -> { configs: { name: text }, buildingTypes: [{ id, name }],
 *                                             maps: { name: { world: text, ... } } }  (the preview map's configs:
 *                                             iso-config/generator-map/, read by the Map Generator's configFiles.ts)
 *   PUT    /generator-city/api/configs/:name  -> check, then write the body in the stable format
 *                                            (?new=1: 409 if the file exists)
 *   DELETE /generator-city/api/configs/:name  -> delete the file (not default.json)
 *
 * Names are restricted to [A-Za-z0-9_-] so they stay inside the folder.
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { exists } from "../../libs/server/files.ts";
import {
  ASSET_CONF_NAME,
  BUILDING_CONF_DIR,
  CITY_CONF_DIR,
} from "@iso-engine/config/paths.ts";
import {
  defaultCityConf,
  formatCityConf,
} from "@iso-engine/generator/city/conf.ts";
import { parseBuildingTypes } from "@iso-engine/generator/city/model.ts";
import { readMapConfigs } from "../../libs/server/map/mapConfigs.ts";
import { addStoreRoutes } from "../../libs/server/config/http.ts";

export const TOOLS_CITY_API = "/generator-city/api";
export const CONFIG_DIR = pathFrom(import.meta.url, `../../${CITY_CONF_DIR}`);
/** Opened first; cannot be deleted. Created from the game's defaults when missing. */
export const TEMPLATE_NAME = "default";
/** Building types the game knows: the `game` configs of iso-config/building-config/. */
const BUILDING_DIR = pathFrom(import.meta.url, `../../${BUILDING_CONF_DIR}`);

const pathOf = (name: string) => `${CONFIG_DIR}/${name}.json`;

/** Every config file as text, by name. Creates the folder and default.json if missing. */
export async function readConfigs(): Promise<Record<string, string>> {
  await Deno.mkdir(CONFIG_DIR, { recursive: true });
  if (!(await exists(pathOf(TEMPLATE_NAME)))) {
    const conf = defaultCityConf();
    conf.description =
      "The game's DEFAULT_CITY_PARAM (@iso-engine/generator/city/conf.ts).";
    await Deno.writeTextFile(pathOf(TEMPLATE_NAME), formatCityConf(conf));
  }
  const out: Record<string, string> = {};
  const names: string[] = [];
  for await (const e of Deno.readDir(CONFIG_DIR)) {
    if (
      e.isFile && e.name.endsWith(".json") &&
      ASSET_CONF_NAME.test(e.name.slice(0, -5))
    ) names.push(e.name.slice(0, -5));
  }
  names.sort((
    a,
    b,
  ) => (a === TEMPLATE_NAME
    ? -1
    : b === TEMPLATE_NAME
    ? 1
    : a.localeCompare(b))
  );
  for (const name of names) out[name] = await Deno.readTextFile(pathOf(name));
  return out;
}

export async function readBuildingTypes(): Promise<
  { id: string; name: string }[]
> {
  try {
    const texts: Record<string, string> = {};
    for await (const e of Deno.readDir(BUILDING_DIR)) {
      if (e.isFile && e.name.endsWith(".json")) {
        texts[e.name.slice(0, -5)] = await Deno.readTextFile(`${BUILDING_DIR}/${e.name}`);
      }
    }
    return parseBuildingTypes(texts).sort((a, b) => a.id.localeCompare(b.id));
  } catch {
    return [];
  }
}

/** Adds the API routes. Register before mountWebApp's static route. */
export function addConfigRoutes(router: Router): void {
  router.get(`${TOOLS_CITY_API}/state`, async (ctx) => {
    ctx.response.body = {
      configs: await readConfigs(),
      buildingTypes: await readBuildingTypes(),
      maps: await readMapConfigs(),
    };
  });

  // Saves and deletes go through the config store (lib/server/config): checked and formatted there, and every app hears the change.
  addStoreRoutes(router, {
    domain: "generator-city",
    path: `${TOOLS_CITY_API}/configs`,
    saved: (name, result) => ({ saved: name, text: result.text }),
  });
}
