/**
 * City config files: the JSON files of iso-config/generator-city/ (format: libs/engine/generator/city/conf.ts).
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
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { exists, fail } from "../../libs/server/files.ts";
import { ASSET_CONF_NAME, CITY_CONF_DIR } from "../../iso-config/Constant.ts";
import { defaultCityConf, formatCityConf } from "@engine/generator/city/conf.ts";
import { parseBuildingRegistry } from "../../libs/engine/generator/city/model.ts";
import { readMapConfigs } from "../generator-map/configFiles.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { answerStoreError, writerOf } from "../../libs/server/config/http.ts";

export const TOOLS_CITY_API = "/generator-city/api";
export const CONFIG_DIR = pathFrom(import.meta.url, `../../${CITY_CONF_DIR}`);
/** Opened first; cannot be deleted. Created from the game's defaults when missing. */
export const TEMPLATE_NAME = "default";
/** Building types the game knows: read from its registry (not imported: it pulls in the game). */
const REGISTRY = pathFrom(import.meta.url, "../../iso-engine/map/generator/wcBuilding2/buildingConfigRegistry.ts");

const pathOf = (name: string) => `${CONFIG_DIR}/${name}.json`;

/** Every config file as text, by name. Creates the folder and default.json if missing. */
export async function readConfigs(): Promise<Record<string, string>> {
  await Deno.mkdir(CONFIG_DIR, { recursive: true });
  if (!(await exists(pathOf(TEMPLATE_NAME)))) {
    const conf = defaultCityConf();
    conf.description = "The game's DEFAULT_CITY_PARAM (libs/engine/generator/city/conf.ts).";
    await Deno.writeTextFile(pathOf(TEMPLATE_NAME), formatCityConf(conf));
  }
  const out: Record<string, string> = {};
  const names: string[] = [];
  for await (const e of Deno.readDir(CONFIG_DIR)) {
    if (e.isFile && e.name.endsWith(".json") && ASSET_CONF_NAME.test(e.name.slice(0, -5))) names.push(e.name.slice(0, -5));
  }
  names.sort((a, b) => (a === TEMPLATE_NAME ? -1 : b === TEMPLATE_NAME ? 1 : a.localeCompare(b)));
  for (const name of names) out[name] = await Deno.readTextFile(pathOf(name));
  return out;
}

export async function readBuildingTypes(): Promise<{ id: string; name: string }[]> {
  try {
    return parseBuildingRegistry(await Deno.readTextFile(REGISTRY));
  } catch {
    return [];
  }
}

function nameParam(ctx: Context & { params: { name?: string } }): string | null {
  const name = ctx.params.name ?? "";
  if (ASSET_CONF_NAME.test(name)) return name;
  fail(ctx, 400, "name: letters, digits, _ and - only (64 at most)");
  return null;
}

/** Adds the API routes. Register before mountWebApp's static route. */
export function addConfigRoutes(router: Router): void {
  router.get(`${TOOLS_CITY_API}/state`, async (ctx) => {
    ctx.response.body = { configs: await readConfigs(), buildingTypes: await readBuildingTypes(), maps: await readMapConfigs() };
  });

  // Saves and deletes go through the config store (lib/server/config): checked and formatted there, and every app hears the change.
  router.put(`${TOOLS_CITY_API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    let raw: unknown;
    try {
      raw = JSON.parse(await ctx.request.body.text());
    } catch (e) {
      return fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    }
    try {
      const result = await configStore.write("generator-city", name, raw, {
        create: ctx.request.url.searchParams.get("new") === "1",
        by: writerOf(ctx),
      });
      ctx.response.body = { saved: name, text: result.text };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  router.delete(`${TOOLS_CITY_API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    try {
      await configStore.remove("generator-city", name, { by: writerOf(ctx) });
      ctx.response.body = { deleted: name };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });
}
