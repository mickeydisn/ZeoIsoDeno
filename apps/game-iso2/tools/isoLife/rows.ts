/** A sheet of ready cells: one row per label, NE NW SW SE (and N W S E when it has 8). */
import { encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import type { Cell } from "@iso-engine/asset/isoLife/sheet.ts";

export interface Row {
  label: string;
  /** The cells are frames of an animation. */
  animated?: boolean;
  cells: Raster[];
}

export async function writeRows(group: string, rows: Row[], size: Cell, pngDir: URL, confDir: URL, anchor?: [number, number]): Promise<number> {
  const { w, h } = size, cols = Math.max(...rows.map((r) => r.cells.length)), sheet = new Raster(w * cols, h * rows.length);
  rows.forEach(({ cells }, row) => cells.forEach((c, col) => sheet.put(c, col * w, row * h)));
  const png = await encodePng(sheet);
  await Deno.writeFile(new URL(`${group}.png`, pngDir), png);
  const conf = {
    version: 1,
    group,
    mgroup: "life",
    lazy: true,
    src: `life/${group}.png`,
    imgType: "default",
    imgWidth: w,
    imgHeight: h,
    anchor: anchor ?? [w / 2, h - 8],
    footprint: [1, 1],
    images: rows.map(({ label, cells, animated }, row) => ({ row, label, ...(animated || cells.length === 1 ? { frames: cells.length } : cells.length === 8 ? { "8axes": true } : {}) })),
  };
  await Deno.writeTextFile(new URL(`${group}.json`, confDir), JSON.stringify(conf, null, 2) + "\n");
  return png.length;
}
