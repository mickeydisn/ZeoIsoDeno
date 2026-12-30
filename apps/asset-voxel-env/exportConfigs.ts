/**
 * Writes the configs that carry the sheets to the game, made from the sheets
 * (@iso-engine/asset/voxelEnv/exports.ts): used by the editor after a save
 * (configFiles.ts) and by agent-tools/pictures/voxel-env/exports.ts. Only what changed is written; the
 * composer's view settings (zoom, active group, guides) are kept.
 */
import type { ConfigStore } from "../../libs/server/config/store.ts";
import { checkSheet } from "../../libs/engine/asset/voxelEnv/conf.ts";
import { assetConfigFor, composerConfigFor, sheetGroup, VOXEL_ENV_GEN_DIR } from "../../libs/engine/asset/voxelEnv/exports.ts";
import type { SheetConf } from "../../libs/engine/asset/voxelEnv/types.ts";
import { writeAssetConfig } from "../../libs/server/assetWrites.ts";

/** Returns one line per config: written or unchanged. */
export async function writeExports(store: ConfigStore): Promise<string[]> {
  const log: string[] = [];
  const sheets: SheetConf[] = [];
  for (const e of (await store.readAll("asset-voxel-env")).entries) {
    const { conf, problems } = checkSheet(e.value);
    if (problems.length) throw new Error(`sheets/${e.name}: ${problems.join("; ")}`);
    sheets.push(conf);
  }
  const composer = composerConfigFor(sheets);
  const old = await store.read("asset-composer", VOXEL_ENV_GEN_DIR).catch(() => null);
  const view = old?.value as Record<string, unknown> | undefined;
  const value = view ? { ...composer, image_scale: view.image_scale ?? composer.image_scale, active_group: view.active_group ?? composer.active_group, show_tiles: view.show_tiles ?? true, show_form: view.show_form ?? true } : composer;
  const r = await writeAssetConfig("asset-composer", VOXEL_ENV_GEN_DIR, value, {}, store);
  log.push(`asset-composer/${VOXEL_ENV_GEN_DIR}: ${r.changed ? "written" : "unchanged"}`);
  for (const s of sheets) {
    const name = sheetGroup(s);
    const w = await writeAssetConfig("asset-manager", name, assetConfigFor(s), {}, store);
    log.push(`asset-manager/${name}: ${w.changed ? "written" : "unchanged"}`);
  }
  return log;
}
