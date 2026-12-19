/**
 * Writes the configs that carry the Voxel Environment's sheets to the game,
 * made from the sheets (@iso-engine/asset/voxelEnv/exports.ts):
 *   iso-config/asset-composer/voxel-env.json   (one group per sheet, every row)
 *   iso-config/asset-manager/<Sheet>.json      (mgroup 4xEnvItems, the vox_* labels)
 * Run it after adding, removing or moving rows of a sheet. It writes through
 * the config store (checked and formatted there), only what changed, and
 * keeps the composer's view settings (zoom, active group, guides).
 *
 *   deno run -A apps/asset-voxel-env/tools/exports.ts
 *
 * A running server sees the change (its watcher) and exports again.
 */
import { ConfigStore } from "../../../libs/server/config/store.ts";
import { CONFIG_HANDLERS } from "../../../libs/server/config/domains.ts";
import { checkSheet } from "../../../libs/engine/asset/voxelEnv/conf.ts";
import { assetConfigFor, composerConfigFor, sheetGroup, VOXEL_ENV_GEN_DIR } from "../../../libs/engine/asset/voxelEnv/exports.ts";
import type { SheetConf } from "../../../libs/engine/asset/voxelEnv/types.ts";

const root = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");
const store = new ConfigStore(root, CONFIG_HANDLERS);
try {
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
  const r = await store.write("asset-composer", VOXEL_ENV_GEN_DIR, value, { create: !old });
  console.log(`asset-composer/${VOXEL_ENV_GEN_DIR}: ${r.changed ? "written" : "unchanged"}`);
  for (const s of sheets) {
    const name = sheetGroup(s);
    const exists = await store.read("asset-manager", name).then(() => true, () => false);
    const w = await store.write("asset-manager", name, assetConfigFor(s), { create: !exists });
    console.log(`asset-manager/${name}: ${w.changed ? "written" : "unchanged"}`);
  }
} finally {
  store.close();
}
