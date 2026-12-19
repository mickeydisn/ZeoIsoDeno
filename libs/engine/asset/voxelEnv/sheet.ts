/**
 * A sheet config -> its PNG as pixels: one row per asset, 4 columns NE NW SW
 * SE (the Asset Manager's `default` layout), 192x224 cells. What the server's
 * builder writes into img/asset-gen, and what the browser previews.
 */
import { Raster } from "../../raster/raster.ts";
import { ASSET_CELL_H, ASSET_CELL_W, ASSET_DIRS_4 } from "../../config/paths.ts";
import { DIR_TURNS } from "../tileIso/tileIsoConfig.ts";
import { generateModel } from "./generate.ts";
import { renderMesh } from "./render.ts";
import type { EnvMesh, EnvView, ModelConf, SheetConf } from "./types.ts";

/** The 4 cells of a mesh, in sheet column order (NE NW SW SE). */
export function renderDirections(mesh: EnvMesh, view: Partial<EnvView> = {}): Raster[] {
  return ASSET_DIRS_4.map((dir) => renderMesh(mesh, { ...view, turns: DIR_TURNS[dir] ?? 0 }));
}

/**
 * The sheet: 4 x 192 px wide, 224 px per row. A row whose model is missing
 * stays empty and is reported in `missing`.
 */
export function renderSheet(
  sheet: SheetConf,
  models: Record<string, ModelConf>,
  view: Partial<EnvView> = {},
): { image: Raster; missing: string[] } {
  const cols = ASSET_DIRS_4.length;
  const image = new Raster(cols * ASSET_CELL_W, Math.max(1, sheet.rows.length) * ASSET_CELL_H);
  const missing: string[] = [];
  sheet.rows.forEach((row, r) => {
    const model = models[row.model];
    if (!model) return missing.push(`${row.label}: model "${row.model}" not found`);
    renderDirections(generateModel(model, row.seed, row.overrides), view)
      .forEach((cell, c) => image.put(cell, c * ASSET_CELL_W, r * ASSET_CELL_H));
  });
  return { image, missing };
}
