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
    const { cw, ch } = cell.shape, canvas = new OffscreenCanvas(cw, ch), ctx = canvas.getContext("2d")!;
    ctx.drawImage(cell.image, cell.sx, cell.sy, cw, ch, 0, 0, cw, ch);
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = strength;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, cw, ch);
    const tinted: Cell = { ...cell, image: canvas, half: undefined, sx: 0, sy: 0 };
    if (this.made.size >= KEPT) this.made.delete(this.made.keys().next().value!);
    this.made.set(key, tinted);
    return tinted;
  }
}
