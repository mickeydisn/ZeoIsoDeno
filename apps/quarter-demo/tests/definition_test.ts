/** The display modes of the demonstrator: what each offers, the lighter cells, the pixel-art colours. */
import { assert, assertEquals } from "@std/assert";
import { SceneSheets } from "@iso-game/render/scene/sheets.ts";
import { PALETTE, paletteIndex, paletteTable, toOklab } from "@iso-game/render/scene/effects/palette.ts";
import { reduceCell } from "@iso-game/render/scene/pixelCells.ts";
import { TONES } from "@iso-engine/asset/isoLife/ground.ts";
import { DEFINITIONS, definitionOf, followRatio, isSeen } from "../web/js/definition.ts";

Deno.test("definition: five modes; on a screen of one px per point only the fine one adds nothing", () => {
  assertEquals(DEFINITIONS.map((d) => [d.id, d.ratio, d.scale, d.palette]), [["mini", 1 / 3, 1 / 6, true], ["extra", 0.5, 0.25, true], ["light", 0.5, 0.5, false], ["middle", 1, 1, false], ["fine", 2, 1, false]]);
  assertEquals(definitionOf(null).id, "fine");
  assertEquals(DEFINITIONS.filter((d) => isSeen(d, 1)).map((d) => d.id), ["mini", "extra", "light", "middle"]);
  assert(DEFINITIONS.every((d) => isSeen(d, 3)));
});

/** A sheet of one cell of 190 x 224 px, all solid, without a browser. */
async function cellAt(scale: number) {
  class Canvas {
    constructor(public width: number, public height: number) {}
    getContext = () => ({
      drawImage: () => {},
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8Array(w * h * 4).fill(255) }),
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: () => {},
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
  const full = await cellAt(1);
  for (const n of [4, 6]) {
    const small = await cellAt(1 / n), { box } = small.cell, image = small.cell.image as ImageBitmap;
    assertEquals([small.cell.sx, small.cell.sy, small.cell.shape], [-box.x0, -box.y0, full.cell.shape]);
    // the box only grows outwards, to whole blocks counted from the anchor (95, 216)
    assert(box.x0 <= full.cell.box.x0 && box.x1 >= full.cell.box.x1 && box.y0 <= full.cell.box.y0 && box.y1 >= full.cell.box.y1);
    assertEquals([Math.abs(95 - box.x0) % n, Math.abs(216 - box.y0) % n], [0, 0]);
    assertEquals([image.width, image.height], [(box.x1 - box.x0) / n, (box.y1 - box.y0) / n]);
    assertEquals([small.cell.scale, full.cell.scale, small.bytes], [1 / n, undefined, image.width * image.height * 4]);
  }
});

Deno.test("definition: pixel art has hard edges, a glow stays seen through", () => {
  const block = (alphas: number[]) => new Uint8Array(alphas.flatMap((a) => [200, 100, 50, a]));
  // 2 x 2 blocks: covered at one quarter, at one half, wholly
  const alphaOf = (alphas: number[]) => reduceCell(block(alphas), 2, 2, 2).data[3];
  assertEquals([alphaOf([255, 0, 0, 0]), alphaOf([255, 255, 0, 0]), alphaOf([255, 255, 255, 255])], [0, 255, 255]);
  assertEquals(alphaOf([80, 80, 80, 80]), 80);
});

Deno.test("definition: the ratio of pixel art follows the zoom, without going back and forth", () => {
  const extra = definitionOf("extra"), mini = definitionOf("mini");
  for (const [d, zoom] of [[extra, 1], [extra, 2.5], [mini, 1]] as const) assertEquals(followRatio(d, zoom).ratio * zoom, d.ratio);
  const far = followRatio(extra, 0.3);
  assertEquals([far.step, far.ratio <= 0.8], [2, true]);
  // about the limit of a step, the step it was on is kept
  assertEquals([followRatio(extra, 0.65, 0).step, followRatio(extra, 0.65, 1).step], [0, 1]);
});

Deno.test("definition: each ground colour stays close to its palette colour", () => {
  const table = paletteTable();
  assertEquals([PALETTE.length, new Set(PALETTE).size], [128, 128]);
  for (const tones of [TONES.grass, TONES.dirt, TONES.sand, TONES.stone]) {
    // the steps of the demonstrator are of grass and earth
    const sides = tones === TONES.grass || tones === TONES.dirt ? [tones[0].map((v) => v * 0.92 | 0)] : [];
    for (const [r, g, b] of [...tones, ...sides]) {
      const at = paletteIndex(r, g, b) * 4, a = toOklab(r, g, b), p = toOklab(table[at], table[at + 1], table[at + 2]);
      assert(Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]) < 0.03, `${r} ${g} ${b}`);
    }
  }
});
