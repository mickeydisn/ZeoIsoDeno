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
 *   POST   /asset-voxel-env/api/exports         -> the composer and asset manager configs, made again from the sheets
 *   GET    /asset-voxel-env/api/image?path=     -> a PNG of img/asset-opti (also when the app runs alone)
 *
 * The reading (state) is in libs/server/voxel/voxelFiles.ts, shared with the other apps.
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { exists, fail } from "../../libs/server/files.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import { addStoreRoutes, nameParam } from "../../libs/server/config/http.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { writeExports } from "./exportConfigs.ts";
import { ASSET_IMG_ABS } from "../../libs/server/asset/assetConfigFiles.ts";
// The state read and its route are shared (also used by the Voxel Building app and the 3D world).
import {
  addVoxelEnvStateRoute,
  readFolder,
  readOldAssets,
  VOXEL_ENV_API,
} from "../../libs/server/voxel/voxelFiles.ts";

// Re-exported, in case another file imports them from here.
export { VOXEL_ENV_API, readFolder, readOldAssets };

/** Adds the API routes. Register before mountWebApp's static route. */
export function addConfigRoutes(router: Router): void {
  addVoxelEnvStateRoute(router);

  router.get(`${VOXEL_ENV_API}/image`, async (ctx) => {
    const rel = cleanRel(ctx.request.url.searchParams.get("path"));
    const path = `${ASSET_IMG_ABS}/${rel}`;
    if (!rel.toLowerCase().endsWith(".png") || !(await exists(path))) return fail(ctx, 404, "image not found");
    ctx.response.type = "image/png";
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await Deno.readFile(path);
  });

  // What the last export wrote for a group, to tell whether the sheet changed since.
  router.get(`${VOXEL_ENV_API}/export-config/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    const read = await configStore.read("asset-manager", name).catch(() => null);
    if (!read) return fail(ctx, 404, "not exported");
    ctx.response.type = "application/json";
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = JSON.stringify(read.value);
  });

  // After a sheet is saved: what the game reads follows it.
  router.post(`${VOXEL_ENV_API}/exports`, async (ctx) => {
    try {
      ctx.response.body = { log: await writeExports(configStore) };
    } catch (e) {
      fail(ctx, 500, (e as Error).message);
    }
  });

  // Saves and deletes go through the config store: checked and formatted there, and every app hears the change.
  addStoreRoutes(router, { domain: "asset-voxel-model", path: `${VOXEL_ENV_API}/models`, saved: (name, r) => ({ saved: name, text: r.text }) });
  addStoreRoutes(router, { domain: "asset-voxel-env", path: `${VOXEL_ENV_API}/sheets`, saved: (name, r) => ({ saved: name, text: r.text }) });
}
