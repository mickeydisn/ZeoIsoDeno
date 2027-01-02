/**
 * Reads what the game reads, and answers which assets it uses (@iso-engine/registry/gameUse.ts).
 *
 *   GET <api>/games -> GameUse        (the tools' game selector: libs/web/gameFilter.ts)
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { itemAsset } from "@iso-engine/asset/assetLabel.ts";
import { tilesOf } from "@iso-engine/generator/building/assets/model.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { type GameReads, type GameUse, gameUse } from "@iso-engine/registry/gameUse.ts";
import { fail } from "../files.ts";
import { readMapConfigs } from "../map/mapConfigs.ts";
import { readGameText } from "../rules/gameRules.ts";
import { readVoxelEnvState } from "../voxel/voxelFiles.ts";
import { readAssetConfFiles } from "./assetConfigFiles.ts";

/** The groups of `groups` a building draws from, each cut to the assets it names. */
export function sheetsDrawing(config: BuildingConfig, groups: TypeAssetGroupConfig[]): TypeAssetGroupConfig[] {
  const labels = new Set(tilesOf(config).flatMap(({ tile }) => (tile.variants ?? []).flatMap((v) => v.assets.map((a) => itemAsset(a.key)))));
  return groups.map((g) => ({ ...g, images: g.images.map((im, row) => ({ row, ...im })).filter((im) => labels.has(im.label)) })).filter((g) => g.images.length);
}

export async function readGameReads(): Promise<GameReads> {
  const [text, sheets, maps, plants] = await Promise.all([
    readGameText(),
    readAssetConfFiles(),
    readMapConfigs(),
    readVoxelEnvState(),
  ]);
  const { rules, problems } = checkRules(JSON.parse(text));
  if (!rules) throw new Error(`the rules cannot be read: ${problems[0]}`);
  return {
    rules,
    sheets: sheets.map((f) => f.config),
    maps: Object.fromEntries(Object.entries(maps).map(([name, files]) => [name, parseMapFiles(files).conf])),
    plants,
  };
}

export const readGameUse = async (): Promise<GameUse> => gameUse(await readGameReads());

/** Adds the route. Register before mountWebApp's static route. */
export function addGameUseRoute(router: Router, api: string): void {
  router.get(`${api}/games`, async (ctx) => {
    try {
      ctx.response.headers.set("Cache-Control", "no-cache");
      ctx.response.body = await readGameUse();
    } catch (e) {
      fail(ctx, 500, (e as Error).message);
    }
  });
}
