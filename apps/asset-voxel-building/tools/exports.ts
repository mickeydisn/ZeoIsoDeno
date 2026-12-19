/**
 * Writes the configs that carry the Voxel Building's sheets to the game, made
 * from the looks (@iso-engine/asset/voxelBuilding/exports.ts):
 *   iso-config/asset-composer/voxel-building.json   (one group per look, every row)
 *   iso-config/asset-manager/vb_<look>.json         (mgroup voxel-building, the vb_* labels)
 * Run it after a change that adds or removes rows (a layer, a tile, variants,
 * storeys). It writes through the config store (checked and formatted there),
 * only what changed, and keeps the composer's view settings.
 *
 *   deno run -A apps/asset-voxel-building/tools/exports.ts
 */
import { ConfigStore } from "../../../libs/server/config/store.ts";
import { CONFIG_HANDLERS } from "../../../libs/server/config/domains.ts";
import { checkModel } from "../../../libs/engine/asset/voxelEnv/conf.ts";
import type { ModelConf } from "../../../libs/engine/asset/voxelEnv/types.ts";
import { checkKit, checkLook } from "../../../libs/engine/asset/voxelBuilding/conf.ts";
import { lookSheetRows } from "../../../libs/engine/asset/voxelBuilding/sheet.ts";
import { assetConfigFor, composerConfigFor, lookGroup, VOXEL_BUILDING_GEN_DIR } from "../../../libs/engine/asset/voxelBuilding/exports.ts";
import type { KitConf, LookRow } from "../../../libs/engine/asset/voxelBuilding/types.ts";
import type { BuildingConfig } from "../../../libs/engine/generator/building/types.ts";

/** Every look's rows (labels), from the configs of `store`. */
export async function allLookRows(store: ConfigStore): Promise<Record<string, LookRow[]>> {
  const kits: Record<string, KitConf> = {};
  for (const e of (await store.readAll("asset-voxel-kit")).entries) kits[e.name] = checkKit(e.value).conf;
  const models: Record<string, ModelConf> = {};
  for (const e of (await store.readAll("asset-voxel-model")).entries) models[e.name] = checkModel(e.value).conf;
  const out: Record<string, LookRow[]> = {};
  for (const e of (await store.readAll("asset-voxel-building")).entries) {
    const { conf, problems } = checkLook(e.value);
    if (problems.length) throw new Error(`looks/${e.name}: ${problems.join("; ")}`);
    const building = await store.read("generator-building", conf.building).catch(() => null);
    if (!building) throw new Error(`looks/${e.name}: building "${conf.building}" not found`);
    out[e.name] = lookSheetRows(e.name, conf, building.value as BuildingConfig, kits, models).rows
      .map(({ label, tile, variant, slice }) => ({ label, tile, variant, slice }));
  }
  return out;
}

if (import.meta.main) {
  const root = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  try {
    const looks = await allLookRows(store);
    const composer = composerConfigFor(looks);
    const old = await store.read("asset-composer", VOXEL_BUILDING_GEN_DIR).catch(() => null);
    const view = old?.value as Record<string, unknown> | undefined;
    const value = view
      ? { ...composer, image_scale: view.image_scale ?? composer.image_scale, active_group: view.active_group ?? composer.active_group, show_tiles: view.show_tiles ?? true, show_form: view.show_form ?? true }
      : composer;
    const r = await store.write("asset-composer", VOXEL_BUILDING_GEN_DIR, value, { create: !old });
    console.log(`asset-composer/${VOXEL_BUILDING_GEN_DIR}: ${r.changed ? "written" : "unchanged"}`);
    for (const [name, rows] of Object.entries(looks)) {
      const group = lookGroup(name);
      const exists = !!(await store.read("asset-manager", group).catch(() => null));
      const w = await store.write("asset-manager", group, assetConfigFor(name, rows), { create: !exists });
      console.log(`asset-manager/${group}: ${w.changed ? "written" : "unchanged"} (${rows.length} rows)`);
    }
  } finally {
    store.close();
  }
}
