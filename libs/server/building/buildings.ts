/**
 * The buildings on the server, put together from their config domains (graph, 2D kits, 3D kits, buildings), and the
 * routes that give them to the game and the editors:
 *
 *   GET /building-config/api/buildings  -> the assembled configs (BuildingConfig[]): what the 2D game places
 *   GET /building-config/api/state      -> every file by name, for the editors and the 3D world:
 *                                          { graphs, kits, kits3d, buildings, envModels, old }
 *   POST /building-config/api/kit2d     -> { kit, colors }: draws a 3D kit in 2D (kit2d.ts); { made: name of the 2D kit }
 *   GET /building-config/api/assets, /image  -> the pictures of the 2D kits (assetRoutes.ts)
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import type { ConfigDomainId } from "@iso-engine/config/pipeline.ts";
import { type BuildingFiles, type BuildingLibrary, readLibrary } from "@iso-engine/generator/building/assemble/library.ts";
import { configStore } from "../config/index.ts";
import type { ConfigStore } from "../config/store.ts";
import { addAssetRoutes } from "../assetRoutes.ts";
import { answerStoreError, writerOf } from "../config/http.ts";
import { fail } from "../files.ts";
import { readOldAssets } from "../voxel/voxelFiles.ts";
import { makeKit2d } from "./kit2d.ts";

export const BUILDING_CONFIG_API = "/building-config/api";

async function values(store: ConfigStore, domain: ConfigDomainId): Promise<Record<string, unknown>> {
  return Object.fromEntries((await store.readAll(domain)).entries.map((e) => [e.name, e.value]));
}

/** The files of the four domains, by name. */
export async function readBuildingFiles(store: ConfigStore = configStore): Promise<BuildingFiles> {
  const [graphs, kits, kits3d, buildings] = await Promise.all([
    values(store, "generator-building-graph"),
    values(store, "asset-building-kit"),
    values(store, "asset-voxel-building-kit"),
    values(store, "building-config"),
  ]);
  return { graphs, kits, kits3d, buildings };
}

export const readBuildings = async (store: ConfigStore = configStore): Promise<BuildingLibrary> => readLibrary(await readBuildingFiles(store));

/** The routes above. Register before a static route that could match the path. */
export function addBuildingRoutes(router: Router, store: ConfigStore = configStore): void {
  router.get(`${BUILDING_CONFIG_API}/buildings`, async (ctx) => {
    ctx.response.body = Object.values((await readBuildings(store)).configs);
  });
  router.get(`${BUILDING_CONFIG_API}/state`, async (ctx) => {
    const [files, envModels, old] = await Promise.all([readBuildingFiles(store), values(store, "asset-voxel-model"), readOldAssets()]);
    ctx.response.body = { ...files, envModels, old };
  });
  router.post(`${BUILDING_CONFIG_API}/kit2d`, async (ctx) => {
    const { kit, colors } = await ctx.request.body.json().catch(() => ({}));
    if (typeof kit !== "string") return fail(ctx, 400, "kit: the name of a 3D kit");
    try {
      ctx.response.body = { made: await makeKit2d(store, kit, typeof colors === "string" ? colors : undefined, writerOf(ctx)) };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });
  addAssetRoutes(router, BUILDING_CONFIG_API, store);
}
