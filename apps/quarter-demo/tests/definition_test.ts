/** The display modes of the demonstrator: what each offers, the lighter cells, the pixel-art colours. */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { SceneSheets } from "@iso-game/render/scene/sheets.ts";
import { PALETTE, paletteIndex, paletteTable, toOklab } from "@iso-game/render/scene/effects/palette.ts";
import { reduceCell } from "@iso-game/render/scene/pixelCells.ts";
import { artWindow, type SceneScreen } from "@iso-game/render/scene/screen.ts";
import { toScreen } from "@iso-engine/iso/view.ts";
import { TONES } from "@iso-engine/asset/isoLife/ground.ts";
import { canvasRatio, DEFINITIONS, definitionOf, isSeen } from "@iso-game/page/definition.ts";

Deno.test("definition: five modes; on a screen of one px per point only the fine one adds nothing", () => {
  assertEquals(DEFINITIONS.map((d) => [d.id, d.ratio, d.scale, d.palette]), [["mini", 1 / 3, 1 / 6, true], ["extra", 0.5, 0.25, true], ["light", 0.5, 0.5, false], ["middle", 1, 1, false], ["fine", 2, 1, false]]);
  assertEquals(definitionOf(null).id, "fine");
  assertEquals(DEFINITIONS.filter((d) => isSeen(d, 1)).map((d) => d.id), ["mini", "extra", "light", "middle"]);
  assert(DEFINITIONS.every((d) => isSeen(d, 3)));
  // pixel art: the canvas of the page is small too, on a fine screen as on another
  assertEquals([1, 2, 3].map((screen) => DEFINITIONS.map((d) => canvasRatio(d, screen))), [[1, 1, 0.5, 1, 1], [1, 1.5, 0.5, 1, 2], [1, 1.5, 0.5, 1, 2]]);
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

Deno.test("definition: pixel art keeps its pieces at the same px from one another at every zoom and camera place", () => {
  const seen = new Set<string>(), at = (s: SceneScreen) => {
    const [a, b] = [s.at(3, 7, 1), s.at(-11, 2, 0)];
    return `${Math.round(a[0]) - Math.round(b[0])} ${Math.round(a[1]) - Math.round(b[1])}`;
  };
  for (let i = 0; i < 200; i++) seen.add(at(artWindow({ x: i * 0.137, y: -i * 0.071, z: i % 7 / 3, zoom: 0.4 + i * 0.013 }, 390, 844, 1 / 3).screen));
  assertEquals(seen.size, 1);
});

Deno.test("definition: the point under a finger is the one drawn there, in px of the page", () => {
  for (const zoom of [0.3, 0.77, 1, 2.3]) {
    const view = { x: 4.3, y: -1.7, z: 0.5, zoom }, win = { w: 390, h: 844 }, { screen, from, span } = artWindow(view, win.w, win.h, 0.5);
    const [x, y] = screen.at(6.5, 0.5, 0), page = [(x - from[0]) * win.w / span[0], (y - from[1]) * win.h / span[1]], wanted = toScreen(view, win, 6.5, 0.5, 0);
    assertAlmostEquals(page[0], wanted.sx, 1e-6), assertAlmostEquals(page[1], wanted.sy, 1e-6);
    // the window is inside the buffer
    assert(from[0] >= 0 && from[1] >= 0 && from[0] + span[0] < screen.w && from[1] + span[1] < screen.h);
  }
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
