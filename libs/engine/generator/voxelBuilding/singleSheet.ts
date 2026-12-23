/**
 * The iso sheet of one single building: one row, 4 columns NE NW SW SE, the game's projection and tile size
 * (128 x 64). A 1 x 1 building takes the standard 192 x 224 cell; a larger one a larger cell, its footprint's
 * bottom corner kept 8 px above the cell's bottom, centred. And the Asset Manager group that names it. Pure.
 */
import { ASSET_CELL_H, ASSET_CELL_W, ASSET_CONF_VERSION, ASSET_DIRS_4 } from "../../config/paths.ts";
import { DIR_TURNS } from "../../asset/tileIso/tileIsoConfig.ts";
import { projectModel, renderMesh } from "../../asset/voxelEnv/render.ts";
import { Raster } from "../../raster/raster.ts";
import { facesMesh } from "./generate.ts";
import type { ColoredFace, Vec3 } from "./types.ts";

export const SINGLE_GEN_DIR = "voxel-single";
export const SINGLE_MGROUP = "4xSingleBuildings";
export const singleGroup = (id: string): string => `Single_${id}`;

/** `faces` in the map's frame, the footprint (`w` x `h` tiles) starting on tile (0, 0). */
export function singleSheet(id: string, faces: ColoredFace[], w: number, h: number) {
  const wide = Math.max(1, w), deep = Math.max(1, h), mid = [(wide - 1) / 2, (deep - 1) / 2];
  const mesh = facesMesh(faces.map((f) => ({ ...f, pts: f.pts.map((p) => [p[0] - mid[0], p[1] - mid[1], p[2]] as Vec3) })));
  // the origin of the standard cell, and how far the drawing reaches around it in the 4 directions
  const [ox, oy] = projectModel([0, 0, 0], 0);
  let side = 0, up = 0;
  for (const dir of ASSET_DIRS_4) {
    for (let i = 0; i < mesh.positions.length; i += 3) {
      const [x, y] = projectModel([mesh.positions[i], mesh.positions[i + 1], mesh.positions[i + 2]], DIR_TURNS[dir] ?? 0);
      side = Math.max(side, Math.abs(x - ox)), up = Math.max(up, oy - y);
    }
  }
  const under = (wide + deep) * 16 + 8;
  const cw = ASSET_CELL_W * Math.max(1, Math.ceil((2 * side + 4) / ASSET_CELL_W));
  const ch = Math.max(ASSET_CELL_H, Math.ceil((up + under + 2) / 32) * 32);
  const image = new Raster(ASSET_DIRS_4.length * cw, ch);
  ASSET_DIRS_4.forEach((dir, c) =>
    image.put(renderMesh(mesh, { turns: DIR_TURNS[dir] ?? 0 }, { w: cw, h: ch, dx: cw / 2 - ox, dy: ch - under - oy }), c * cw, 0)
  );
  const group = singleGroup(id);
  const config = {
    version: ASSET_CONF_VERSION,
    group,
    mgroup: SINGLE_MGROUP,
    src: `${SINGLE_GEN_DIR}/${group}.png`,
    imgType: "default",
    imgWidth: cw,
    imgHeight: ch,
    scall: true,
    images: [{ row: 0, label: `bld_${id}` }],
  };
  return { image, config };
}
