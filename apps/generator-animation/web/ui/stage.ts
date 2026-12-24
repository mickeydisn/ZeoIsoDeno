/// <reference lib="dom" />
/**
 * The stage: the sheet canvas (result, original or parts) under an overlay
 * (cell grid, body boxes and the selected part's band), the pointer on it,
 * and the animated preview of each direction above it.
 */
import { animStrip, AnimTicker, type AnimSettings } from "../../../../libs/web/anim/animPreview.ts";
import type { Segmentation, Variant } from "../types.ts";
import { partHex } from "./sidebar.ts";

export interface PointerInfo {
  x: number;
  y: number;
  shift: boolean;
  alt: boolean;
}

export interface StageHandlers {
  hover(p: PointerInfo | null): void;
  click(p: PointerInfo): void;
}

export class Stage {
  readonly sheet: HTMLCanvasElement;
  private readonly overlay: HTMLCanvasElement;
  private readonly ticker: AnimTicker;
  private width = 0;
  private height = 0;

  constructor(
    private readonly shot: HTMLElement,
    private readonly animBox: HTMLElement,
    private readonly anim: AnimSettings,
    on: StageHandlers,
  ) {
    this.sheet = shot.querySelector<HTMLCanvasElement>("#sheet")!;
    this.overlay = shot.querySelector<HTMLCanvasElement>("#overlay")!;
    this.ticker = new AnimTicker(anim);
    const at = (ev: MouseEvent): PointerInfo | null => {
      const r = this.overlay.getBoundingClientRect();
      if (!r.width || !this.width) return null;
      const x = Math.floor(((ev.clientX - r.left) / r.width) * this.width);
      const y = Math.floor(((ev.clientY - r.top) / r.height) * this.height);
      if (x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
      return { x, y, shift: ev.shiftKey, alt: ev.altKey };
    };
    this.overlay.addEventListener("pointermove", (ev) => on.hover(at(ev)));
    this.overlay.addEventListener("pointerleave", () => on.hover(null));
    this.overlay.addEventListener("click", (ev) => {
      const p = at(ev);
      if (p) on.click(p);
    });
  }

  /** Sizes the canvases for a sheet of `w` x `h`. */
  setSize(w: number, h: number): void {
    if (w === this.width && h === this.height) return;
    this.width = w, this.height = h;
    for (const c of [this.sheet, this.overlay]) c.width = w, c.height = h;
    this.shot.style.setProperty("--pxw", String(w));
    this.shot.style.setProperty("--pxh", String(h));
    this.shot.hidden = false;
  }

  /** Shows `pixels` (RGBA of the sheet's size) and redraws the animation. */
  show(pixels: Uint8ClampedArray): void {
    const g = this.sheet.getContext("2d")!;
    g.putImageData(new ImageData(new Uint8ClampedArray(pixels), this.width, this.height), 0, 0);
    this.ticker.invalidate();
  }

  setPicking(on: boolean): void {
    this.overlay.classList.toggle("picking", on);
  }

  /** Cell grid, body boxes, and the band of part `selected` in each cell. */
  drawOverlay(seg: Segmentation | null, v: Variant, selected: number, grid: boolean, bands: boolean): void {
    const g = this.overlay.getContext("2d")!;
    g.clearRect(0, 0, this.width, this.height);
    if (!seg) return;
    g.lineWidth = 1;
    if (grid) {
      g.strokeStyle = "rgba(243, 239, 228, .16)";
      g.beginPath();
      for (let x = seg.cellW; x < this.width; x += seg.cellW) g.moveTo(x + 0.5, 0), g.lineTo(x + 0.5, this.height);
      for (let y = seg.cellH; y < this.height; y += seg.cellH) g.moveTo(0, y + 0.5), g.lineTo(this.width, y + 0.5);
      g.stroke();
      g.fillStyle = "rgba(226, 165, 58, .8)";
      g.font = "600 11px ui-monospace, Menlo, monospace";
      for (const c of seg.cells) if (c.col === 0) g.fillText(c.dir, c.x + 5, c.y + 14);
    }
    if (!bands) return;
    const part = v.parts[selected];
    const colour = part ? partHex(selected) : "#fff";
    for (const c of seg.cells) {
      if (!c.box) continue;
      const { top, bottom, left, right } = c.box;
      g.strokeStyle = "rgba(243, 239, 228, .45)";
      g.setLineDash([3, 3]);
      g.strokeRect(c.x + left + 0.5, c.y + top + 0.5, right - left - 1, bottom - top - 1);
      g.setLineDash([]);
      if (!part || (part.rule.dirs.length && !part.rule.dirs.includes(c.dir))) continue;
      const span = bottom - top;
      const y0 = c.y + top + part.rule.band[0] * span, y1 = c.y + top + part.rule.band[1] * span;
      g.fillStyle = colour + "22";
      g.fillRect(c.x + 2, Math.max(c.y, y0), seg.cellW - 4, Math.min(c.y + seg.cellH, y1) - Math.max(c.y, y0));
      g.strokeStyle = colour;
      g.beginPath();
      for (const y of [y0, y1]) {
        if (y < c.y || y > c.y + seg.cellH) continue;
        g.moveTo(c.x + 2, Math.round(y) + 0.5), g.lineTo(c.x + seg.cellW - 2, Math.round(y) + 0.5);
      }
      g.stroke();
    }
  }

  /** The animated preview of each direction (when the preview plays), read from the sheet canvas. */
  buildAnim(cellW: number, cellH: number, rows: number, cols: number): void {
    this.ticker.clear();
    if (!this.anim.play || !this.width) {
      this.animBox.replaceChildren();
      return;
    }
    const strip = animStrip(this.ticker, this.anim, cellW, cellH, (dir, frame) => {
      if (dir >= rows) return null;
      return { image: this.sheet, sx: (frame % cols) * cellW, sy: dir * cellH, sw: cellW, sh: cellH };
    });
    this.animBox.replaceChildren(strip);
  }

  invalidateAnim(): void {
    this.ticker.invalidate();
  }
}
