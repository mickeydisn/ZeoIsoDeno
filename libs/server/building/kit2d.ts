/**
 * The 2D version of a 3D kit (@iso-engine/generator/building/assemble/kit2d.ts): one 2D kit per set of colours, with the
 * Row Composer and Asset Manager configs of its sheet. The pipeline draws the sheets, now and each time the kit changes.
 */
import { checkKit } from "@iso-engine/generator/voxelBuilding/conf.ts";
import { colorSets, kit2dName, VOXEL_KIT_GEN_DIR } from "@iso-engine/generator/voxelBuilding/model/relations.ts";
import { kit2dOf, kitAssets, kitComposer, renderKitRows } from "@iso-engine/generator/building/assemble/kit2d.ts";
import type { BuildingKit } from "@iso-engine/generator/building/assemble/types.ts";
import type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";
import { ConfigError, type ConfigStore } from "../config/store.ts";

const MGROUP = "voxel-kit";

/** Makes the 2D kits of the 3D kits `names`, and removes those of colours or 3D kits that are gone. Returns their names. */
export async function syncKits2d(store: ConfigStore, names: string[], by?: string): Promise<string[]> {
  const models = Object.fromEntries((await store.readAll<ModelConf>("asset-voxel-model")).entries.map((e) => [e.name, e.value]));
  const flat = new Map((await store.readAll<BuildingKit>("asset-building-kit")).entries.map((e) => [e.name, e.value]));
  const made: string[] = [];
  for (const name of names) {
    const entry = await store.read("asset-voxel-building-kit", name), kit = entry && checkKit(entry.value).conf;
    const sets = kit ? colorSets(kit) : [], keep = new Set(sets.map((c) => kit2dName(name, c)));
    for (const [n, k] of flat) {
      if (k.from?.kit !== name || keep.has(n)) continue;
      await store.remove("asset-building-kit", n, { by });
      if (await store.read("asset-manager", n)) await store.remove("asset-manager", n, { by });
    }
    if (!kit) continue;
    for (const colors of sets) {
      const out = kit2dName(name, colors), old = flat.get(out);
      if (old && !old.from) throw new ConfigError(409, `a 2D kit named "${out}" exists and was not made from a 3D kit`);
      const { rows, problems } = renderKitRows(name, kit, colors, models);
      if (!rows.length) throw new ConfigError(422, problems[0] ?? `3D kit "${name}" draws nothing`);
      await store.write("asset-manager", out, kitAssets(out, rows), { by });
      await store.write("asset-building-kit", out, kit2dOf(name, kit, colors, rows), { by });
      made.push(out);
    }
  }
  // the composer exports every sheet of the folder
  const sheets = (await store.readAll<{ mgroup?: string; images?: unknown[] }>("asset-manager")).entries
    .filter((e) => e.value.mgroup === MGROUP).map((e) => [e.name, e.value.images?.length ?? 0] as const).sort(([a], [b]) => (a < b ? -1 : 1));
  await store.write("asset-composer", VOXEL_KIT_GEN_DIR, kitComposer(Object.fromEntries(sheets)), { by });
  return made;
}
