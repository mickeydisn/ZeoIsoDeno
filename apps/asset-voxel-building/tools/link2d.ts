/**
 * Gives the layouts that draw nothing in 2D the pictures of their 3D looks:
 * each tile type without a variant gets one variant per variant of the look,
 * made of its `vb_*` rows (one asset per level slice).
 * A layout with several looks (campement_a: hutte_a, b, c) rolls its houses
 * once per building among all the looks; its yard comes from the first look.
 * A tile type that already draws something is never touched.
 *
 *   deno run -A apps/asset-voxel-building/tools/link2d.ts
 */
import { ConfigStore } from "../../../libs/server/config/store.ts";
import { CONFIG_HANDLERS } from "../../../libs/server/config/domains.ts";
import type { LookConf, LookRow } from "../../../libs/engine/asset/voxelBuilding/types.ts";
import type { BuildingConfig, TileDef, TileVariant } from "../../../libs/engine/generator/building/types.ts";
import { allLookRows } from "./exports.ts";

/** The variants a look's rows give a tile type. */
export function variantsOf(rows: LookRow[], tile: string): TileVariant[] {
  const out = new Map<number, TileVariant>();
  for (const r of rows) {
    if (r.tile !== tile) continue;
    const v = out.get(r.variant) ?? { weight: 1, assets: [] };
    v.assets.push(r.slice ? { key: r.label, h: r.slice } : { key: r.label });
    out.set(r.variant, v);
  }
  return [...out.values()];
}

/** Fills the tile types of `cfg` that draw nothing, from the rows of its looks. Returns their names. */
export function linkLooks(cfg: BuildingConfig, looks: LookRow[][]): string[] {
  const filled: string[] = [];
  const fill = (t: TileDef) => {
    const { name, layer = "X" } = t;
    if (t.variants?.length || !name || layer === "X") return;
    const house = layer.startsWith("H");
    const variants = (house ? looks : looks.slice(0, 1)).flatMap((rows) => variantsOf(rows, name));
    if (!variants.length) return;
    t.variants = variants;
    if (house) t.pick = "building";
    filled.push(name);
  };
  for (const t of [...(cfg.startTileOptions ?? []), ...cfg.listFaceKey]) fill(t);
  return filled;
}

if (import.meta.main) {
  const root = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  try {
    const rows = await allLookRows(store);
    const byBuilding: Record<string, string[]> = {};
    for (const e of (await store.readAll("asset-voxel-building")).entries) {
      (byBuilding[(e.value as LookConf).building] ??= []).push(e.name);
    }
    for (const [building, looks] of Object.entries(byBuilding)) {
      const entry = await store.read("generator-building", building);
      if (!entry) continue;
      const cfg = entry.value as BuildingConfig;
      const all = [...(cfg.startTileOptions ?? []), ...cfg.listFaceKey];
      if (all.some((t) => t.variants?.length)) continue; // drawn in 2D already
      const filled = linkLooks(cfg, looks.sort().map((n) => rows[n]));
      if (!filled.length) continue;
      const w = await store.write("generator-building", building, cfg);
      console.log(`generator-building/${building}: ${w.changed ? "written" : "unchanged"} (${filled.length} tile types, looks ${looks.join(", ")})`);
    }
  } finally {
    store.close();
  }
}
