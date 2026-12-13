/**
 * Asset sheet configuration: types, cell layout, and loading.
 *
 * The configs live in IsoConf/asset-manager/<group>.json, one file per PNG sheet
 * (edited with IsoGameAddon/asset-manager). The server merges them at
 * ASSET_CONFIG_URL (assetConfigFiles.ts).
 *
 * A sheet is cut into cells of imgWidth x imgHeight. Each image (asset)
 * takes one row (two with imgType "perso"); each cell of it becomes the
 * asset `<label>_<DIR>` (see assetImageCells).
 */
import {
  ASSET_CELL_H,
  ASSET_CELL_W,
  ASSET_CONFIG_URL,
  ASSET_DIRECTORY_PATH,
  ASSET_DIRS_4,
  ASSET_DIRS_8_EXTRA,
  ASSET_DIRS_PERSO,
} from "../../../IsoConf/Constant.ts";

/**
 * Sheet layout:
 *  - default / 8axes: one row per image, columns NE NW SW SE (+ N W S E
 *    when the image has "8axes": true);
 *  - perso: two rows per image, N S E W then NW SW SE NE.
 */
export type TypeAssetImgType = "default" | "8axes" | "perso";

/** Every layout, with the label the tools show (Asset Manager, Row Composer). */
export const ASSET_IMG_TYPES: readonly [TypeAssetImgType, string][] = [
  ["default", "4 dir: NE NW SW SE (one row)"],
  ["8axes", "8 dir: + N W S E (one row)"],
  ["perso", "perso: 8 dir on two rows"],
];

export type TypeAssetImageConfig = {
  label: string;
  /** First sheet row of the image. Default: its index (x2 for perso). */
  row?: number;
  "8axes"?: boolean;
};

export type TypeAssetGroupConfig = {
  version?: number;
  /** PNG sheet, relative to ASSET_DIRECTORY_PATH. */
  src: string;
  mgroup: string;
  group: string;
  images: TypeAssetImageConfig[];
  imgHeight?: number;
  imgWidth?: number;
  imgType?: TypeAssetImgType;
  scall?: boolean;
};

/** One cut of a sheet: the asset `<label>_<dir>` at column `col`, row `row`. */
export type TypeAssetCell = { dir: string; col: number; row: number };

/** Sheet rows an image takes with this layout. */
export const assetRowSpan = (imgType?: string): number => imgType === "perso" ? 2 : 1;

/** First sheet row of `image`, the `idx`-th image of its group. */
export function assetImageRow(
  imgType: string | undefined,
  image: TypeAssetImageConfig,
  idx: number,
): number {
  return image.row ?? idx * assetRowSpan(imgType);
}

/** The cells (direction, column, row) cut for one image. */
export function assetImageCells(
  imgType: string | undefined,
  image: TypeAssetImageConfig,
  idx: number,
): TypeAssetCell[] {
  const row = assetImageRow(imgType, image, idx);
  if (imgType === "perso") {
    return ASSET_DIRS_PERSO.flatMap((dirs, r) =>
      dirs.map((dir, col) => ({ dir, col, row: row + r }))
    );
  }
  const cells: TypeAssetCell[] = ASSET_DIRS_4.map((dir, col) => ({ dir, col, row }));
  if (image["8axes"]) {
    ASSET_DIRS_8_EXTRA.forEach((dir, i) => cells.push({ dir, col: ASSET_DIRS_4.length + i, row }));
  }
  return cells;
}

/** Cell size of a group (defaults: ASSET_CELL_W x ASSET_CELL_H). */
export const assetCellSize = (g: TypeAssetGroupConfig) => ({
  w: g.imgWidth ?? ASSET_CELL_W,
  h: g.imgHeight ?? ASSET_CELL_H,
});

/** URL path of a sheet, from the web root (no leading slash). */
export const assetSrcPath = (src: string): string =>
  `${ASSET_DIRECTORY_PATH}/${src.replace(/^\.?\//, "")}`;

/** Fetches every asset group config from the server. */
export async function fetchAssetConfig(baseUrl = ""): Promise<TypeAssetGroupConfig[]> {
  const response = await fetch(`${baseUrl}${ASSET_CONFIG_URL}`);
  if (!response.ok) {
    throw new Error(`Failed to load ${ASSET_CONFIG_URL} (status: ${response.status})`);
  }
  return await response.json();
}
