/**
 * The iso sheet of one single building: one row per picture, 4 columns NE NW SW SE, the game's projection and
 * tile size (128 x 64), in the iso cartoon look (asset/cartoon/). A 1 x 1 building takes the standard 192 x 224
 * cell; a larger one a larger cell, its footprint's bottom corner kept 8 px above the cell's bottom, centred.
 * And the Asset Manager group that names it: each image entry tells its footprint in tiles and its anchor, where
 * the footprint's middle is in the cell. Pure. (Which pictures a placeable model has: placeable/iso/sheet.ts.)
 */
import { ASSET_CELL_H, ASSET_CELL_W, ASSET_CONF_VERSION, ASSET_DIRS_4 } from "../../config/paths.ts";
import { DIR_TURNS } from "../../asset/tileIso/tileIsoConfig.ts";
import { projectModel } from "../../asset/voxelEnv/render.ts";
import { type CartoonFace, renderCartoon } from "../../asset/cartoon/render.ts";
import { newPalette } from "../../asset/cartoon/palette.ts";
import { quantize } from "../../asset/cartoon/quantize.ts";
import type { TypeAssetImageConfig } from "../../asset/sheetConfig.ts";
import { Raster } from "../../raster/raster.ts";
import type { Vec3 } from "./types.ts";

export const SINGLE_GEN_DIR = "voxel-single";
export const SINGLE_MGROUP = "4xSingleBuildings";
export const singleGroup = (id: string): string => `Single_${id}`;

/** One picture of a building: its faces in the map's frame, the footprint (`w` x `h` tiles) starting on tile (0, 0). */
export interface SheetRow {
  label: string;
  faces: CartoonFace[];
  w: number;
  h: number;
  /** An overlay: only these faces are drawn (the others still hide them). */
  keep?: (f: CartoonFace) => boolean;
  /** An overlay: only the pixels that differ from the picture of this label (a row before this one). Kept whole (and
   * said so, `whole`) when things of that picture vanish: it is then drawn in its place. */
  over?: string;
  anim?: TypeAssetImageConfig["anim"];
}

const centred = ({ faces, w, h }: SheetRow): CartoonFace[] => {
  const mid = [(Math.max(1, w) - 1) / 2, (Math.max(1, h) - 1) / 2];
  return faces.map((f) => ({ ...f, pts: f.pts.map((p) => [p[0] - mid[0], p[1] - mid[1], p[2]] as Vec3) }));
};

/** How many pixels of a drawing may vanish (an overlay cannot rub them out) before it is stored whole. */
const VANISHED = 60;

const vanished = (picture: Raster, under: Raster): number =>
  picture.data.reduce((n, v, i) => n + (i % 4 === 3 && v < 64 && under.data[i] > 128 ? 1 : 0), 0);

/** The pixels of `picture` that are not those of `under`; the others transparent. */
function difference(picture: Raster, under: Raster): Raster {
  const a = picture.data, b = under.data;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]), Math.abs(a[i + 3] - b[i + 3])) < 6) a[i + 3] = 0;
  }
  return picture;
}

export function singleSheet(group: string, rows: SheetRow[], mgroup = SINGLE_MGROUP) {
  // the origin of the standard cell, and how far the drawings reach around it in the 4 directions
  const [ox, oy] = projectModel([0, 0, 0], 0);
  let side = 0, up = 0, tiles = 2;
  const models = rows.map(centred);
  rows.forEach((row, r) => {
    tiles = Math.max(tiles, Math.max(1, row.w) + Math.max(1, row.h));
    for (const dir of ASSET_DIRS_4) {
      for (const f of models[r]) {
        for (const p of f.pts) {
          const [x, y] = projectModel(p, DIR_TURNS[dir] ?? 0);
          side = Math.max(side, Math.abs(x - ox)), up = Math.max(up, oy - y);
        }
      }
    }
  });
  const cw = ASSET_CELL_W * Math.max(1, Math.ceil((2 * side + 4) / ASSET_CELL_W));
  const ch = Math.max(ASSET_CELL_H, Math.ceil((up + tiles * 16 + 8 + 2) / 32) * 32);
  const under = (r: number) => (Math.max(1, rows[r].w) + Math.max(1, rows[r].h)) * 16 + 8;
  const image = new Raster(ASSET_DIRS_4.length * cw, rows.length * ch);
  const drawn: Raster[][] = [], whole: boolean[] = [];
  // one palette for the whole group: a wall keeps its colour from one picture to the next
  const palette = newPalette();
  rows.forEach((row, r) => {
    const base = row.over === undefined ? -1 : rows.findIndex((q) => q.label === row.over);
    drawn[r] = ASSET_DIRS_4.map((dir) =>
      renderCartoon(models[r], DIR_TURNS[dir] ?? 0, { w: cw, h: ch, dx: cw / 2 - ox, dy: ch - under(r) - oy }, row.keep, palette)
    );
    whole[r] = base >= 0 && drawn[r].some((cell, c) => vanished(cell, drawn[base][c]) > VANISHED);
    drawn[r].forEach((cell, c) => image.put(base < 0 || whole[r] ? cell : difference(new Raster(cw, ch, cell.data.slice()), drawn[base][c]), c * cw, r * ch));
  });
  quantize(image);
  const config = {
    version: ASSET_CONF_VERSION,
    group,
    mgroup,
    src: `${SINGLE_GEN_DIR}/${group}.png`,
    imgType: "default" as const,
    imgWidth: cw,
    imgHeight: ch,
    scall: true,
    // loaded by who asks for it, never with the whole asset list (it would weigh on the other games)
    lazy: true,
    images: rows.map((row, r): TypeAssetImageConfig => ({
      row: r,
      label: row.label,
      footprint: [Math.max(1, row.w), Math.max(1, row.h)],
      anchor: [cw / 2, ch - under(r)],
      ...(row.anim ? { anim: row.anim } : {}),
      ...(whole[r] ? { whole: true } : {}),
    })),
  };
  return { image, config };
}
