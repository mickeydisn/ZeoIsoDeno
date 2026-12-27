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
    const w = Math.ceil(Math.max(cw, x1) * s), h = Math.ceil(Math.max(ch, y1) * s), canvas = new OffscreenCanvas(w, h), ctx = canvas.getContext("2d")!;
    ctx.drawImage(cell.image, (cell.sx + x0) * s, (cell.sy + y0) * s, (x1 - x0) * s, (y1 - y0) * s, x0 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s);
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = strength;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    const tinted: Cell = { ...cell, image: canvas, sx: 0, sy: 0 };
    if (this.made.size >= KEPT) this.made.delete(this.made.keys().next().value!);
    this.made.set(key, tinted);
    return tinted;
  }
}
