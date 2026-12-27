/** The display modes of the demonstrator: what each offers, the lighter cells, the pixel-art colours. */
import { assert, assertEquals } from "@std/assert";
import { SceneSheets } from "@iso-game/render/scene/sheets.ts";
import { PALETTE, paletteIndex, paletteTable } from "@iso-game/render/scene/effects/palette.ts";
import { DEFINITIONS, definitionOf, isSeen } from "../web/js/definition.ts";

Deno.test("definition: four modes; on a screen of one px per point only the fine one adds nothing", () => {
  assertEquals(DEFINITIONS.map((d) => [d.id, d.ratio, d.scale, d.palette]), [["extra", 0.5, 0.25, true], ["light", 1, 0.5, false], ["middle", 1, 1, false], ["fine", 2, 1, false]]);
  assertEquals(definitionOf(null).id, "fine");
  assertEquals(DEFINITIONS.filter((d) => isSeen(d, 1)).map((d) => d.id), ["extra", "light", "middle"]);
  assert(DEFINITIONS.every((d) => isSeen(d, 3)));
});

/** A sheet of one cell of 190 x 224 px, all solid, without a browser. */
async function cellAt(scale: number) {
  class Canvas {
    constructor(public width: number, public height: number) {}
    getContext = () => ({
      drawImage: () => {},
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8Array(w * h * 4).fill(255) }),
    });
    transferToImageBitmap = () => ({ width: this.width, height: this.height, close: () => {} });
  }
  const g = globalThis as unknown as Record<string, unknown>, kept = [g.OffscreenCanvas, g.createImageBitmap, g.fetch];
  g.OffscreenCanvas = Canvas;
  g.createImageBitmap = () => Promise.resolve({ width: 190, height: 224, close: () => {} });
  g.fetch = () => Promise.resolve(new Response("x"));
  try {
    const sheets = new SceneSheets("", { loaded: () => {}, missing: () => {}, outline: () => {} }, scale);
    sheets.learn([{ group: "a", mgroup: "m", src: "a.png", imgWidth: 190, imgHeight: 224, images: [{ label: "a", row: 0 }] }] as never);
    sheets.cell("a", "NE");
    await new Promise((r) => setTimeout(r, 10));
    return { cell: sheets.cell("a", "NE")!, bytes: sheets.cellBytes };
  } finally {
    [g.OffscreenCanvas, g.createImageBitmap, g.fetch] = kept;
  }
}

Deno.test("definition: a smaller cell stands where the full one does, and weighs what it holds", async () => {
  const full = await cellAt(1), small = await cellAt(0.25), { box } = small.cell, image = small.cell.image as ImageBitmap;
  assertEquals([small.cell.sx, small.cell.sy, small.cell.shape, box.x0, box.y0], [full.cell.sx, full.cell.sy, full.cell.shape, full.cell.box.x0, full.cell.box.y0]);
  // the box only grows outwards, to whole px of the copy
  assert(box.x1 >= full.cell.box.x1 && box.x1 - full.cell.box.x1 < 4 && box.y1 === full.cell.box.y1);
  assertEquals([image.width, image.height], [(box.x1 - box.x0) / 4, (box.y1 - box.y0) / 4]);
  assertEquals([small.cell.scale, full.cell.scale, small.bytes], [0.25, undefined, image.width * image.height * 4]);
});

Deno.test("definition: each colour of the pixel-art palette stays itself", () => {
  const table = paletteTable();
  assertEquals(new Set(PALETTE).size, PALETTE.length);
  for (const c of PALETTE) {
    const at = paletteIndex(c >> 16, (c >> 8) & 255, c & 255) * 4;
    assertEquals((table[at] << 16) | (table[at + 1] << 8) | table[at + 2], c, c.toString(16));
  }
});
