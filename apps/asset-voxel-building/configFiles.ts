/**
 * Voxel Building API.
 *
 *   GET /asset-voxel-building/api/state  -> { rules: { file: rules json }, sources: { family or piece: path }, edits: { id: edit },
 *                                            groups: the Single_ and life_ sheets, waves: the buildings of Building Config }
 *   GET /asset-voxel-building/api/wave/:id -> { config, sheets }: one of Building Config and the sheets it is made of
 *   PUT    /asset-voxel-building/api/edits/:id  -> through the config store (domain asset-voxel-building)
 *   DELETE /asset-voxel-building/api/edits/:id  -> back to the recipe
 *   POST   /asset-voxel-building/api/export/:id -> { png (base64), config }: the 2D sheet of one building
 *   GET /asset-voxel-building/api/games -> which game uses what (libs/server/asset/gameUse.ts)
 *   GET /asset-voxel-building/api/iso-building/:id -> { config, sheets }: a building of Iso game (iso-config/v1) and the sheets it is made of
 *   plus image and export-config (libs/server/asset/isoExportRoutes.ts)
 *
 * The buildings themselves are code (the kits): the page reads them directly.
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { addStoreRoutes } from "../../libs/server/config/http.ts";
import { readBuildingEdits } from "../../libs/server/voxel/buildingEdits.ts";
import { addGameUseRoute, readIsoBuilding, sheetsDrawing } from "../../libs/server/asset/gameUse.ts";
import { fail } from "../../libs/server/files.ts";
import { readBuildings } from "../../libs/server/building/buildings.ts";
import { readAssetConfFiles } from "../../libs/server/asset/assetConfigFiles.ts";
import { addIsoExportRoutes } from "../../libs/server/asset/isoExportRoutes.ts";
import { writeSingle } from "./exportFiles.ts";
import { checkRules } from "../../libs/engine/game/rules.ts";
import { ruleModels } from "../../libs/engine/generator/voxelBuilding/placeable/ruleModels.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";
import { recipeSources } from "./sources.ts";

export const VOXEL_BUILDING_API = "/asset-voxel-building/api";

/** The buildings already exported, by id: their sheet in the Asset Manager. */
async function readExported(): Promise<Record<string, string>> {
  const { entries } = await configStore.readAll("asset-manager");
  const mine = entries.filter((e) => e.name.startsWith("Single_"));
  return Object.fromEntries(mine.map((e) => [e.name.slice(7), (e.value as { src: string }).src]));
}

export async function readState() {
  const { entries } = await configStore.readAll("game-rules");
  // what the 2D sheet of each model holds depends on the rules (its age, its levels): as the bake tool says it
  const { rules } = checkRules(JSON.parse(await readGameText()));
  const sheets = rules ? ruleModels(rules.builds, rules.items) : [];
  // the wave collapse buildings, and the villages of Iso game 2 where each stands
  const waves = Object.entries((await readBuildings()).configs).map(([id, c]) => ({
    id,
    name: c.name,
    game: !!c.game,
    villages: (rules?.neighbours ?? []).filter((n) => n.buildings?.some((b) => b.config === id)).map((n) => n.name),
  }));
  // the sheets Iso game 2 draws its buildings and things from
  const groups = (await readAssetConfFiles()).map((f) => f.config).filter((g) => /^(Single|life)_/.test(g.group));
  return { rules: Object.fromEntries(entries.map((e) => [e.name, e.value])), sources: await recipeSources(), exported: await readExported(), edits: await readBuildingEdits(), sheets, groups, waves };
}

/** Adds the API routes. Register before mountWebApp's static route. */
export function addConfigRoutes(router: Router): void {
  router.get(`${VOXEL_BUILDING_API}/state`, async (ctx) => {
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await readState();
  });
  addIsoExportRoutes(router, VOXEL_BUILDING_API);
  addGameUseRoute(router, VOXEL_BUILDING_API);
  router.get(`${VOXEL_BUILDING_API}/iso-building/:id`, async (ctx) => {
    const found = await readIsoBuilding((ctx as typeof ctx & { params: { id: string } }).params.id);
    if (!found) return fail(ctx, 404, "Iso game has no such building");
    ctx.response.body = found;
  });
  router.get(`${VOXEL_BUILDING_API}/wave/:id`, async (ctx) => {
    const config = (await readBuildings()).configs[(ctx as typeof ctx & { params: { id: string } }).params.id];
    if (!config) return fail(ctx, 404, "Building Config has no such building");
    ctx.response.body = { config, sheets: sheetsDrawing(config, (await readAssetConfFiles()).map((f) => f.config)) };
  });
  router.post(`${VOXEL_BUILDING_API}/export/:id`, async (ctx) => {
    try {
      const { png, config } = await ctx.request.body.json();
      const id = (ctx as typeof ctx & { params: { id: string } }).params.id;
      await writeSingle(id, Uint8Array.from(atob(png), (c) => c.charCodeAt(0)), config);
      ctx.response.body = { exported: id };
    } catch (e) {
      fail(ctx, 400, (e as Error).message);
    }
  });
  addStoreRoutes(router, { domain: "asset-voxel-building", path: `${VOXEL_BUILDING_API}/edits` });
}
