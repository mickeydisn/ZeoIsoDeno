/**
 * Reads what the three games read, and answers which one uses each asset (@iso-engine/registry/gameUse.ts).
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
import { readAssetConfFiles, REPO_ROOT } from "./assetConfigFiles.ts";

const conf = async <T>(path: string): Promise<T> => JSON.parse(await Deno.readTextFile(`${REPO_ROOT}/iso-config/${path}`));

/** The figures of the 3D game; none when its files are not there (a copy of the site without the 3D). */
async function figures3d(): Promise<Pick<GameReads, "people3d" | "animals3d">> {
  try {
    const parts = await conf<{ people: Record<string, { trade: string; sex: string }> }>("3d-people/parts.json");
    // "facet" is a style for trials, not somebody of the game
    return { people3d: Object.values(parts.people).filter((p) => p.trade !== "facet"), animals3d: await conf<string[]>("3d-animals/animals.json") };
  } catch (e) {
    if (e instanceof Deno.errors.NotFound) return { people3d: [], animals3d: [] };
    throw e;
  }
}

export const readIsoSheets = () => conf<TypeAssetGroupConfig[]>("v1/assets.json");

/** A building of Iso game and the sheets its tiles are cut from; null: unknown. */
export async function readIsoBuilding(id: string): Promise<{ config: BuildingConfig; sheets: TypeAssetGroupConfig[] } | null> {
  const config = (await conf<BuildingConfig[]>("v1/buildings.json")).find((b) => b.id === id && b.game);
  if (!config) return null;
  return { config, sheets: sheetsDrawing(config, await readIsoSheets()) };
}

/** The groups of `groups` a building draws from, each cut to the assets it names. */
export function sheetsDrawing(config: BuildingConfig, groups: TypeAssetGroupConfig[]): TypeAssetGroupConfig[] {
  const labels = new Set(tilesOf(config).flatMap(({ tile }) => (tile.variants ?? []).flatMap((v) => v.assets.map((a) => itemAsset(a.key)))));
  return groups.map((g) => ({ ...g, images: g.images.map((im, row) => ({ row, ...im })).filter((im) => labels.has(im.label)) })).filter((g) => g.images.length);
}

export async function readGameReads(): Promise<GameReads> {
  const [text, sheets, isoSheets, isoBuildings, maps, plants, figures] = await Promise.all([
    readGameText(),
    readAssetConfFiles(),
    readIsoSheets(),
    conf<GameReads["isoBuildings"]>("v1/buildings.json"),
    readMapConfigs(),
    readVoxelEnvState(),
    figures3d(),
  ]);
  const { rules, problems } = checkRules(JSON.parse(text));
  if (!rules) throw new Error(`the rules cannot be read: ${problems[0]}`);
  return {
    rules,
    sheets: sheets.map((f) => f.config),
    isoSheets,
    isoBuildings,
    maps: Object.fromEntries(Object.entries(maps).map(([name, files]) => [name, parseMapFiles(files).conf])),
    plants,
    ...figures,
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
