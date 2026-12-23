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
import { fail } from "../../libs/server/files.ts";
import { addIsoExportRoutes } from "../../libs/server/asset/isoExportRoutes.ts";
import { addStoreRoutes } from "../../libs/server/config/http.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { writeExports } from "./exportConfigs.ts";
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
  addIsoExportRoutes(router, VOXEL_ENV_API);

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
