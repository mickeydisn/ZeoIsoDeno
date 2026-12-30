/** Draws a sheet picture on the ground, from the atlas of its own small cells. */
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { Atlas } from "./atlas.ts";
import type { SceneSheets } from "./sheets.ts";

export class LabelPainter {
  /** The pieces of the ground pictures, side by side. */
  private pieces = new Atlas(Infinity);

  constructor(private sheets: SceneSheets) {
    this.pieces.scale = sheets.scale;
  }

  get bytes(): number {
    return this.pieces.bytes;
  }

  /** A picture is about to be painted at `q` device px for one of a sheet. */
  begin(q: number): void {
    this.pieces.begin(q, performance.now());
  }

  /** No ground was painted for a while: its pieces are let go. */
  tidy(): void {
    this.pieces.tidy(performance.now());
  }

  /** As `PaintLabel` (squarePainter.ts). */
  paint(ctx: OffscreenCanvasRenderingContext2D, name: string, px: number, py: number): boolean {
    let cell = this.sheets.named(name);
    if (!cell) return false;
    // the px asked of the ground: halved cells for a halved picture
    const q = this.sheets.art ? ctx.getTransform().a : 0;
    if (q) cell = this.sheets.halved(cell, Math.max(1, Math.round(this.sheets.scale * SHEET_SCALE / q)));
    if (this.sheets.scale < 1) ctx.imageSmoothingEnabled = false;
    const [ax, ay] = cellAnchor(cell.shape, 1, 1), { x0, y0, x1, y1 } = cell.box, w = x1 - x0, h = y1 - y0;
    const s = cell.scale ?? 1, slot = cell.shared ? null : this.pieces.slot(cell), k = slot?.level ?? s;
    let x = px + (x0 - ax) / SHEET_SCALE, y = py + (y0 - ay) / SHEET_SCALE;
    if (q) x = Math.round(x * q) / q, y = Math.round(y * q) / q;
    if (slot) ctx.drawImage(slot.canvas, slot.x, slot.y, w * k, h * k, x, y, w / SHEET_SCALE, h / SHEET_SCALE);
    else ctx.drawImage(cell.image, (cell.sx + x0) * s, (cell.sy + y0) * s, w * s, h * s, x, y, w / SHEET_SCALE, h / SHEET_SCALE);
    return true;
  }
}
