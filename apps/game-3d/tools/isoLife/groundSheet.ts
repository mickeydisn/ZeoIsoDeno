/** The sheet of isoLife/ground.ts: one row per label, NE NW SW SE (and N W S E for the joins). */
import { encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { GROUND_CELL, GROUND_GROUP, groundImages } from "@iso-engine/asset/isoLife/ground.ts";

export async function writeGround(pngDir: URL, confDir: URL): Promise<number> {
  const images = groundImages(), { w, h } = GROUND_CELL, sheet = new Raster(w * 8, h * images.length);
  images.forEach(({ cells }, row) => cells.forEach((c, col) => sheet.put(c, col * w, row * h)));
  const png = await encodePng(sheet);
  await Deno.writeFile(new URL(`${GROUND_GROUP}.png`, pngDir), png);
  const group = {
    version: 1,
    group: GROUND_GROUP,
    mgroup: "life",
    src: `life/${GROUND_GROUP}.png`,
    imgType: "default",
    imgWidth: w,
    imgHeight: h,
    anchor: [w / 2, h - 8],
    footprint: [1, 1],
    images: images.map(({ label, cells }, row) => ({ row, label, ...(cells.length === 8 ? { "8axes": true } : {}) })),
  };
  await Deno.writeTextFile(new URL(`${GROUND_GROUP}.json`, confDir), JSON.stringify(group, null, 2) + "\n");
  return png.length;
}
