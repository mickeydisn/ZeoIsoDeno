/**
 * Where the Voxel Environment's sheets go, and the configs of the existing
 * asset chain that carry them to the game, made from the sheets:
 *
 *   sheets/<Sheet>.json --builder--> img/asset-gen/voxel-env/<Sheet>.png
 *     --Row Composer (asset-composer/voxel-env.json, one group per sheet)--> img/asset-opti/voxel-env/<Sheet>.png
 *     --Asset Manager (asset-manager/<Sheet>.json, mgroup 4xEnvItems, labels vox_*)--> the game
 *
 * Nothing of environement/ (the old Nature* sheets) is touched. Pure.
 */
import { ASSET_CELL_H, ASSET_CELL_W, ASSET_CONF_VERSION, ASSET_GEN_DIRECTORY_PATH } from "../../config/paths.ts";
import type { SheetConf } from "./types.ts";

/** The folder of img/asset-gen (and of img/asset-opti) the sheets are written to. */
export const VOXEL_ENV_GEN_DIR = "voxel-env";
/** The Asset Manager group family of the environment items (the same as the Nature* sheets). */
export const VOXEL_ENV_MGROUP = "4xEnvItems";

/** The PNG of a sheet, relative to the repository root. */
export const sheetOutput = (sheet: SheetConf): string => `${ASSET_GEN_DIRECTORY_PATH}/${sheet.out}`;

/** The group (and export) name of a sheet: its PNG's name without .png ("voxel-env/VoxTree.png" -> "VoxTree"). */
export const sheetGroup = (sheet: SheetConf): string => sheet.out.slice(sheet.out.lastIndexOf("/") + 1).replace(/\.png$/i, "");

/** The folder of img/asset-gen a sheet writes into ("voxel-env"). */
export const sheetDir = (sheet: SheetConf): string => sheet.out.includes("/") ? sheet.out.slice(0, sheet.out.lastIndexOf("/")) : "";

/**
 * The Row Composer config of the folder: each sheet exported whole, as one
 * group of the same name, in the `default` layout (4 columns NE NW SW SE).
 */
export function composerConfigFor(sheets: SheetConf[], dir = VOXEL_ENV_GEN_DIR) {
  const mine = sheets.filter((s) => sheetDir(s) === dir).sort((a, b) => a.out.localeCompare(b.out));
  const file = (s: SheetConf) => s.out.slice(s.out.lastIndexOf("/") + 1);
  return {
    version: 2 as const,
    folder: "img",
    input_path: `asset-gen/${dir}`,
    output_path: `asset-opti/${dir}`,
    image_scale: 0.5,
    active_group: mine.length ? sheetGroup(mine[0]) : "_NOT_USED_",
    show_tiles: true,
    show_form: true,
    sheets: Object.fromEntries(mine.map((s) => [file(s), { scale: 1, offset_x: 0, offset_y: 0, layout: "default" }])),
    groups: [
      { name: "_NOT_USED_", rows: [] as { file: string; index: number; cells: never[] }[] },
      ...mine.map((s) => ({ name: sheetGroup(s), rows: s.rows.map((_, index) => ({ file: file(s), index, cells: [] as never[] })) })),
    ],
  };
}

/** The Asset Manager config of a sheet's export: one image per row that is not switched off, its label. */
export function assetConfigFor(sheet: SheetConf, dir = VOXEL_ENV_GEN_DIR) {
  const group = sheetGroup(sheet);
  return {
    version: ASSET_CONF_VERSION,
    group,
    mgroup: VOXEL_ENV_MGROUP,
    src: `${dir}/${group}.png`,
    imgType: "default",
    imgWidth: ASSET_CELL_W,
    imgHeight: ASSET_CELL_H,
    scall: true,
    images: sheet.rows.map((r, row) => ({ row, label: r.label, off: r.off })).filter((r) => !r.off).map(({ row, label }) => ({ row, label })),
  };
}
