/**
 * The cells drawn these days, side by side on ONE canvas, at the size of the zoom. Drawing thousands of pictures from a
 * dozen sheets in turn costs three to five times more than from a single one (measured: 13 pictures a second against 70).
 */
import type { Cell } from "./sheets.ts";

const SIDE = 4096;
/** A free px around each cell: smoothing reads the neighbour. */
const GAP = 1;
/** The sizes kept, part of the sheet's. */
const LEVELS = [0.25, 0.5, 1];
/** Seconds after which the canvas of a size no longer used is let go. */
const IDLE = 15;

export interface Slot {
  x: number;
  y: number;
}

class Page {
  readonly canvas = new OffscreenCanvas(SIDE, SIDE);
  readonly ctx = this.canvas.getContext("2d")!;
  slots = new Map<Cell, Slot>();
  used = 0;
  full = false;
  private x = 0;
  private y = 0;
  private row = 0;

  constructor(readonly level: number) {
    this.ctx.imageSmoothingQuality = "medium";
  }

  clear(): void {
    this.ctx.clearRect(0, 0, SIDE, SIDE);
    this.slots.clear();
    this.x = this.y = this.row = 0;
    this.full = false;
  }

  /** Cells come in rows as high as their highest. */
  add(cell: Cell): Slot | null {
    const { x0, y0, x1, y1 } = cell.box, w = Math.ceil((x1 - x0) * this.level) + 2 * GAP, h = Math.ceil((y1 - y0) * this.level) + 2 * GAP;
    if (this.x + w > SIDE) this.x = 0, this.y += this.row, this.row = 0;
    if (w > SIDE || this.y + h > SIDE) {
      this.full = true;
      return null;
    }
    const slot = { x: this.x + GAP, y: this.y + GAP };
    const small = cell.half && this.level <= 0.5, k = small ? 0.5 : 1;
    this.ctx.drawImage(small ? cell.half! : cell.image, (cell.sx + x0) * k, (cell.sy + y0) * k, (x1 - x0) * k, (y1 - y0) * k, slot.x, slot.y, (x1 - x0) * this.level, (y1 - y0) * this.level);
    this.x += w;
    this.row = Math.max(this.row, h);
    this.slots.set(cell, slot);
    return slot;
  }
}

export class Atlas {
  private pages = new Map<number, Page>();
  private page: Page | null = null;
  private clearedAt = -Infinity;

  /** Before the pictures of a frame are chosen. `q`: device px for one px of a sheet. */
  begin(q: number, now: number): void {
    const level = LEVELS.find((l) => l >= q * 0.95) ?? 1;
    let page = this.pages.get(level);
    if (!page) this.pages.set(level, page = new Page(level));
    // full: start again with what is seen now, unless what is seen is already too much for it
    if (page.full && now - this.clearedAt > 3000) page.clear(), this.clearedAt = now;
    page.used = now;
    for (const [l, p] of this.pages) if (now - p.used > IDLE * 1000) this.pages.delete(l);
    this.page = page;
  }

  get level(): number {
    return this.page!.level;
  }
  get canvas(): OffscreenCanvas {
    return this.page!.canvas;
  }
  get bytes(): number {
    return this.pages.size * SIDE * SIDE * 4;
  }

  /** Where the box of the cell is; null: no room, draw it from its sheet. */
  slot(cell: Cell): Slot | null {
    const page = this.page!;
    return page.slots.get(cell) ?? (page.full ? null : page.add(cell));
  }
}
