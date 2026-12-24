/**
 * The maps saved from this page ("My worlds"): iso-config/3d-worlds/<name>.json, the map config files as they
 * were edited. Nothing of a game is in them.
 *
 *   GET /game-world3d/api/worlds        -> { worlds: names, configs: { name: MapFiles } } (iso-config/generator-map)
 *   GET /game-world3d/api/worlds/:name  -> SavedMap
 *   PUT /game-world3d/api/worlds/:name  body { mapConfig, description, files? }: makes the file (409 if it exists)
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { ASSET_CONF_NAME } from "@iso-engine/config/paths.ts";
import { formatMapFiles, parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import type { MapFiles } from "@iso-engine/generator/map/types.ts";
import { fail } from "../../libs/server/files.ts";
import { readMapConfigs } from "../../libs/server/map/mapConfigs.ts";
import { pathFrom } from "../../libs/server/webApp.ts";

export const SAVED_MAPS_DIR = pathFrom(import.meta.url, "../../iso-config/3d-worlds");
const API = "/game-world3d/api/worlds";

export interface SavedMap {
  mapConfig: string;
  description: string;
  /** ISO date. */
  createdAt: string;
  mapFiles: Partial<MapFiles>;
}

async function names(dir: string): Promise<string[]> {
  const found: string[] = [];
  try {
    for await (const e of Deno.readDir(dir)) if (e.isFile && e.name.endsWith(".json")) found.push(e.name.slice(0, -5));
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  return found.sort();
}

export function addSavedMapRoutes(router: Router, dir = SAVED_MAPS_DIR): void {
  router.get(API, async (ctx) => {
    ctx.response.body = { worlds: await names(dir), configs: await readMapConfigs() };
  });

  router.get(`${API}/:name`, async (ctx) => {
    const { name } = ctx.params;
    if (!ASSET_CONF_NAME.test(name) || !(await names(dir)).includes(name)) return fail(ctx, 404, `the world ${name} does not exist`);
    ctx.response.body = JSON.parse(await Deno.readTextFile(`${dir}/${name}.json`)) as SavedMap;
  });

  router.put(`${API}/:name`, async (ctx) => {
    const { name } = ctx.params;
    if (!ASSET_CONF_NAME.test(name)) return fail(ctx, 400, "name: letters, digits, _ and - only (64 at most)");
    const body = await ctx.request.body.json().catch(() => null) as { mapConfig?: unknown; description?: unknown; files?: Partial<MapFiles> } | null;
    const configs = await readMapConfigs();
    const mapConfig = typeof body?.mapConfig === "string" ? body.mapConfig : "";
    if (!configs[mapConfig]) return fail(ctx, 400, `no map config iso-config/generator-map/${mapConfig}/`);
    const files = body!.files && typeof body!.files === "object" ? body!.files : configs[mapConfig];
    const saved: SavedMap = {
      mapConfig,
      description: typeof body!.description === "string" ? body!.description.trim().slice(0, 500) : "",
      createdAt: new Date().toISOString(),
      mapFiles: formatMapFiles(parseMapFiles(files).conf),
    };
    await Deno.mkdir(dir, { recursive: true });
    try {
      await Deno.writeTextFile(`${dir}/${name}.json`, `${JSON.stringify(saved, null, 1)}\n`, { createNew: true });
    } catch (e) {
      if (!(e instanceof Deno.errors.AlreadyExists)) throw e;
      return fail(ctx, 409, `the world ${name} already exists`);
    }
    ctx.response.body = saved;
  });
}
