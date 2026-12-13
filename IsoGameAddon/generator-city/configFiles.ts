/**
 * City config files: the JSON files of IsoConf/cities/ (format: cityConf.ts).
 *
 *   GET    /generator-city/api/state          -> { configs: { name: text }, buildingTypes: [{ id, name }] }
 *   PUT    /generator-city/api/configs/:name  -> check, then write the body in the stable format
 *                                            (?new=1: 409 if the file exists)
 *   DELETE /generator-city/api/configs/:name  -> delete the file (not default.json)
 *
 * Names are restricted to [A-Za-z0-9_-] so they stay inside the folder.
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../lib/server/webApp.ts";
import { ASSET_CONF_NAME, CITY_CONF_DIR } from "../../IsoConf/Constant.ts";
import { checkCityConf, defaultCityConf, formatCityConf } from "../../IsoGame/map/generator/city/cityConf.ts";

export const TOOLS_CITY_API = "/generator-city/api";
export const CONFIG_DIR = pathFrom(import.meta.url, `../../${CITY_CONF_DIR}`);
/** Opened first; cannot be deleted. Created from the game's defaults when missing. */
export const TEMPLATE_NAME = "default";
/** Building types the game knows: read from its registry (not imported: it pulls in the game). */
const REGISTRY = pathFrom(import.meta.url, "../../IsoGame/tools/building/buildingConfigRegistry.ts");

const pathOf = (name: string) => `${CONFIG_DIR}/${name}.json`;

async function exists(path: string): Promise<boolean> {
  try {
    await Deno.stat(path);
    return true;
  } catch {
    return false;
  }
}

/** Every config file as text, by name. Creates the folder and default.json if missing. */
export async function readConfigs(): Promise<Record<string, string>> {
  await Deno.mkdir(CONFIG_DIR, { recursive: true });
  if (!(await exists(pathOf(TEMPLATE_NAME)))) {
    const conf = defaultCityConf();
    conf.description = "The game's DEFAULT_CITY_PARAM (IsoGame/map/generator/city/pathConfig.ts).";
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

/** `{ id, name }` of each `buildingConfigRegistry.set("id", { ... name: "..." })`. */
export function parseBuildingRegistry(source: string): { id: string; name: string }[] {
  const out: { id: string; name: string }[] = [];
  const re = /buildingConfigRegistry\.set\(\s*"([^"]+)",\s*\{[\s\S]*?\bname:\s*"([^"]*)"/g;
  for (const m of source.matchAll(re)) out.push({ id: m[1], name: m[2] });
  return out;
}

export async function readBuildingTypes(): Promise<{ id: string; name: string }[]> {
  try {
    return parseBuildingRegistry(await Deno.readTextFile(REGISTRY));
  } catch {
    return [];
  }
}

/**
 * The text to write for a request body, or an error message. The body must
 * be a complete, valid config: nothing is fixed silently on the server.
 */
export function prepareConfig(body: string): { text: string } | { error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(body);
  } catch (e) {
    return { error: `invalid JSON: ${(e as Error).message}` };
  }
  const { conf, problems } = checkCityConf(raw);
  if (problems.length) return { error: problems.join("; ") };
  return { text: formatCityConf(conf) };
}

function fail(ctx: Context, status: number, message: string): void {
  ctx.response.status = status;
  ctx.response.body = { error: message };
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
    ctx.response.body = { configs: await readConfigs(), buildingTypes: await readBuildingTypes() };
  });

  router.put(`${TOOLS_CITY_API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    if (ctx.request.url.searchParams.get("new") === "1" && (await exists(pathOf(name)))) {
      return fail(ctx, 409, `${name}.json already exists`);
    }
    const ready = prepareConfig(await ctx.request.body.text());
    if ("error" in ready) return fail(ctx, 400, ready.error);
    await Deno.mkdir(CONFIG_DIR, { recursive: true });
    await Deno.writeTextFile(pathOf(name), ready.text);
    ctx.response.body = { saved: name, text: ready.text };
  });

  router.delete(`${TOOLS_CITY_API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    if (name === TEMPLATE_NAME) return fail(ctx, 400, `${name}.json is the template: it cannot be deleted`);
    if (!(await exists(pathOf(name)))) return fail(ctx, 404, `${name}.json not found`);
    await Deno.remove(pathOf(name));
    ctx.response.body = { deleted: name };
  });
}
