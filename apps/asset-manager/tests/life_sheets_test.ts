/** The life sheets (Iso game 2): each config matches its PNG, and the Asset Manager shows each asset's own frames. */
import { assert, assertEquals } from "jsr:@std/assert";
import { pngHeaderSize } from "@iso-engine/raster/png.ts";
import { assetCellSize, assetImageCells, assetImageRow, assetRowSpan } from "@iso-engine/asset/sheetConfig.ts";
import { slotFrames } from "@iso-engine/asset/manager/model.ts";

const ROOT = new URL("../../../", import.meta.url);

Deno.test("life sheets: the PNG has the rows and columns of its config, no more", async () => {
  const dir = new URL("iso-config/asset-manager/", ROOT);
  let seen = 0;
  for await (const file of Deno.readDir(dir)) {
    if (!file.name.startsWith("life_")) continue;
    const g = JSON.parse(await Deno.readTextFile(new URL(file.name, dir)));
    using png = await Deno.open(new URL(`img/asset-opti/${g.src}`, ROOT));
    const head = new Uint8Array(24);
    await png.read(head);
    const size = pngHeaderSize(head)!, { w, h } = assetCellSize(g);
    const cells = g.images.flatMap((im: (typeof g.images)[number], i: number) => assetImageCells(g.imgType, im, i));
    const cols = Math.max(...cells.map((c: { col: number }) => c.col)) + 1;
    const rows = Math.max(...g.images.map((im: (typeof g.images)[number], i: number) => assetImageRow(g.imgType, im, i))) + assetRowSpan(g.imgType);
    // 8axes rows of a sheet keep their 8 columns even when only some images use them.
    assertEquals([size.width, size.height], [cols * w, rows * h], file.name);
    for (const im of g.images) {
      if (im.frames) assertEquals(slotFrames(g, im.row), im.frames, `${file.name} ${im.label}`);
    }
    seen++;
  }
  assert(seen > 80);
});
