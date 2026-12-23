/**
 * The iso sheet of one single building: one row, 4 columns NE NW SW SE, the game's projection and tile size
 * (128 x 64). A 1 x 1 building takes the standard 192 x 224 cell; a larger one a larger cell, its footprint's
 * bottom corner kept 8 px above the cell's bottom, centred. In the iso cartoon look (asset/cartoon/). Its image
 * entry tells the footprint in tiles and the anchor: where the footprint's middle is in the cell. And the Asset Manager group that names it. Pure.
 */
import { ASSET_CELL_H, ASSET_CELL_W, ASSET_CONF_VERSION, ASSET_DIRS_4 } from "../../config/paths.ts";
import { DIR_TURNS } from "../../asset/tileIso/tileIsoConfig.ts";
import { projectModel } from "../../asset/voxelEnv/render.ts";
import { renderCartoon } from "../../asset/cartoon/render.ts";
import { quantize } from "../../asset/cartoon/quantize.ts";
import { Raster } from "../../raster/raster.ts";
import type { ColoredFace, Vec3 } from "./types.ts";

export const SINGLE_GEN_DIR = "voxel-single";
export const SINGLE_MGROUP = "4xSingleBuildings";
export const singleGroup = (id: string): string => `Single_${id}`;

/** `faces` in the map's frame, the footprint (`w` x `h` tiles) starting on tile (0, 0). */
export function singleSheet(id: string, faces: ColoredFace[], w: number, h: number, mgroup = SINGLE_MGROUP) {
  const wide = Math.max(1, w), deep = Math.max(1, h), mid = [(wide - 1) / 2, (deep - 1) / 2];
  const centred = faces.map((f) => ({ ...f, pts: f.pts.map((p) => [p[0] - mid[0], p[1] - mid[1], p[2]] as Vec3) }));
  // the origin of the standard cell, and how far the drawing reaches around it in the 4 directions
  const [ox, oy] = projectModel([0, 0, 0], 0);
  let side = 0, up = 0;
  for (const dir of ASSET_DIRS_4) {
    for (const f of centred) {
      for (const p of f.pts) {
        const [x, y] = projectModel(p, DIR_TURNS[dir] ?? 0);
        side = Math.max(side, Math.abs(x - ox)), up = Math.max(up, oy - y);
      }
    }
  }
  const under = (wide + deep) * 16 + 8;
  const cw = ASSET_CELL_W * Math.max(1, Math.ceil((2 * side + 4) / ASSET_CELL_W));
  const ch = Math.max(ASSET_CELL_H, Math.ceil((up + under + 2) / 32) * 32);
  const image = new Raster(ASSET_DIRS_4.length * cw, ch);
  ASSET_DIRS_4.forEach((dir, c) =>
    image.put(renderCartoon(centred, DIR_TURNS[dir] ?? 0, { w: cw, h: ch, dx: cw / 2 - ox, dy: ch - under - oy }), c * cw, 0)
  );
  quantize(image);
  const group = singleGroup(id);
  const config = {
    version: ASSET_CONF_VERSION,
    group,
    mgroup,
    src: `${SINGLE_GEN_DIR}/${group}.png`,
    imgType: "default",
    imgWidth: cw,
    imgHeight: ch,
    scall: true,
    images: [{ row: 0, label: `bld_${id}`, footprint: [wide, deep], anchor: [cw / 2, ch - under] }],
  };
  return { image, config };
}
