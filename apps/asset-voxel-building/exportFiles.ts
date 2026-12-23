/**
 * The write of one export, on the user's demand only: the sheet drawn by the page (the same engine code) into
 * img/asset-opti/voxel-single/, and its Asset Manager group. Nothing else reads it until the user takes it.
 */
import { writeAssetConfig } from "../../libs/server/assetWrites.ts";
import { ASSET_IMG_ABS } from "../../libs/server/asset/assetConfigFiles.ts";
import { isPng } from "../../libs/engine/raster/png.ts";
import { SINGLE_GEN_DIR, singleGroup } from "../../libs/engine/generator/voxelBuilding/singleSheet.ts";

export async function writeSingle(id: string, png: Uint8Array, config: Record<string, unknown>): Promise<void> {
  if (!/^[a-z0-9_]+$/.test(id)) throw new Error("bad building id");
  const group = singleGroup(id);
  if (!isPng(png) || config.group !== group || config.src !== `${SINGLE_GEN_DIR}/${group}.png`) {
    throw new Error(`not the export of "${id}"`);
  }
  await Deno.mkdir(`${ASSET_IMG_ABS}/${SINGLE_GEN_DIR}`, { recursive: true });
  await Deno.writeFile(`${ASSET_IMG_ABS}/${SINGLE_GEN_DIR}/${group}.png`, png);
  await writeAssetConfig("asset-manager", group, config);
}
