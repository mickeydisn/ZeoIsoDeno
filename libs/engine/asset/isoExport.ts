/**
 * The 2D export of a 3D thing: one iso sheet (a PNG, 4 columns NE NW SW SE) and the Asset Manager group that
 * names its rows. This says where it stands: never exported, exported, or changed since. Pure.
 */
import { decodePng } from "../raster/png.ts";
import type { Raster } from "../raster/raster.ts";

export type ExportState = "none" | "exported" | "changed";

/** What an export holds for one item: the group config written, the label of the item's row, its row in the sheet. */
export interface ExportWanted {
  config: { src: string; imgWidth: number; imgHeight: number; images: { label: string; row?: number }[] };
  label: string;
  row: number;
  /** The row as it would be drawn now. */
  picture: Raster;
}

/** `configText`: the Asset Manager config on disk; `png`: the sheet on disk (null when missing). */
export async function exportState(wanted: ExportWanted, configText: string | null, png: Uint8Array | null): Promise<ExportState> {
  if (!configText) return "none";
  const found = JSON.parse(configText) as ExportWanted["config"];
  const image = found.images?.find((i) => i.label === wanted.label);
  if (!image) return "none";
  if (!png) return "changed";
  const sameShape = found.src === wanted.config.src && found.imgWidth === wanted.config.imgWidth &&
    found.imgHeight === wanted.config.imgHeight && (image.row ?? 0) === wanted.row;
  if (!sameShape) return "changed";
  const sheet = await decodePng(png), { picture } = wanted;
  const from = wanted.row * picture.height * sheet.width * 4;
  if (sheet.width !== picture.width || from + picture.data.length > sheet.data.length) return "changed";
  // the Row Composer redraws through a canvas: a channel may move by a step or two
  return picture.data.every((v, i) => Math.abs(v - sheet.data[from + i]) <= 3) ? "exported" : "changed";
}
