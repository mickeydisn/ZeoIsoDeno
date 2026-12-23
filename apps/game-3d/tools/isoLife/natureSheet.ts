/** The sheet of isoLife/nature.ts, cut like VoxTree: one row per thing, NE NW SW SE, cells of 192 x 224. */
import { encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { NATURE, NATURE_GROUP } from "@iso-engine/asset/isoLife/nature.ts";
import { renderCell } from "@iso-engine/asset/isoLife/sheet.ts";

const W = 192, H = 224, HEADINGS = [0, 90, 180, 270];

export async function writeNature(pngDir: URL, confDir: URL): Promise<number> {
  const names = Object.keys(NATURE), sheet = new Raster(W * 4, H * names.length);
  names.forEach((name, row) => {
    const faces = NATURE[name]();
    HEADINGS.forEach((heading, col) => sheet.put(renderCell(faces, heading, { w: W, h: H }), col * W, row * H));
  });
  const png = await encodePng(sheet);
  await Deno.writeFile(new URL(`${NATURE_GROUP}.png`, pngDir), png);
  const group = {
    version: 1,
    group: NATURE_GROUP,
    mgroup: "life",
    src: `life/${NATURE_GROUP}.png`,
    imgType: "default",
    imgWidth: W,
    imgHeight: H,
    anchor: [96, 216],
    footprint: [1, 1],
    scall: true,
    images: names.map((label, row) => ({ row, label })),
  };
  await Deno.writeTextFile(new URL(`${NATURE_GROUP}.json`, confDir), JSON.stringify(group, null, 2) + "\n");
  return png.length;
}
