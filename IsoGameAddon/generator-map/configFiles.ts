/**
 * Map generator config folders: IsoConf/generator-map/<name>/, one JSON file
 * per step (world, noise, relief, biomes, items; format: lib/engine/generator/map/conf.ts).
 *
 *   GET    /generator-map/api/state          -> { configs: { name: { world: text, noise: text, ... } } }
 *   PUT    /generator-map/api/configs/:name  -> body { files: { world: text, ... } }: check every file,
 *                                              write the changed ones in the stable format
 *                                              (?new=1: 409 if the folder exists)
 *   DELETE /generator-map/api/configs/:name  -> delete the folder's files (not default/)
 *
 * Names are restricted to [A-Za-z0-9_-] so they stay inside the folder.
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../lib/server/webApp.ts";
import { exists, fail } from "../lib/server/files.ts";
import { ASSET_CONF_NAME, MAP_CONF_DIR } from "../../IsoConf/Constant.ts";
import { defaultMapConf, formatMapFiles } from "../lib/engine/generator/map/conf.ts";
import { MAP_TEMPLATE, prepareMapFiles } from "../lib/engine/generator/map/model.ts";
import { MAP_FILES, type MapFiles } from "../lib/engine/generator/map/types.ts";
import { cleanRel } from "../lib/engine/core/path.ts";
import { ASSET_IMG_ABS, readAssetConfFiles } from "../../IsoGame/mapIso/asset/assetConfigFiles.ts";

export const MAP_API = "/generator-map/api";
export const CONFIG_DIR = pathFrom(import.meta.url, `../../${MAP_CONF_DIR}`);

const dirOf = (name: string) => `${CONFIG_DIR}/${name}`;
const fileOf = (name: string, key: string) => `${dirOf(name)}/${key}.json`;

/** Writes the game's values in default/ for each file that is missing there. */
async function ensureTemplate(): Promise<void> {
  await Deno.mkdir(dirOf(MAP_TEMPLATE), { recursive: true });
  const files = formatMapFiles(defaultMapConf());
  for (const k of MAP_FILES) {
    if (!(await exists(fileOf(MAP_TEMPLATE, k)))) await Deno.writeTextFile(fileOf(MAP_TEMPLATE, k), files[k]);
  }
}

/** The files of every config folder, by name (default first). A missing file is left out. */
export async function readMapConfigs(): Promise<Record<string, Partial<MapFiles>>> {
  await ensureTemplate();
  const names: string[] = [];
  for await (const e of Deno.readDir(CONFIG_DIR)) {
    if (e.isDirectory && ASSET_CONF_NAME.test(e.name)) names.push(e.name);
  }
  names.sort((a, b) => (a === MAP_TEMPLATE ? -1 : b === MAP_TEMPLATE ? 1 : a.localeCompare(b)));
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

function nameParam(ctx: Context & { params: { name?: string } }): string | null {
  const name = ctx.params.name ?? "";
  if (ASSET_CONF_NAME.test(name)) return name;
  fail(ctx, 400, "name: letters, digits, _ and - only (64 at most)");
  return null;
}

/** Adds the API routes. Register before mountWebApp's static route. */
export function addConfigRoutes(router: Router): void {
  router.get(`${MAP_API}/state`, async (ctx) => {
    // assets: the Asset Manager configs, so the Items tab shows and picks existing assets.
    ctx.response.body = { configs: await readMapConfigs(), assets: (await readAssetConfFiles()).map((f) => f.config) };
  });

  /** A sheet of img/asset-opti (the items' pictures), also when the app runs alone. */
  router.get(`${MAP_API}/image`, async (ctx) => {
    const rel = cleanRel(ctx.request.url.searchParams.get("path"));
    const path = `${ASSET_IMG_ABS}/${rel}`;
    if (!rel.toLowerCase().endsWith(".png") || !(await exists(path))) return fail(ctx, 404, "image not found");
    ctx.response.type = "image/png";
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await Deno.readFile(path);
  });

  router.put(`${MAP_API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    if (ctx.request.url.searchParams.get("new") === "1" && (await exists(dirOf(name)))) {
      return fail(ctx, 409, `${name}/ already exists`);
    }
    const ready = prepareMapFiles(await ctx.request.body.text());
    if ("error" in ready) return fail(ctx, 400, ready.error);
    await Deno.mkdir(dirOf(name), { recursive: true });
    const written: string[] = [];
    for (const k of MAP_FILES) {
      const path = fileOf(name, k);
      const old = await Deno.readTextFile(path).catch(() => null);
      if (old === ready.files[k]) continue;
      await Deno.writeTextFile(path, ready.files[k]);
      written.push(k);
    }
    ctx.response.body = { saved: name, written, files: ready.files };
  });

  router.delete(`${MAP_API}/configs/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    if (name === MAP_TEMPLATE) return fail(ctx, 400, `${name}/ holds the game's values: it cannot be deleted`);
    if (!(await exists(dirOf(name)))) return fail(ctx, 404, `${name}/ not found`);
    for (const k of MAP_FILES) await Deno.remove(fileOf(name, k)).catch(() => {});
    // The folder goes only when empty: a file the app does not know is kept.
    await Deno.remove(dirOf(name)).catch(() => {});
    ctx.response.body = { deleted: name };
  });
}
