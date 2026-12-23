/**
 * Voxel Building API.
 *
 *   GET /asset-voxel-building/api/state  -> { rules: { file: rules json }, sources: { family or piece: path }, edits: { id: edit } }
 *   PUT    /asset-voxel-building/api/edits/:id  -> through the config store (domain asset-voxel-building)
 *   DELETE /asset-voxel-building/api/edits/:id  -> back to the recipe
 *
 * The buildings themselves are code (the kits): the page reads them directly.
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { addStoreRoutes } from "../../libs/server/config/http.ts";
import { readBuildingEdits } from "../../libs/server/voxel/buildingEdits.ts";
import { recipeSources } from "./sources.ts";

export const VOXEL_BUILDING_API = "/asset-voxel-building/api";

export async function readState() {
  const { entries } = await configStore.readAll("game-rules");
  return { rules: Object.fromEntries(entries.map((e) => [e.name, e.value])), sources: await recipeSources(), edits: await readBuildingEdits() };
}

/** Adds the API routes. Register before mountWebApp's static route. */
export function addConfigRoutes(router: Router): void {
  router.get(`${VOXEL_BUILDING_API}/state`, async (ctx) => {
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await readState();
  });
  addStoreRoutes(router, { domain: "asset-voxel-building", path: `${VOXEL_BUILDING_API}/edits` });
}
