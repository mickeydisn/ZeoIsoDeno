/**
 * Voxel Environment config files: iso-config/asset-voxel-env/models/*.json and
 * sheets/*.json (format: @iso-engine/asset/voxelEnv/conf.ts).
 *
 *   GET    /asset-voxel-env/api/state           -> { models: { name: text }, sheets: { name: text },
 *                                                 old: { label: { src, row } } }  (the old assets of the
 *                                                 same labels, from iso-config/asset-manager, for comparison)
 *   PUT    /asset-voxel-env/api/models/:name    -> through the config store (domain asset-voxel-model)
 *   DELETE /asset-voxel-env/api/models/:name
 *   PUT    /asset-voxel-env/api/sheets/:name    -> through the config store (domain asset-voxel-env)
 *   DELETE /asset-voxel-env/api/sheets/:name
 *   GET    /asset-voxel-env/api/image?path=     -> a PNG of img/asset-opti (also when the app runs alone)
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { exists, fail } from "../../libs/server/files.ts";
import { ASSET_CONF_NAME, VOXEL_ENV_MODELS_DIR, VOXEL_ENV_SHEETS_DIR } from "@iso-engine/config/paths.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import { addStoreRoutes } from "../../libs/server/config/http.ts";
import { ASSET_IMG_ABS, readAssetConfFiles } from "../../libs/server/assetConfigFiles.ts";

export const VOXEL_ENV_API = "/asset-voxel-env/api";
const MODELS_ABS = pathFrom(import.meta.url, `../../${VOXEL_ENV_MODELS_DIR}`);
const SHEETS_ABS = pathFrom(import.meta.url, `../../${VOXEL_ENV_SHEETS_DIR}`);

/** Every JSON config of a folder as text, by name, sorted. */
export async function readFolder(dir: string): Promise<Record<string, string>> {
  await Deno.mkdir(dir, { recursive: true });
  const names: string[] = [];
  for await (const e of Deno.readDir(dir)) {
    if (e.isFile && e.name.endsWith(".json") && ASSET_CONF_NAME.test(e.name.slice(0, -5))) names.push(e.name.slice(0, -5));
  }
  const out: Record<string, string> = {};
  for (const n of names.sort()) out[n] = await Deno.readTextFile(`${dir}/${n}.json`);
  return out;
}

/** The old assets, by label: their sheet (relative to img/asset-opti) and row. */
export async function readOldAssets(): Promise<Record<string, { src: string; row: number }>> {
  const out: Record<string, { src: string; row: number }> = {};
  for (const f of await readAssetConfFiles()) {
    const c = f.config as { src?: string; images?: { label: string; row?: number; file?: string }[] };
    if (!c.src || !Array.isArray(c.images)) continue;
    c.images.forEach((im, i) => {
      if (!im.file && !(im.label in out)) out[im.label] = { src: c.src!, row: im.row ?? i };
    });
  }
  return out;
}

/** Adds the API routes. Register before mountWebApp's static route. */
export function addConfigRoutes(router: Router): void {
  router.get(`${VOXEL_ENV_API}/state`, async (ctx) => {
    ctx.response.body = { models: await readFolder(MODELS_ABS), sheets: await readFolder(SHEETS_ABS), old: await readOldAssets() };
  });

  router.get(`${VOXEL_ENV_API}/image`, async (ctx) => {
    const rel = cleanRel(ctx.request.url.searchParams.get("path"));
    const path = `${ASSET_IMG_ABS}/${rel}`;
    if (!rel.toLowerCase().endsWith(".png") || !(await exists(path))) return fail(ctx, 404, "image not found");
    ctx.response.type = "image/png";
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await Deno.readFile(path);
  });

  // Saves and deletes go through the config store: checked and formatted there, and every app hears the change.
  addStoreRoutes(router, { domain: "asset-voxel-model", path: `${VOXEL_ENV_API}/models`, saved: (name, r) => ({ saved: name, text: r.text }) });
  addStoreRoutes(router, { domain: "asset-voxel-env", path: `${VOXEL_ENV_API}/sheets`, saved: (name, r) => ({ saved: name, text: r.text }) });
}
