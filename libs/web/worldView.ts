/// <reference lib="dom" />
/**
 * Endless map canvas in world tiles: drag to pan, wheel to zoom, hover and
 * click report the world tile under the pointer. What is drawn (the blocks,
 * the overlays) is the app's: `draw(ctx, t)` in CSS pixels.
 *
 *   const view = new WorldView(canvas, { draw, onPick, onHover, onMove, onZoom });
 *   view.setView(cx, cy, ppt);   // centre in world tiles, CSS pixels per tile
 *
 * Styles: lib/css/mapView.css (.map-wrap around the canvas).
 */

export interface WorldTransform {
  /** CSS pixels per world tile. */
  ppt: number;
  /** Canvas size in CSS pixels. */
  w: number;
  h: number;
  /** World coordinate -> canvas CSS pixel, and back. */
  sx(wx: number): number;
  sy(wy: number): number;
  wx(px: number): number;
  wy(py: number): number;
}

export interface WorldViewHooks {
  draw(ctx: CanvasRenderingContext2D, t: WorldTransform): void;
  /** A click (not a drag) on world tile (x, y). */
  onPick?(x: number, y: number): void;
  /** World tile under the pointer, null when it leaves the canvas. */
  onHover?(tile: { x: number; y: number } | null): void;
  /** The centre moved (drag) or the canvas was resized. */
  onMove?(): void;
  /** One wheel notch (or − / + button): -1 zooms out, 1 in, around canvas point (px, py). */
  onZoom?(dir: -1 | 1, px: number, py: number): void;
}

export class WorldView {
  private readonly ctx: CanvasRenderingContext2D;
  /** Centre of the canvas in world tiles, CSS pixels per tile. */
  private cx = 0;
  private cy = 0;
  private ppt = 1;
  private hoverTile: { x: number; y: number } | null = null;
  private drag: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null;
  private wheelAcc = 0;
  private raf = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly hooks: WorldViewHooks) {
    this.ctx = canvas.getContext("2d")!;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement!);
    this.bindPointer();
  }

  get centre(): { x: number; y: number } {
    return { x: this.cx, y: this.cy };
  }

  get transform(): WorldTransform {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const { cx, cy, ppt } = this;
    return {
      ppt,
      w,
      h,
      sx: (x) => (x - cx) * ppt + w / 2,
      sy: (y) => (y - cy) * ppt + h / 2,
      wx: (px) => cx + (px - w / 2) / ppt,
      wy: (py) => cy + (py - h / 2) / ppt,
    };
  }

  setView(cx: number, cy: number, ppt: number): void {
    this.cx = cx;
    this.cy = cy;
    this.ppt = ppt;
    this.requestDraw();
  }

  /** New scale, keeping the world point under canvas point (px, py) in place. */
  zoomTo(ppt: number, px = this.canvas.clientWidth / 2, py = this.canvas.clientHeight / 2): void {
    const t = this.transform;
    const ax = t.wx(px), ay = t.wy(py);
    this.ppt = ppt;
    this.cx = ax - (px - t.w / 2) / ppt;
    this.cy = ay - (py - t.h / 2) / ppt;
    this.requestDraw();
  }

  /** − and + buttons, and a middle button. */
  bindZoomButtons(zoomOut: HTMLElement, middle: HTMLElement, zoomIn: HTMLElement, onMiddle: () => void): void {
    const at = () => [this.canvas.clientWidth / 2, this.canvas.clientHeight / 2] as const;
    zoomOut.addEventListener("click", () => this.hooks.onZoom?.(-1, ...at()));
    middle.addEventListener("click", onMiddle);
    zoomIn.addEventListener("click", () => this.hooks.onZoom?.(1, ...at()));
  }

  requestDraw(): void {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.draw();
    });
  }

  private resize(): void {
    const parent = this.canvas.parentElement!;
    const dpr = devicePixelRatio || 1;
    const w = parent.clientWidth, h = parent.clientHeight;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.hooks.onMove?.();
    this.draw();
  }

  private tileAt(ev: { offsetX: number; offsetY: number }): { x: number; y: number } {
    const t = this.transform;
    return { x: Math.floor(t.wx(ev.offsetX)), y: Math.floor(t.wy(ev.offsetY)) };
  }

  private setHover(t: { x: number; y: number } | null): void {
    const same = t === this.hoverTile || (t && this.hoverTile && t.x === this.hoverTile.x && t.y === this.hoverTile.y);
    if (same) return;
    this.hoverTile = t;
    this.hooks.onHover?.(t);
    this.requestDraw();
  }

  private bindPointer(): void {
    const c = this.canvas;
    c.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      c.setPointerCapture(ev.pointerId);
      this.drag = { x: ev.offsetX, y: ev.offsetY, cx: this.cx, cy: this.cy, moved: false };
    });
    c.addEventListener("pointermove", (ev) => {
      const d = this.drag;
      if (d) {
        const dx = ev.offsetX - d.x, dy = ev.offsetY - d.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
        if (d.moved) {
          this.cx = d.cx - dx / this.ppt;
          this.cy = d.cy - dy / this.ppt;
          c.classList.add("is-panning");
          this.hooks.onMove?.();
          this.requestDraw();
          return;
        }
      }
      this.setHover(this.tileAt(ev));
    });
    c.addEventListener("pointerup", (ev) => {
      const d = this.drag;
      this.drag = null;
      c.classList.remove("is-panning");
      if (d && !d.moved) {
        const t = this.tileAt(ev);
        this.hooks.onPick?.(t.x, t.y);
      }
    });
    c.addEventListener("pointerleave", () => this.setHover(null));
    c.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      // Lines and pages count as whole notches; pixels (trackpads) add up.
      const dy = ev.deltaMode === 0 ? ev.deltaY : Math.sign(ev.deltaY) * 100;
      this.wheelAcc += dy;
      if (Math.abs(this.wheelAcc) < 60) return;
      const dir = this.wheelAcc > 0 ? -1 : 1;
      this.wheelAcc = 0;
      this.hooks.onZoom?.(dir, ev.offsetX, ev.offsetY);
    }, { passive: false });
  }

  draw(): void {
    const { ctx, canvas } = this;
    const dpr = devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    this.hooks.draw(ctx, this.transform);
    ctx.restore();
  }
}
