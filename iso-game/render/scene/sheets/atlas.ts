/**
 * The cells drawn these days, side by side on a few canvases, at the size of the zoom. Drawing thousands of pictures from
 * a dozen sheets in turn costs two or three times more. Measured with 3000 drawImage per picture (1920 x 1080): twelve
 * sheets 30 pictures a second, one canvas of 2048 px 57, two of them 63, but one of 4096 px only 4: never make it larger.
 */
import { isPhone } from "@iso-engine/asset/tallSheet.ts";
import type { Cell } from "./sheets.ts";

const SIDE = 2048;
/** Of a canvas of pixel art, whose cells are 16 to 36 times smaller: 4 MB. */
const ART_SIDE = 1024;
/** Canvases of one size, at most: 16 MB each; a phone has little memory. */
const PAGES = isPhone(navigator.userAgent, navigator.maxTouchPoints) ? 4 : 8;
/** A free px around each cell: smoothing reads the neighbour. */
const GAP = 1;
/** The sizes kept, part of the sheet's. */
const LEVELS = [0.125, 0.25, 0.5, 1];
/** Seconds after which the canvas of a size no longer used is let go. */
const IDLE = 5;
/** Milliseconds before a full set may be made again. */
const RENEW = 4000;
/** New cells per picture: the others are drawn from their sheet meanwhile, or a change of zoom would stop the game. */
const NEW = 40;
/** Milliseconds without a change of zoom before the cells are taken at the new size. */
const SETTLE = 120;

export interface Slot {
  canvas: OffscreenCanvas;
  x: number;
  y: number;
  /** Size of the copy, part of the sheet's. */
  level: number;
}

class Page {
  readonly canvas: OffscreenCanvas;
  readonly ctx: OffscreenCanvasRenderingContext2D;
  private x = 0;
  private y = 0;
  private row = 0;

  constructor(readonly level: number, pixel = false, private side = SIDE) {
    this.canvas = new OffscreenCanvas(side, side);
    this.ctx = this.canvas.getContext("2d")!;
    this.ctx.imageSmoothingQuality = "medium";
    if (pixel) this.ctx.imageSmoothingEnabled = false;
  }

  /** Cells come in rows as high as their highest. Null: no room left. */
  add(cell: Cell): Slot | null {
    const { x0, y0, x1, y1 } = cell.box, w = Math.ceil((x1 - x0) * this.level) + 2 * GAP, h = Math.ceil((y1 - y0) * this.level) + 2 * GAP;
    if (this.x + w > this.side) this.x = 0, this.y += this.row, this.row = 0;
    if (w > this.side || this.y + h > this.side) return null;
    const slot = { canvas: this.canvas, x: this.x + GAP, y: this.y + GAP, level: this.level };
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
  constructor(readonly level: number, readonly made = 0, private pixel = false, readonly side = SIDE) {}

  add(cell: Cell): Slot | null {
    let slot = this.pages.at(-1)?.add(cell) ?? null;
    if (!slot && this.pages.length < PAGES) {
      const page = new Page(this.level, this.pixel, this.side);
      this.pages.push(page);
      slot = page.add(cell);
    }
    if (slot) this.slots.set(cell, slot);
    else this.full = true;
    return slot;
  }

  /** Gives the pixels back now: canvases only dropped keep them until the browser cleans up. */
  free(): void {
    for (const { canvas } of this.pages) canvas.width = canvas.height = 0;
  }
}

export class Atlas {
  private shelves = new Map<number, Shelf>();
  private shelf = new Shelf(1);
  private added = 0;
  private q = 0;
  private zoomedAt = -Infinity;
  /** When the picture should be drawn again for its cells: 0 at once, Infinity: they are all as they should be. */
  due = Infinity;

  /** `most`: new cells per picture. `holds`: the size is kept while the zoom moves. */
  constructor(private most = NEW, public holds = false) {}

  /** Size the cells are kept at (`SceneSheets.scale`): a larger copy would show nothing more. */
  scale = 1;

  /** Its canvases are let go: the cells are put again as they are drawn. */
  clear(): void {
    for (const s of this.shelves.values()) s.free();
    this.shelves.clear();
    this.shelf = new Shelf(1);
  }

  /** Nothing was asked of it for a while: all is let go. */
  tidy(now: number): void {
    if (this.shelves.size && now - this.shelf.used > IDLE * 1000) this.clear();
  }

  /** Before the pictures of a frame are chosen. `q`: device px for one px of a sheet. */
  begin(q: number, now: number): void {
    // with cells kept smaller: their own size (copied 1:1) and its halves
    const s = this.scale, levels = s < 1 ? [s / 4, s / 2, s, ...LEVELS.filter((l) => l > s)] : LEVELS;
    let level = Math.min(levels.find((l) => l >= q * 0.95) ?? 1, s);
    if (this.q && q !== this.q) this.zoomedAt = now;
    this.q = q;
    this.due = Infinity;
    // while the zoom moves, the size of before stays, unless it gets more than twice too small
    if (this.holds && now - this.zoomedAt < SETTLE && level !== this.shelf.level && this.shelves.get(this.shelf.level) === this.shelf && this.shelf.level * 2 >= q) {
      level = this.shelf.level;
      this.due = this.zoomedAt + SETTLE;
    }
    let shelf = this.shelves.get(level);
    // full: start again with what is seen now, not at each picture (what is seen may be too much for it)
    if (!shelf || (shelf.full && now - shelf.made > RENEW)) shelf?.free(), this.shelves.set(level, shelf = new Shelf(level, now, this.scale < 1 && level >= this.scale, this.scale <= 0.25 ? ART_SIDE : SIDE));
    shelf.used = now;
    for (const [l, s] of this.shelves) if (now - s.used > IDLE * 1000) s.free(), this.shelves.delete(l);
    this.shelf = shelf;
    this.added = 0;
  }

  get level(): number {
    return this.shelf.level;
  }
  get bytes(): number {
    return [...this.shelves.values()].reduce((sum, s) => sum + s.pages.length * s.side * s.side * 4, 0);
  }

  /** Where the box of the cell is, at this size or another; null: nowhere, draw it from its sheet. */
  slot(cell: Cell): Slot | null {
    const here = this.shelf.slots.get(cell);
    if (here) return here;
    if (!this.shelf.full) {
      if (++this.added <= this.most) {
        const slot = this.shelf.add(cell);
        if (slot) return slot;
      } else this.due = 0;
    }
    return this.elsewhere(cell);
  }

  /** The copy of the nearest size that has it, the finer ones first. */
  private elsewhere(cell: Cell): Slot | null {
    const own = this.shelf.level, far = (l: number) => l > own ? l - own : 1 + own - l;
    let found: Slot | null = null;
    for (const shelf of this.shelves.values()) {
      const slot = shelf.slots.get(cell);
      if (slot && (!found || far(slot.level) < far(found.level))) found = slot, shelf.used = Math.max(shelf.used, this.shelf.used);
    }
    return found;
  }
}
