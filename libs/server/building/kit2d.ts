/**
 * Makes the 2D kit of a 3D kit (@iso-engine/generator/building/assemble/kit2d.ts): names the colours in the 3D kit, writes the
 * Row Composer and Asset Manager configs of the sheet, then the 2D kit. The pipeline draws the sheet, now and each time
 * the 3D kit changes.
 */
import { checkKit } from "@iso-engine/asset/voxelBuilding/conf.ts";
import { kit2dName, kit2dOf, kitAssets, kitComposer, OWN_COLORS, renderKitSheet } from "@iso-engine/generator/building/assemble/kit2d.ts";
import { VOXEL_KIT_GEN_DIR } from "@iso-engine/asset/voxelBuilding/relations.ts";
import type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";
import { ConfigError, type ConfigStore } from "../config/store.ts";

/** Returns the name of the 2D kit. */
export async function makeKit2d(store: ConfigStore, name: string, colors = OWN_COLORS, by?: string): Promise<string> {
  const entry = await store.read("asset-voxel-building-kit", name);
  if (!entry) throw new ConfigError(404, `3D kit "${name}" not found`);
  const { conf: kit } = checkKit(entry.value);
  if (colors !== OWN_COLORS && !kit.colors?.[colors]) throw new ConfigError(400, `3D kit "${name}" has no colours "${colors}"`);
  const out = kit2dName(name, colors), current = await store.read("asset-building-kit", out);
  if (current && !(current.value as { from?: unknown }).from) throw new ConfigError(409, `a 2D kit named "${out}" exists and was not made from a 3D kit`);

  const models = Object.fromEntries((await store.readAll<ModelConf>("asset-voxel-model")).entries.map((e) => [e.name, e.value]));
  const { rows, problems } = renderKitSheet(name, kit, colors, models);
  if (!rows.length) throw new ConfigError(422, problems[0] ?? `3D kit "${name}" draws nothing`);
  if (!kit.in2d?.includes(colors)) await store.write("asset-voxel-building-kit", name, { ...kit, in2d: [...kit.in2d ?? [], colors] }, { by });
  await store.write("asset-manager", out, kitAssets(out, rows), { by });
  // the composer exports every sheet of the folder: one group per 2D kit made from a 3D one
  const sheets: Record<string, number> = { [out]: rows.length };
  for (const e of (await store.readAll<{ mgroup?: string; images?: unknown[] }>("asset-manager")).entries) {
    if (e.value.mgroup === "voxel-kit") sheets[e.name] = e.value.images?.length ?? 0;
  }
  const sorted = Object.fromEntries(Object.entries(sheets).sort(([a], [b]) => (a < b ? -1 : 1)));
  await store.write("asset-composer", VOXEL_KIT_GEN_DIR, kitComposer(sorted), { by });
  await store.write("asset-building-kit", out, kit2dOf(name, kit, colors, rows), { by });
  return out;
}
