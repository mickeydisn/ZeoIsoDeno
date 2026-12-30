/** The display modes of the demonstrator: what each offers, the lighter cells, the pixel-art colours. */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { SceneSheets } from "@iso-game/render/scene/sheets.ts";
import { PALETTE, paletteIndex, paletteTable, snapColours, toOklab } from "@iso-engine/asset/pixelPalette.ts";
import { reduceCell } from "@iso-engine/asset/pixelCells.ts";
import { artWindow, fineWindow, type SceneScreen } from "@iso-game/render/scene/screen.ts";
import { toScreen } from "@iso-engine/iso/view.ts";
import { TONES } from "@iso-engine/asset/isoLife/ground.ts";
import { canvasRatio, DEFINITIONS, definitionOf, finerThan, isArt, isSeen, zoomSteps } from "@iso-game/page/definition.ts";
import { assetSrcPath, reducedSrcPath, type TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { decodePng } from "@iso-engine/raster/png.ts";
import { cellsOf, reducedFile, solidMap } from "../reduce.ts";

Deno.test("definition: five modes; on a screen of one px per point only the fine one adds nothing", () => {
  assertEquals(DEFINITIONS.map((d) => [d.id, d.ratio, d.scale, d.palette]), [["mini", 1 / 3, 1 / 6, true], ["extra", 0.5, 0.25, true], ["light", 0.5, 0.5, false], ["middle", 1, 1, false], ["fine", 2, 1, false]]);
  assertEquals(definitionOf(null).id, "fine");
  assertEquals(DEFINITIONS.filter((d) => isSeen(d, 1)).map((d) => d.id), ["mini", "extra", "light", "middle"]);
  assert(DEFINITIONS.every((d) => isSeen(d, 3)));
  // pixel art: the canvas of the page is small too, on a fine screen as on another; the others are as fine as the screen, for the land to slide
  assertEquals([1, 2, 3].map((screen) => DEFINITIONS.map((d) => canvasRatio(d, screen))), [[1, 1, 1, 1, 1], [1, 1.5, 2, 2, 2], [1, 1.5, 1.5, 2, 2]]);
  assertEquals([1, 2, 3].map((screen) => DEFINITIONS.map((d) => finerThan(d, screen))), [[1, 1, 2, 1, 1], [1, 1, 4, 2, 1], [1, 1, 3, 2, 1]]);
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

Deno.test("definition: a coarse picture slides by px of the screen, its pieces on whole px of its own", () => {
  for (let i = 0; i < 100; i++) {
    const view = { x: i * 0.119, y: i * 0.119, z: 0, zoom: 1 }, { screen, from, span } = fineWindow(view, 800, 600, 0.5, 4), o = toScreen(view, { w: 800, h: 600 }, 0, 0, 0);
    assertEquals([screen.ox % 1, screen.oy % 1, span[0], span[1], screen.zoom, screen.sight], [0, 0, 400, 300, 0.5, 0.5]);
    assertAlmostEquals((screen.oy - from[1]) / 0.5, o.sy, 0.26);
    assert(from.every((v, k) => v >= 0 && v + span[k] <= [screen.w, screen.h][k]), "the window is inside the buffer");
  }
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
  assertEquals([PALETTE.length, new Set(PALETTE).size], [133, 133]);
  for (const tones of [TONES.grass, TONES.dirt, TONES.sand, TONES.stone]) {
    // the steps of the demonstrator are of grass and earth
    const sides = tones === TONES.grass || tones === TONES.dirt ? [tones[0].map((v) => v * 0.92 | 0)] : [];
    for (const [r, g, b] of [...tones, ...sides]) {
      const at = paletteIndex(r, g, b) * 4, a = toOklab(r, g, b), p = toOklab(table[at], table[at + 1], table[at + 2]);
      assert(Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]) < 0.03, `${r} ${g} ${b}`);
    }
  }
});

/** A canvas and a picture decoder that really move px (whole px, no scaling), enough for `SceneSheets`. */
async function pictured<T>(run: () => Promise<T>): Promise<T> {
  class Picture {
    constructor(public width: number, public height: number, public data = new Uint8ClampedArray(width * height * 4)) {}
    close() {}
  }
  class Canvas {
    private held = new Picture(0, 0);
    constructor(public width: number, public height: number) {}
    private now(): Picture {
      if (this.held.width !== this.width || this.held.height !== this.height) this.held = new Picture(this.width, this.height);
      return this.held;
    }
    getContext = () => ({
      // drawImage(from, dx, dy) or (from, sx, sy, w, h, dx, dy, w, h)
      drawImage: (from: Picture | Canvas, ...at: number[]) => {
        const [sx, sy, w, h, dx, dy] = at.length === 2 ? [0, 0, from.width, from.height, ...at] : at;
        const src = from instanceof Canvas ? from.now() : from, to = this.now();
        for (let y = 0; y < Math.min(h, src.height - sy); y++) {
          const at = ((sy + y) * src.width + sx) * 4;
          to.data.set(src.data.subarray(at, at + Math.max(0, Math.min(w, src.width - sx)) * 4), ((dy + y) * to.width + dx) * 4);
        }
      },
      // a new canvas, or one just sized, is empty: `copy` sizes its bench before each cell
      getImageData: () => ({ data: this.now().data }),
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (p: { data: Uint8ClampedArray }) => this.now().data.set(p.data),
    });
    transferToImageBitmap = () => {
      const made = this.now();
      this.held = new Picture(0, 0);
      return made;
    };
  }
  const g = globalThis as unknown as Record<string, unknown>, kept = [g.OffscreenCanvas, g.createImageBitmap];
  g.OffscreenCanvas = Canvas;
  g.createImageBitmap = async (file: Blob, how?: { resizeWidth: number }) => {
    const full = await decodePng(new Uint8Array(await file.arrayBuffer()));
    // the small copy `solidOf` asks for: the mean alpha of each square, as the reduced sheet was made from
    if (!how) return new Picture(full.width, full.height, full.data);
    const { w, alpha } = solidMap(full), tiny = new Picture(w, alpha.length / w);
    alpha.forEach((a, i) => tiny.data[i * 4 + 3] = a);
    return tiny;
  };
  try {
    return await run();
  } finally {
    [g.OffscreenCanvas, g.createImageBitmap] = kept;
  }
}

const ROOT = new URL("../../../", import.meta.url).pathname;

Deno.test("definition: a cell taken from a reduced sheet is the one made from the full sheet; without it, the full one", async () => {
  // a cell of a quarter, and a tall one standing on its own anchor
  for (const [name, label] of [["3d-craft1_base", "3d-craft1_base_wall_0_0"], ["Single_immeuble_coin", "bld_immeuble_coin"]]) {
    const group = JSON.parse(await Deno.readTextFile(`${ROOT}iso-config/asset-manager/${name}.json`)) as TypeAssetGroupConfig;
    const full = await Deno.readFile(`${ROOT}${assetSrcPath(group.src)}`), cells = cellsOf([group]).get(group.src)!;
    for (const n of [4, 6]) {
      const small = await reducedFile(await decodePng(full), cells, n);
      const cut = async (reduced: number[] | undefined, there: boolean) => {
        const asked: string[] = [], fetched = globalThis.fetch;
        globalThis.fetch = (url) => {
          asked.push(String(url));
          const file = String(url).includes("asset-reduced") ? (there ? small : null) : full;
          return Promise.resolve(file ? new Response(file as Uint8Array<ArrayBuffer>) : new Response("", { status: 404 }));
        };
        try {
          return await pictured(async () => {
            let outline: unknown;
            const sheets = new SceneSheets("", { loaded: () => {}, missing: () => {}, outline: (_l, _d, o) => outline = o }, 1 / n);
            sheets.learn([{ ...group, images: group.images.map((i) => ({ ...i, reduced })) }]);
            if (reduced && there) {
              // too many to cut ahead: the sheet is only opened, and the cell is there at once when it is drawn
              await sheets.bringAll([`${label}_NE`, ...Array.from({ length: 2000 }, (_, i) => `none${i}_NE`)], () => {});
              assertEquals([sheets.cellBytes, sheets.count, !!sheets.cell(label, "NE")], [0, 1, true]);
            }
            sheets.cell(label, "NE");
            for (let i = 0; i < 500 && !sheets.cell(label, "NE"); i++) await new Promise((r) => setTimeout(r, 10));
            const { image, sx, sy, box, shape, scale } = sheets.cell(label, "NE")!;
            // its px, wherever its picture holds them: alone, or in the whole reduced sheet
            const whole = image as unknown as ImageData, [x0, y0, width, height] = [sx + box.x0, sy + box.y0, box.x1 - box.x0, box.y1 - box.y0].map((v) => Math.round(v * scale!));
            const data = new Uint8ClampedArray(width * height * 4);
            for (let y = 0; y < height; y++) data.set(whole.data.subarray(((y0 + y) * whole.width + x0) * 4, ((y0 + y) * whole.width + x0 + width) * 4), y * width * 4);
            return { cell: { width, height, data, box, shape, scale, outline }, asked };
          });
        } finally {
          globalThis.fetch = fetched;
        }
      };
      const before = await cut(undefined, false), after = await cut([4, 6], true), lost = await cut([4, 6], false);
      assert(before.cell.data.some((v) => v), label);
      assertEquals(after.cell, before.cell);
      assertEquals(lost.cell, before.cell);
      assertEquals([before.asked.length, after.asked, lost.asked.length], [1, [`/${reducedSrcPath(group.src, n)}`], 2]);
    }
  }
});

Deno.test("definition: at the zooms of a phone, the pictures keep one size, enlarged 1, 2 or 3 times", () => {
  for (const d of DEFINITIONS.filter(isArt)) {
    // px of the page for one of the art
    assertEquals(zoomSteps(d).map((zoom) => Math.round(zoom / (d.scale * 2) * 1e6) / 1e6), [1, 2, 3], d.id);
  }
});

Deno.test("definition: the px of a published sheet take the colours of the palette, and keep how solid they are", () => {
  const px = new Uint8Array([12, 200, 90, 255, 250, 10, 10, 120, 5, 6, 7, 0]);
  snapColours(px);
  for (const i of [0, 4]) assert(PALETTE.includes(px[i] << 16 | px[i + 1] << 8 | px[i + 2]));
  assertEquals([px[3], px[7], ...px.subarray(8)], [255, 120, 5, 6, 7, 0]);
});
