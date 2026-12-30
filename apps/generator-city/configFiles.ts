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
import { configStore } from "../../libs/server/config/index.ts";
import { CITY_CONF_DIR } from "@iso-engine/config/paths.ts";
import { parseBuildingTypes } from "@iso-engine/generator/city/model.ts";
import { readMapConfigs } from "../../libs/server/map/mapConfigs.ts";
import { addStoreRoutes } from "../../libs/server/config/http.ts";

export const TOOLS_CITY_API = "/generator-city/api";
export const CONFIG_DIR = pathFrom(import.meta.url, `../../${CITY_CONF_DIR}`);
/** Every config file as text, by name, default first (the store writes it from the game's defaults when missing). */
export const readConfigs = (): Promise<Record<string, string>> => configStore.texts("generator-city");

export async function readBuildingTypes(): Promise<
  { id: string; name: string }[]
> {
  try {
    return parseBuildingTypes(await configStore.texts("building-config")).sort((a, b) => a.id.localeCompare(b.id));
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
