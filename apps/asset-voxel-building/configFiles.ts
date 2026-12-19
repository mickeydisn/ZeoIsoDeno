/**
 * Voxel Building config files: iso-config/asset-voxel-building/kits/*.json and
 * looks/*.json (format: @iso-engine/asset/voxelBuilding/conf.ts).
 *
 *   GET    /asset-voxel-building/api/state          -> { kits, looks, buildings, envModels: { name: text },
 *                                                        old: { label: { src, row } } }
 *          buildings: iso-config/generator-building (not the _preset-*), READ ONLY here;
 *          envModels: iso-config/asset-voxel-env/models (yards cite env:<model>);
 *          old: the 2D assets of the same labels, to draw a tile's 2D stack next to the 3D one.
 *   PUT    /asset-voxel-building/api/kits/:name     -> through the config store (domain asset-voxel-kit)
 *   DELETE /asset-voxel-building/api/kits/:name
 *   PUT    /asset-voxel-building/api/looks/:name    -> through the config store (domain asset-voxel-building)
 *   DELETE /asset-voxel-building/api/looks/:name
 *   GET    /asset-voxel-building/api/image?path=    -> a PNG of img/asset-opti (also when the app runs alone)
 *
 * No route writes generator-building: the 2D configs are only read.
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { exists, fail } from "../../libs/server/files.ts";
import {
  BUILDING_CONF_DIR,
  VOXEL_BUILDING_KITS_DIR,
  VOXEL_BUILDING_LOOKS_DIR,
  VOXEL_ENV_MODELS_DIR,
} from "@iso-engine/config/paths.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import { addStoreRoutes } from "../../libs/server/config/http.ts";
import { ASSET_IMG_ABS } from "../../libs/server/assetConfigFiles.ts";
import { readFolder, readOldAssets } from "../../libs/server/voxel/voxelFiles.ts";

export const VOXEL_BUILDING_API = "/asset-voxel-building/api";
const KITS_ABS = pathFrom(import.meta.url, `../../${VOXEL_BUILDING_KITS_DIR}`);
const LOOKS_ABS = pathFrom(import.meta.url, `../../${VOXEL_BUILDING_LOOKS_DIR}`);
const BUILDINGS_ABS = pathFrom(import.meta.url, `../../${BUILDING_CONF_DIR}`);
const MODELS_ABS = pathFrom(import.meta.url, `../../${VOXEL_ENV_MODELS_DIR}`);

/** The 2D building configs as text, without the _preset-* files (they are not buildings of the game). */
async function readBuildings(): Promise<Record<string, string>> {
  const all = await readFolder(BUILDINGS_ABS);
  return Object.fromEntries(Object.entries(all).filter(([name]) => !name.startsWith("_preset")));
}

/** Adds the API routes. Register before mountWebApp's static route. */
export function addConfigRoutes(router: Router): void {
  router.get(`${VOXEL_BUILDING_API}/state`, async (ctx) => {
    ctx.response.body = {
      kits: await readFolder(KITS_ABS),
      looks: await readFolder(LOOKS_ABS),
      buildings: await readBuildings(),
      envModels: await readFolder(MODELS_ABS),
      old: await readOldAssets(),
    };
  });

  router.get(`${VOXEL_BUILDING_API}/image`, async (ctx) => {
    const rel = cleanRel(ctx.request.url.searchParams.get("path"));
    const path = `${ASSET_IMG_ABS}/${rel}`;
    if (!rel.toLowerCase().endsWith(".png") || !(await exists(path))) return fail(ctx, 404, "image not found");
    ctx.response.type = "image/png";
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await Deno.readFile(path);
  });

  // Saves and deletes go through the config store: checked and formatted there, and every app hears the change.
  addStoreRoutes(router, { domain: "asset-voxel-kit", path: `${VOXEL_BUILDING_API}/kits`, saved: (name, r) => ({ saved: name, text: r.text }) });
  addStoreRoutes(router, { domain: "asset-voxel-building", path: `${VOXEL_BUILDING_API}/looks`, saved: (name, r) => ({ saved: name, text: r.text }) });
}
