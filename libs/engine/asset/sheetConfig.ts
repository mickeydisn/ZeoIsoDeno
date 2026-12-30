/**
 * Asset sheet configuration: types, cell layout, and loading.
 *
 * The configs live in iso-config/asset-manager/<group>.json, one file per PNG sheet
 * (edited with apps/asset-manager). The server merges them at
 * ASSET_CONFIG_URL (libs/server/asset/assetConfigFiles.ts).
 *
 * A sheet is cut into cells of imgWidth x imgHeight. Each image (asset)
 * takes one row (two with imgType "perso", eight with "anim"); each cell of
 * it becomes the asset `<label>_<DIR>` (`<label>_<DIR>_<frame>` for "anim":
 * see assetImageCells, assetCellName).
 *
 * Folder groups: a `src` that is not a .png is a folder, and each image is
 * its own PNG in it (`file`), cut from its row 0. The Row Composer exports
 * its animation groups this way: <dir>/<group>/anim-1.png, anim-2.png...
 */
import {
  ASSET_CELL_H,
  ASSET_CELL_W,
  ASSET_ANIM_FRAMES,
  ASSET_DIRECTORY_PATH,
  ASSET_DIRS_4,
  ASSET_DIRS_8_EXTRA,
  ASSET_DIRS_ANIM,
  ASSET_DIRS_PERSO,
} from "../config/paths.ts";

/**
 * Sheet layout:
 *  - default / 8axes: one row per image, columns NE NW SW SE (+ N W S E
 *    when the image has "8axes": true);
 *  - perso: two rows per image, N S E W then NW SW SE NE;
 *  - anim: eight rows per image, one per direction N NE E SE S SW W NW; the
 *    columns are the frames of its animation (`frames`, else four).
 */
export type TypeAssetImgType = "default" | "8axes" | "perso" | "anim";

/** Every layout, with the label the tools show (Asset Manager, Row Composer). */
export const ASSET_IMG_TYPES: readonly [TypeAssetImgType, string][] = [
  ["default", "4 dir: NE NW SW SE (one row)"],
  ["8axes", "8 dir: + N W S E (one row)"],
  ["perso", "perso: 8 dir on two rows"],
  ["anim", "Animation: 8 dir × frames (8 rows)"],
];

export type TypeAssetImageConfig = {
  label: string;
  /** First sheet row of the image. Default: its index (x2 for perso), 0 with a `file`. */
  row?: number;
  "8axes"?: boolean;
  /** Folder groups: the image's own PNG, in the folder `src`. */
  file?: string;
  /**
   * "anim": frames of this image (default ASSET_ANIM_FRAMES). "default": the
   * columns of the row are that many frames of one direction, `<label>_NE_<frame>`.
   */
  frames?: number;
  /** Whole-footprint pictures (buildings): tiles taken, and where the footprint's middle is in the cell (px). */
  footprint?: [number, number];
  anchor?: [number, number];
  /** A building with moving parts: the picture without them, and the parts' frames to draw over it. */
  anim?: { base: string; part: string; frames: number; speed: number };
  /** An overlay stored as a whole picture: draw it in place of the building, not over it. */
  whole?: boolean;
  /** Its sheet also exists made smaller for pixel art, at one px for these (reducedSrcPath): read by the game; nothing in the repo writes them. */
  reduced?: number[];
};

export type TypeAssetGroupConfig = {
  version?: number;
  /** PNG sheet, or folder of PNG (one per image, see `file`), relative to ASSET_DIRECTORY_PATH. */
  src: string;
  mgroup: string;
  group: string;
  images: TypeAssetImageConfig[];
  imgHeight?: number;
  imgWidth?: number;
  imgType?: TypeAssetImgType;
  scall?: boolean;
  /** Cell px of the tile's front vertex, when the cell is not 192 x 224. */
  anchor?: [number, number];
  /** Tiles the drawing stands on. */
  footprint?: [number, number];
  /** Not loaded with the whole asset list: only by who asks for this group. */
  lazy?: boolean;
};

/**
 * One cut of a sheet: the asset `<label>_<dir>` at column `col`, row `row`.
 * `frame`: the frame of an animation (imgType "anim"), else unset.
 */
export type TypeAssetCell = { dir: string; col: number; row: number; frame?: number };

/** Sheet rows an image takes with this layout. */
export const assetRowSpan = (imgType?: string): number =>
  imgType === "perso" ? 2 : imgType === "anim" ? ASSET_DIRS_ANIM.length : 1;

/** True for the layouts whose cells are animation frames. */
export const isAnimImgType = (imgType?: string): boolean => imgType === "anim";

/** Asset name of a cell: `<label>_<DIR>`, or `<label>_<DIR>_<frame>` for a frame. */
export const assetCellName = (label: string, cell: TypeAssetCell): string =>
  cell.frame === undefined ? `${label}_${cell.dir}` : `${label}_${cell.dir}_${cell.frame}`;

/** True when `src` is a folder (one PNG per image), not a PNG sheet. */
export const isAssetFolderSrc = (src: string): boolean => !/\.png$/i.test(src.trim());

/** The PNG of `image` (relative to ASSET_DIRECTORY_PATH): its own `file` in a folder group, else the sheet. */
export const assetImageSrc = (g: Pick<TypeAssetGroupConfig, "src">, image: TypeAssetImageConfig): string =>
  image.file ? `${g.src.replace(/\/+$/, "")}/${image.file}` : g.src;

/** First row of `image`, the `idx`-th image of its group, in its PNG (assetImageSrc). */
export function assetImageRow(
  imgType: string | undefined,
  image: TypeAssetImageConfig,
  idx: number,
): number {
  return image.row ?? (image.file ? 0 : idx * assetRowSpan(imgType));
}

/** The cells (direction, column, row) cut for one image. */
export function assetImageCells(
  imgType: string | undefined,
  image: TypeAssetImageConfig,
  idx: number,
): TypeAssetCell[] {
  const row = assetImageRow(imgType, image, idx);
  if (imgType === "anim") {
    return ASSET_DIRS_ANIM.flatMap((dir, r) =>
      Array.from({ length: image.frames ?? ASSET_ANIM_FRAMES }, (_, frame) => ({ dir, col: frame, row: row + r, frame }))
    );
  }
  if (imgType === "perso") {
    return ASSET_DIRS_PERSO.flatMap((dirs, r) =>
      dirs.map((dir, col) => ({ dir, col, row: row + r }))
    );
  }
  if (image.frames) {
    return Array.from({ length: image.frames }, (_, frame) => ({ dir: "NE", col: frame, row, frame }));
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

/** URL path of the sheet made `n` times smaller. */
export const reducedSrcPath = (src: string, n: number): string => `img/asset-reduced/${n}/${src.replace(/^\.?\//, "")}`;
