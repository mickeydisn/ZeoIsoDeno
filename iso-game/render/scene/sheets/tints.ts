/** Cells mixed with a colour (selected, refused): made once, the last ones kept. */
import type { Cell } from "./sheets.ts";

const KEPT = 80;

export class Tints {
  private made = new Map<string, Cell>();
  private ids = new WeakMap<Cell, number>();
  private last = 0;

  /** `strength` 1: the plain shape in this colour. */
  of(cell: Cell, color: string, strength = 0.5): Cell {
    let id = this.ids.get(cell);
    if (!id) this.ids.set(cell, id = ++this.last);
    const key = `${id}${color}${strength}`, known = this.made.get(key);
    if (known) return known;
    const { cw, ch } = cell.shape, { x0, y0, x1, y1 } = cell.box, s = cell.scale ?? 1;
    // a cell kept smaller may start before its own cell (the blocks of pixel art): the copy holds its box only
    const ox = cell.scale ? x0 : 0, oy = cell.scale ? y0 : 0;
    const w = Math.ceil((cell.scale ? x1 - x0 : Math.max(cw, x1)) * s - 1e-6), h = Math.ceil((cell.scale ? y1 - y0 : Math.max(ch, y1)) * s - 1e-6), canvas = new OffscreenCanvas(w, h), ctx = canvas.getContext("2d")!;
    ctx.drawImage(cell.image, (cell.sx + x0) * s, (cell.sy + y0) * s, (x1 - x0) * s, (y1 - y0) * s, (x0 - ox) * s, (y0 - oy) * s, (x1 - x0) * s, (y1 - y0) * s);
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = strength;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    const tinted: Cell = { ...cell, image: canvas, sx: -ox, sy: -oy };
    if (this.made.size >= KEPT) this.made.delete(this.made.keys().next().value!);
    this.made.set(key, tinted);
    return tinted;
  }
}
