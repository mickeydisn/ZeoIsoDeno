/** Makes the cells from open sheets: cut to what they hold, at the size they are kept at. */
import { cellAnchor, type CellShape } from "@iso-engine/iso/cell.ts";
import { cutBox, reduceCell, reducedCell, STEP } from "@iso-engine/asset/pixelCells.ts";
import { canvasFilterStrToValue } from "@iso-engine/asset/assetFilter.ts";
import { type CellOutline, outlineOf } from "@iso-engine/iso/pick.ts";
import type { OutpostCell } from "@iso-engine/generator/voxelBuilding/places/outpostSprite.ts";
import { colorVariation } from "../../asset/assetUtils.ts";
import { drawRect, type Sheet } from "./sheetFile.ts";
import type { Label } from "./sheetLabels.ts";

/** A cell ready to be drawn. `image` holds its `box` only: the px (x, y) of the cell is at (sx + x, sy + y) of it. */
export interface Cell {
  image: CanvasImageSource;
  sx: number;
  sy: number;
  shape: CellShape;
  /** The part of the cell that holds something, sheet px. */
  box: { x0: number; y0: number; x1: number; y1: number };
  /** Px of `image` for one px of the sheet, when less than 1: `sx`, `sy` and `box` stay in sheet px. */
  scale?: number;
  /** Its whole name (`named`), kept for its light mask. */
  name?: string;
  /** `image` is its whole reduced sheet, which stays open: nothing was copied, and copying it to an atlas gains nothing. */
  shared?: boolean;
}

export class CellCutter {
  /** Where the cells are cut: in plain memory, so the whole sheet never goes to the graphics card. */
  private bench = new OffscreenCanvas(1, 1);
  private bench2d = this.bench.getContext("2d", { willReadFrequently: true })!;
  /** Where a cell is made smaller, when `scale` is under 1. */
  private small: OffscreenCanvas | null = null;
  private halves = new WeakMap<Cell, Map<number, Cell>>();

  /** `scale`: size the cells are kept at, part of the sheet's. `art`: pixel art. */
  constructor(private scale: number, private art: boolean) {}

  /** See SceneSheets.halved. */
  halved(cell: Cell, n: number, may: boolean): Cell | null {
    if (n <= 1) return cell;
    let known = this.halves.get(cell);
    if (!known) this.halves.set(cell, known = new Map());
    let small = known.get(n);
    if (small) return small;
    if (!may) return null;
    const s = cell.scale ?? 1, { box } = cell, [ax, ay] = cellAnchor(cell.shape, 1, 1);
    const w = Math.round((box.x1 - box.x0) * s), h = Math.round((box.y1 - box.y0) * s);
    const before = (v: number) => ((-Math.round(v * s) % n) + n) % n, dx = before(ax - box.x0), dy = before(ay - box.y0);
    const W = Math.ceil((w + dx) / n) * n, H = Math.ceil((h + dy) / n) * n;
    const from = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true })!;
    from.drawImage(cell.image, (cell.sx + box.x0) * s, (cell.sy + box.y0) * s, w, h, dx, dy, w, h);
    const reduced = reduceCell(from.getImageData(0, 0, W, H).data, W, H, n, false);
    const out = new OffscreenCanvas(reduced.width, reduced.height), ctx = out.getContext("2d")!;
    const picture = ctx.createImageData(reduced.width, reduced.height);
    picture.data.set(reduced.data);
    ctx.putImageData(picture, 0, 0);
    const x0 = box.x0 - Math.round(dx / s), y0 = box.y0 - Math.round(dy / s);
    small = { image: out.transferToImageBitmap(), sx: -x0, sy: -y0, shape: cell.shape, box: { x0, y0, x1: x0 + Math.round(W / s), y1: y0 + Math.round(H / s) }, scale: s / n, name: cell.name };
    known.set(n, small);
    return small;
  }

  /** The cell (col, row) of an open sheet, and its outline. */
  cut(l: Label, col: number, row: number, filter: string): Cell & { outline: CellOutline } {
    const { cw, ch } = l.shape, sx = col * cw, sy = row * ch, n = l.sheet.reduced;
    const unit = this.scale < 1 ? Math.round(1 / this.scale) : 1;
    const { alphas, cols, held, iw, ih, dx, dy, w, h, box } = cutBox(l.shape, l.sheet.solid!, col, row, unit, this.art);
    // a reduced sheet holds the cell ready: it is drawn from there. A canvas for each cell stopped a phone for a second
    let taken: OffscreenCanvas | null = null;
    if (n) {
      const at = reducedCell(l.shape, n), x = col * at.w + Math.ceil(box.x0 / n), y = row * at.h + Math.ceil(box.y0 / n);
      if (!filter) return { image: l.sheet.bitmap!, sx: x * n - box.x0, sy: y * n - box.y0, shape: l.shape, box, outline: outlineOf(l.shape, STEP, cols, alphas), scale: this.scale, shared: true };
      taken = new OffscreenCanvas(w / n, h / n);
      taken.getContext("2d", { willReadFrequently: true })!.drawImage(l.sheet.bitmap!, x, y, w / n, h / n, 0, 0, w / n, h / n);
    }
    const cell: Cell & { outline: CellOutline } = {
      image: taken ?? this.copy(l.sheet, sx + held.x0, sy + held.y0, iw, ih, w, h, dx, dy),
      sx: -box.x0,
      sy: -box.y0,
      shape: l.shape,
      box,
      outline: outlineOf(l.shape, STEP, cols, alphas),
    };
    if (this.scale < 1) cell.scale = this.scale;
    if (filter && taken) {
      // the tint on the small cell itself: a few hundred px
      cell.image = colorVariation(taken, canvasFilterStrToValue(filter)) ?? taken;
    } else if (filter) {
      const own = new OffscreenCanvas(w, h);
      drawRect(l.sheet, own.getContext("2d", { willReadFrequently: true })!, sx + held.x0, sy + held.y0, iw, ih, dx, dy);
      const changed = colorVariation(own, canvasFilterStrToValue(filter));
      if (changed) cell.image = this.scale < 1 ? this.shrink(changed as OffscreenCanvas) : changed;
    }
    return cell;
  }

  /** The cell of a tile drawn as pixels, without a sheet. */
  drawn({ raster: { width, height, data }, centre }: OutpostCell): Cell {
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext("2d", { willReadFrequently: true })!.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
    return {
      image: this.scale < 1 ? this.shrink(canvas) : canvas.transferToImageBitmap(),
      sx: 0,
      sy: 0,
      shape: { cw: width, ch: height, centre },
      box: { x0: 0, y0: 0, x1: width, y1: height },
      scale: this.scale < 1 ? this.scale : undefined,
    };
  }

  /** The bench keeps the size of the last cell cut: lets it go. */
  rest(): void {
    if (this.scale < 1) this.bench.width = this.bench.height = 1;
  }

  /** The px (x, y, w, h) of the sheet as a picture of (width, height) sheet px, at the size of the cells. */
  private copy(sheet: Sheet, x: number, y: number, w: number, h: number, width: number, height: number, dx: number, dy: number): ImageBitmap {
    this.bench.width = width;
    this.bench.height = height;
    drawRect(sheet, this.bench2d, x, y, w, h, dx, dy);
    return this.scale < 1 ? this.shrink(this.bench) : this.bench.transferToImageBitmap();
  }

  /** From the whole copy at once (strip by strip would leave seams): averaged, or reduced for pixel art. */
  private shrink(from: OffscreenCanvas): ImageBitmap {
    const small = this.small ??= new OffscreenCanvas(1, 1);
    small.width = Math.round(from.width * this.scale);
    small.height = Math.round(from.height * this.scale);
    // pixel art in plain memory too: its shape is read again for the shadows, and the card would be waited for
    const ctx = small.getContext("2d", { willReadFrequently: this.art })!;
    if (this.art) {
      const { data } = from.getContext("2d")!.getImageData(0, 0, from.width, from.height);
      const picture = ctx.createImageData(small.width, small.height);
      picture.data.set(reduceCell(data, from.width, from.height, Math.round(1 / this.scale)).data);
      ctx.putImageData(picture, 0, 0);
    } else {
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(from, 0, 0, small.width, small.height);
    }
    return small.transferToImageBitmap();
  }
}
