/**
 * Building config files: the JSON files of IsoConf/buildings/.
 *
 *   GET  /generator-building/api/configs        -> ["default", ...]  (names, no .json)
 *   GET  /generator-building/api/configs/:name  -> the file
 *   PUT  /generator-building/api/configs/:name  -> save the body (must be JSON)
 *   POST /generator-building/api/configs/:name  -> create a file from the body (must be
 *                                        JSON; 409 if it exists)
 *   DELETE /generator-building/api/configs/:name -> delete the file (not default.json)
 *
 * Names are restricted to [A-Za-z0-9_-] so they stay inside the folder.
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../lib/server/webApp.ts";
import { BUILDING_CONF_DIR } from "../../IsoConf/Constant.ts";

export const CONFIG_DIR = pathFrom(import.meta.url, `../../${BUILDING_CONF_DIR}`);
/** Loaded when the editor starts; cannot be deleted. */
export const TEMPLATE_NAME = "default";

const NAME = /^[A-Za-z0-9_-]{1,64}$/;
const pathOf = (name: string) => `${CONFIG_DIR}/${name}.json`;

async function exists(path: string): Promise<boolean> {
  try {
    await Deno.stat(path);
    return true;
  } catch {
    return false;
  }
}

export async function listConfigs(): Promise<string[]> {
  const names: string[] = [];
  for await (const e of Deno.readDir(CONFIG_DIR)) {
    if (e.isFile && e.name.endsWith(".json")) names.push(e.name.slice(0, -5));
  }
  return names.sort((a, b) => (a === TEMPLATE_NAME ? -1 : b === TEMPLATE_NAME ? 1 : a.localeCompare(b)));
}

function fail(ctx: Context, status: number, message: string): void {
  ctx.response.status = status;
  ctx.response.body = { error: message };
}

/** The :name param, or null after answering 400. */
function nameParam(ctx: Context & { params: { name?: string } }): string | null {
  const name = ctx.params.name ?? "";
  if (NAME.test(name)) return name;
  fail(ctx, 400, "name: letters, digits, _ and - only");
  return null;
}

/** Adds the API routes. Register before the /generator-building/(.*) static route. */
export function addConfigRoutes(router: Router): void {
  router.get("/generator-building/api/configs", async (ctx) => {
    ctx.response.body = await listConfigs();
  });

  router.get("/generator-building/api/configs/:name", async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    if (!(await exists(pathOf(name)))) return fail(ctx, 404, `${name}.json not found`);
    ctx.response.type = "application/json";
    ctx.response.body = await Deno.readTextFile(pathOf(name));
  });

  router.put("/generator-building/api/configs/:name", async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    const text = await jsonBody(ctx);
    if (text === null) return;
    await Deno.writeTextFile(pathOf(name), text);
    ctx.response.body = { saved: name };
  });

  router.post("/generator-building/api/configs/:name", async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    if (await exists(pathOf(name))) return fail(ctx, 409, `${name}.json already exists`);
    const text = await jsonBody(ctx);
    if (text === null) return;
    await Deno.writeTextFile(pathOf(name), text);
    ctx.response.status = 201;
    ctx.response.body = { created: name };
  });

  router.delete("/generator-building/api/configs/:name", async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    if (name === TEMPLATE_NAME) return fail(ctx, 400, `${name}.json is loaded at start: it cannot be deleted`);
    if (!(await exists(pathOf(name)))) return fail(ctx, 404, `${name}.json not found`);
    await Deno.remove(pathOf(name));
    ctx.response.body = { deleted: name };
  });
}

/** The request body if it is JSON (with a final newline), or null after answering 400. */
async function jsonBody(ctx: Context): Promise<string | null> {
  const text = await ctx.request.body.text();
  try {
    JSON.parse(text);
  } catch (e) {
    fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    return null;
  }
  return text.endsWith("\n") ? text : text + "\n";
}
