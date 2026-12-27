/**
 * A cell made smaller for pixel art: each block of `n` x `n` px of the sheet gives one px. Its alpha is 0 or 255 (a
 * cell meant to be seen through keeps its own), its colour is that of the group of px that leads in the block, lit
 * windows and lamps kept, a little more contrasted and saturated. Pure, on RGBA bytes.
 * Also where a cell is cut and where it stands in a reduced sheet, shared by the scene and the site that makes these.
 */
import { cellAnchor, type CellShape } from "@iso-engine/iso/cell.ts";
import type { TypeAssetGroupConfig, TypeAssetImageConfig } from "@iso-engine/asset/sheetConfig.ts";
import { assetCellSize } from "@iso-engine/asset/sheetConfig.ts";

/** Side of a square of the alpha map of a sheet (the outline), sheet px. */
export const STEP = 8;

/**
 * Where the ground is in a cell, as the sheet tools write it: an IMAGE's anchor is the middle of its whole footprint
 * (singleSheet.ts); a GROUP's is the front corner of one tile, whose middle is half a tile higher (isoLife/sheet.ts).
 */
export function shapeOf(g: TypeAssetGroupConfig, image: TypeAssetImageConfig): CellShape {
  const { w: cw, h: ch } = assetCellSize(g);
  const centre = image.anchor ?? (g.anchor && [g.anchor[0], g.anchor[1] - 32] as [number, number]);
  return centre ? { cw, ch, centre } : { cw, ch };
}

/** How solid each STEP x STEP px of a sheet is, `w` squares a row. */
export interface Solid {
  w: number;
  alpha: Uint8Array;
}

/**
 * The part of a cell to cut, from its sheet's alpha map: `held` (what is not empty, and one square more), drawn at
 * (dx, dy) of a picture of w x h px, which is `box` of the cell: whole blocks of `unit` px.
 */
export function cutBox(shape: CellShape, solid: Solid, col: number, row: number, unit: number, art: boolean) {
  const { cw, ch } = shape, cols = Math.ceil(cw / STEP), rows = Math.ceil(ch / STEP);
  const alphas = new Uint8Array(cols * rows), fromX = Math.floor(col * cw / STEP), fromY = Math.floor(row * ch / STEP);
  let x0 = cols, y0 = rows, x1 = 0, y1 = 0;
  for (let i = 0; i < alphas.length; i++) {
    alphas[i] = solid.alpha[(fromY + Math.floor(i / cols)) * solid.w + fromX + i % cols] ?? 0;
    if (!alphas[i]) continue;
    const x = i % cols, y = (i - x) / cols;
    x0 = Math.min(x0, x), x1 = Math.max(x1, x + 1), y0 = Math.min(y0, y), y1 = Math.max(y1, y + 1);
  }
  const pad = (v: number, max: number) => Math.max(0, Math.min(max, v * STEP));
  const held = x1 > x0 ? { x0: pad(x0 - 1, cw), y0: pad(y0 - 1, ch), x1: pad(x1 + 1, cw), y1: pad(y1 + 1, ch) } : { x0: 0, y0: 0, x1: 1, y1: 1 };
  // made smaller: a whole number of px of the copy, outwards (the px added are empty)
  const iw = held.x1 - held.x0, ih = held.y1 - held.y0;
  // pixel art: the blocks start from the anchor, so the pieces of one building meet exactly
  const [ax, ay] = cellAnchor(shape, 1, 1), before = (v: number, a: number) => art ? (((v - a) % unit) + unit) % unit : 0;
  const dx = before(held.x0, ax), dy = before(held.y0, ay);
  const w = Math.ceil((iw + dx) / unit) * unit, h = Math.ceil((ih + dy) / unit) * unit;
  return { alphas, cols, held, iw, ih, dx, dy, w, h, box: { x0: held.x0 - dx, y0: held.y0 - dy, x1: held.x0 - dx + w, y1: held.y0 - dy + h } };
}

/**
 * A cell in a sheet made `n` times smaller: it takes w x h px there, at (col * w, row * h), and its first px starts
 * (px, py) sheet px before the cell, so the blocks are those counted from the anchor.
 */
export function reducedCell(shape: CellShape, n: number) {
  const [ax, ay] = cellAnchor(shape, 1, 1), pad = (a: number) => ((-a % n) + n) % n;
  return { w: Math.ceil((shape.cw + n - 1) / n), h: Math.ceil((shape.ch + n - 1) / n), px: pad(ax), py: pad(ay) };
}

const CONTRAST = 1.06, SATURATION = 1.1;
/** A lit px of a window or a lamp; it is kept when it holds this part of its block. */
const LIT = 185, LIT_PART = 0.22;

/**
 * Part of a block that must be covered to give a px: under one half, or pieces side by side would leave a gap. Lower for
 * the largest blocks, whose tile step is not a whole number of px.
 */
const cover = (n: number): number => n > 4 ? 0.34 : 0.4;

const luma = (r: number, g: number, b: number): number => 0.299 * r + 0.587 * g + 0.114 * b;

/** Is the cell meant to be seen through (glow, smoke, shadow)? More of it is half there than wholly. */
export function seenThrough(rgba: Uint8Array | Uint8ClampedArray): boolean {
  let half = 0, whole = 0;
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] >= 230) whole++;
    else if (rgba[i] > 12) half++;
  }
  return half > whole;
}

/** `width` and `height` are whole numbers of blocks. */
export function reduceCell(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number, n: number, toned = true): { data: Uint8ClampedArray<ArrayBuffer>; width: number; height: number } {
  const w = width / n, h = height / n, data = new Uint8ClampedArray(w * h * 4), soft = seenThrough(rgba), least = cover(n);
  const at: number[] = [], lumas: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      at.length = lumas.length = 0;
      let alpha = 0, mean = 0;
      for (let j = y * n; j < (y + 1) * n; j++) {
        for (let i = x * n; i < (x + 1) * n; i++) {
          const k = (j * width + i) * 4, a = rgba[k + 3];
          alpha += a;
          if (a < (soft ? 1 : 128)) continue;
          const l = luma(rgba[k], rgba[k + 1], rgba[k + 2]);
          at.push(k), lumas.push(l), mean += l;
        }
      }
      const part = alpha / (n * n * 255);
      if (!at.length || (!soft && part < least)) continue;
      mean /= at.length;
      // two groups, darker and lighter than the mean: the larger leads, so edges stay sharp
      let light = 0, lit = 0;
      for (const l of lumas) {
        if (l > mean) light++;
        if (l > LIT) lit++;
      }
      const lamp = lit >= at.length * LIT_PART && mean < LIT - 40, up = light * 2 > at.length;
      let r = 0, g = 0, b = 0, sum = 0;
      for (let p = 0; p < at.length; p++) {
        if (lamp ? lumas[p] <= LIT : (lumas[p] > mean) !== up) continue;
        const k = at[p], a = rgba[k + 3];
        r += rgba[k] * a, g += rgba[k + 1] * a, b += rgba[k + 2] * a, sum += a;
      }
      r /= sum, g /= sum, b /= sum;
      const grey = luma(r, g, b), o = (y * w + x) * 4;
      // a cell made smaller a second time has its tones already
      const tone = (v: number) => toned ? (grey + (v - grey) * SATURATION - 128) * CONTRAST + 128 : v;
      data[o] = tone(r), data[o + 1] = tone(g), data[o + 2] = tone(b);
      data[o + 3] = soft ? part * 255 : 255;
    }
  }
  return { data, width: w, height: h };
}
