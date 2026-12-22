/**
 * A look's sheet: one row per (tile type, variant, level slice), 4 columns
 * (NE NW SW SE: column r = the tile turned r quarter turns, keyR 0), 192x224
 * cells. What the server's builder writes into img/asset-gen/voxel-building/,
 * and what the browser previews.
 */
import { Raster } from "../../raster/raster.ts";
import { ASSET_CELL_H, ASSET_CELL_W, ASSET_DIRS_4 } from "../../config/paths.ts";
import { renderDirections } from "../../asset/voxelEnv/sheet.ts";
import type { EnvView, ModelConf } from "../../asset/voxelEnv/types.ts";
import type { BuildingConfig } from "../building/types.ts";
import { facesMesh, planTiles, sliceCount, sliceFaces, tileFaces, type TilePlan } from "./generate.ts";
import type { ColoredFace, KitConf, LookConf, LookRow } from "./types.ts";

/** The label of a row: vb_<look>_<tile>_<variant>_<slice>. */
export const rowLabel = (look: string, tile: string, variant: number, slice: number): string =>
  `vb_${look}_${tile}_${variant}_${slice}`;

/** A row and the faces it draws (already moved down to its slice). */
export interface SheetRowFaces extends LookRow {
  faces: ColoredFace[];
}

/** Every row of a look, in order (tiles in the building's order, then variants, then slices); empty slices left out. */
export function lookSheetRows(
  name: string,
  look: LookConf,
  building: Pick<BuildingConfig, "startTileOptions" | "listFaceKey">,
  kits: Record<string, KitConf>,
  envModels: Record<string, ModelConf> = {},
): { rows: SheetRowFaces[]; plans: TilePlan[]; problems: string[] } {
  const { plans, problems } = planTiles(look, building, kits);
  const rows: SheetRowFaces[] = [];
  for (const plan of plans) {
    for (let v = 0; v < plan.variants; v++) {
      const faces = tileFaces(look, plan, v, envModels);
      const n = sliceCount(faces);
      for (let k = 0; k < n; k++) {
        const sl = sliceFaces(faces, k, k === n - 1);
        if (!sl.length) continue;
        rows.push({ label: rowLabel(name, plan.tile, v, k), tile: plan.tile, variant: v, slice: k, faces: sl });
      }
    }
  }
  return { rows, plans, problems };
}

/** The sheet as pixels: 4 x 192 px wide, 224 px per row. */
export function renderLookSheet(
  name: string,
  look: LookConf,
  building: Pick<BuildingConfig, "startTileOptions" | "listFaceKey">,
  kits: Record<string, KitConf>,
  envModels: Record<string, ModelConf> = {},
  view: Partial<EnvView> = {},
): { image: Raster; rows: SheetRowFaces[]; problems: string[] } {
  const { rows, problems } = lookSheetRows(name, look, building, kits, envModels);
  const image = new Raster(ASSET_DIRS_4.length * ASSET_CELL_W, Math.max(1, rows.length) * ASSET_CELL_H);
  rows.forEach((row, r) => {
    renderDirections(facesMesh(row.faces), view).forEach((cell, c) => image.put(cell, c * ASSET_CELL_W, r * ASSET_CELL_H));
  });
  return { image, rows, problems };
}
