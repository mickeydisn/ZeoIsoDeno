/**
 * The cells drawn these days, side by side on a few canvases, at the size of the zoom. Drawing thousands of pictures from
 * a dozen sheets in turn costs two or three times more. Measured with 3000 drawImage per picture (1920 x 1080): twelve
 * sheets 30 pictures a second, one canvas of 2048 px 57, two of them 63, but one of 4096 px only 4: never make it larger.
 */
import { isPhone } from "@iso-engine/asset/tallSheet.ts";
import type { Cell } from "./sheets.ts";

const SIDE = 2048;
/** Canvases of one size, at most: 16 MB each; a phone has little memory. */
const PAGES = isPhone(navigator.userAgent, navigator.maxTouchPoints) ? 4 : 8;
/** A free px around each cell: smoothing reads the neighbour. */
const GAP = 1;
/** The sizes kept, part of the sheet's. */
const LEVELS = [0.25, 0.5, 1];
/** Seconds after which the canvas of a size no longer used is let go. */
const IDLE = 15;
/** Milliseconds before a full set may be made again. */
const RENEW = 4000;
/** New cells per picture: the others are drawn from their sheet meanwhile, or a change of zoom would stop the game. */
const NEW = 40;

export interface Slot {
  canvas: OffscreenCanvas;
  x: number;
  y: number;
}

class Page {
  readonly canvas = new OffscreenCanvas(SIDE, SIDE);
  readonly ctx = this.canvas.getContext("2d")!;
  private x = 0;
  private y = 0;
  private row = 0;

  constructor(readonly level: number, pixel = false) {
    this.ctx.imageSmoothingQuality = "medium";
    if (pixel) this.ctx.imageSmoothingEnabled = false;
  }

  /** Cells come in rows as high as their highest. Null: no room left. */
  add(cell: Cell): Slot | null {
    const { x0, y0, x1, y1 } = cell.box, w = Math.ceil((x1 - x0) * this.level) + 2 * GAP, h = Math.ceil((y1 - y0) * this.level) + 2 * GAP;
    if (this.x + w > SIDE) this.x = 0, this.y += this.row, this.row = 0;
    if (w > SIDE || this.y + h > SIDE) return null;
    const slot = { canvas: this.canvas, x: this.x + GAP, y: this.y + GAP };
    const s = cell.scale ?? 1;
    this.ctx.drawImage(cell.image, (cell.sx + x0) * s, (cell.sy + y0) * s, (x1 - x0) * s, (y1 - y0) * s, slot.x, slot.y, (x1 - x0) * this.level, (y1 - y0) * this.level);
    this.x += w;
    this.row = Math.max(this.row, h);
    return slot;
  }
}

/** Every cell kept at one size. */
class Shelf {
  /** Weak: a cell let go by the sheets is not kept for its copy. */
  slots = new WeakMap<Cell, Slot>();
  pages: Page[] = [];
  used = 0;
  full = false;
  constructor(readonly level: number, readonly made = 0, private pixel = false) {}

  add(cell: Cell): Slot | null {
    let slot = this.pages.at(-1)?.add(cell) ?? null;
    if (!slot && this.pages.length < PAGES) {
      const page = new Page(this.level, this.pixel);
      this.pages.push(page);
      slot = page.add(cell);
    }
    if (slot) this.slots.set(cell, slot);
    else this.full = true;
    return slot;
  }
}

export class Atlas {
  private shelves = new Map<number, Shelf>();
  private shelf = new Shelf(1);
  private added = 0;

  /** `most`: new cells per picture. */
  constructor(private most = NEW) {}

  /** Size the cells are kept at (`SceneSheets.scale`): a larger copy would show nothing more. */
  scale = 1;

  /** Before the pictures of a frame are chosen. `q`: device px for one px of a sheet. */
  begin(q: number, now: number): void {
    // with cells kept smaller: their own size (copied 1:1) and its halves
    const s = this.scale, levels = s < 1 ? [s / 4, s / 2, s, ...LEVELS.filter((l) => l > s)] : LEVELS;
    const level = Math.min(levels.find((l) => l >= q * 0.95) ?? 1, s);
    let shelf = this.shelves.get(level);
    // full: start again with what is seen now, not at each picture (what is seen may be too much for it)
    if (!shelf || (shelf.full && now - shelf.made > RENEW)) this.shelves.set(level, shelf = new Shelf(level, now, this.scale < 1 && level >= this.scale));
    shelf.used = now;
    for (const [l, s] of this.shelves) if (now - s.used > IDLE * 1000) this.shelves.delete(l);
    this.shelf = shelf;
    this.added = 0;
  }

  get level(): number {
    return this.shelf.level;
  }
  get bytes(): number {
    return [...this.shelves.values()].reduce((sum, s) => sum + s.pages.length * SIDE * SIDE * 4, 0);
  }

  /** Where the box of the cell is; null: no room, draw it from its sheet. */
  slot(cell: Cell): Slot | null {
    return this.shelf.slots.get(cell) ?? (this.shelf.full || ++this.added > this.most ? null : this.shelf.add(cell));
  }
}
