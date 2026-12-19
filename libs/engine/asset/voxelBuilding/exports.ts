/**
 * Where a look's sheet goes, and the configs of the existing asset chain that
 * carry it to the game:
 *
 *   looks/<look>.json --builder--> img/asset-gen/voxel-building/vb_<look>.png
 *     --Row Composer (asset-composer/voxel-building.json, one group per look)--> img/asset-opti/voxel-building/vb_<look>.png
 *     --Asset Manager (asset-manager/vb_<look>.json, mgroup voxel-building, labels vb_*)--> the game
 *
 * And `lookDrawing`: the variants of each tile type in the game's format (a
 * stack of level slices), what a 3D building would draw. Pure.
 */
import { ASSET_GEN_DIRECTORY_PATH } from "../../config/paths.ts";
import { assetConfigFor as envAssetConfig, composerConfigFor as envComposerConfig } from "../voxelEnv/exports.ts";
import type { SheetConf } from "../voxelEnv/types.ts";
import type { TileVariant } from "../../generator/building/types.ts";
import type { LookRow } from "./types.ts";
import { VOXEL_BUILDING_CONF_VERSION } from "./conf.ts";

/** The folder of img/asset-gen (and of img/asset-opti) the sheets are written to. */
export { VOXEL_BUILDING_GEN_DIR } from "./relations.ts";
import { VOXEL_BUILDING_GEN_DIR } from "./relations.ts";
/** The Asset Manager group family of the 3D building tiles. */
export const VOXEL_BUILDING_MGROUP = "voxel-building";

/** The group (export and Asset Manager config) name of a look. */
export const lookGroup = (look: string): string => `vb_${look}`;

/** The PNG of a look, relative to img/asset-gen. */
export const lookOut = (look: string): string => `${VOXEL_BUILDING_GEN_DIR}/${lookGroup(look)}.png`;

/** The PNG of a look, relative to the repository root. */
export const lookOutput = (look: string): string => `${ASSET_GEN_DIRECTORY_PATH}/${lookOut(look)}`;

/** A look's rows as a Voxel Environment sheet (only its out and labels count), to share the export code. */
const asSheet = (look: string, rows: Pick<LookRow, "label">[]): SheetConf => ({
  version: VOXEL_BUILDING_CONF_VERSION,
  out: lookOut(look),
  rows: rows.map((r) => ({ label: r.label, model: "-", seed: 0 })),
});

/** The Row Composer config of the folder: each look's sheet exported whole, one group each, layout `default`. */
export const composerConfigFor = (looks: Record<string, Pick<LookRow, "label">[]>) =>
  envComposerConfig(Object.entries(looks).map(([name, rows]) => asSheet(name, rows)), VOXEL_BUILDING_GEN_DIR);

/** The Asset Manager config of a look's export: one image per row, its label. */
export const assetConfigFor = (look: string, rows: Pick<LookRow, "label">[]) => ({
  ...envAssetConfig(asSheet(look, rows), VOXEL_BUILDING_GEN_DIR),
  mgroup: VOXEL_BUILDING_MGROUP,
});

/** For each tile type: its variants in the game's format, each a stack of its slices (h = slice, keyR 0). */
export function lookDrawing(rows: LookRow[]): Record<string, TileVariant[]> {
  const out: Record<string, TileVariant[]> = {};
  for (const r of rows) {
    const vs = out[r.tile] ??= [];
    const v = vs[r.variant] ??= { weight: 1, name: `v${r.variant}`, assets: [] };
    v.assets.push({ key: r.label, keyR: 0, h: r.slice });
  }
  for (const k of Object.keys(out)) out[k] = out[k].filter(Boolean);
  return out;
}
