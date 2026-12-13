/// <reference lib="dom" />
/**
 * Map canvas shared by the generator apps (City Config Editor, Map
 * Generator): an image of one pixel per tile, drag to pan, wheel to zoom,
 * double-click to fit, a hover square, a click that picks a tile, and an
 * overlay drawn over the image in screen pixels.
 *
 *   const view = new MapView(canvas, { onPick, onHover, overlay });
 *   view.setImage(w, h, (rgba) => paint(rgba));   // rgba: w * h * 4 bytes
 *
 * Styles: lib/css/mapView.css (.map-wrap around the canvas, .map-bar, .map-hover).
 */

/** Image pixel -> canvas CSS pixel (centre of the tile). */
export interface MapViewTransform {
  sx(x: number): number;
  sy(y: number): number;
  /** CSS pixels per tile. */
  scale: number;
}

export interface MapViewHooks {
  /** A click (not a drag) on tile (x, y) of the image. */
  onPick?(x: number, y: number): void;
  /** Tile under the pointer, null when it leaves the image. */
  onHover?(tile: { x: number; y: number } | null): void;
  /** Draws over the image, after it and before the hover square. */
  overlay?(ctx: CanvasRenderingContext2D, at: MapViewTransform): void;
}

export class MapView {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly off = document.createElement("canvas");
  private w = 0;
  private h = 0;
  /** CSS pixels per tile, and the tile at the canvas' top-left corner. */
  private view = { scale: 3, ox: 0, oy: 0 };
  private hoverTile: { x: number; y: number } | null = null;
  private drag: { x: number; y: number; ox: number; oy: number; moved: boolean } | null = null;
  private raf = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly hooks: MapViewHooks = {}) {
    this.ctx = canvas.getContext("2d")!;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement!);
    this.bindPointer();
  }

  get scale(): number {
    return this.view.scale;
  }

  get hover(): { x: number; y: number } | null {
    return this.hoverTile;
  }

  get hasImage(): boolean {
    return this.w > 0;
  }

  /** New pixels. The whole image is fitted in view the first time and when its size changes. */
  setImage(w: number, h: number, paint: (rgba: Uint8ClampedArray) => void): void {
    const resized = w !== this.w || h !== this.h;
    if (resized) {
      this.off.width = w;
      this.off.height = h;
    }
    const img = new ImageData(w, h);
    paint(img.data);
    this.off.getContext("2d")!.putImageData(img, 0, 0);
    this.w = w;
    this.h = h;
    if (resized) this.fit();
    else this.requestDraw();
  }

  /** Whole image in view. */
  fit(): void {
    if (!this.w) return;
    const cw = this.canvas.clientWidth || 600, ch = this.canvas.clientHeight || 400;
    const scale = Math.max(0.25, Math.min(cw / this.w, ch / this.h));
    this.view = { scale, ox: this.w / 2 - cw / scale / 2, oy: this.h / 2 - ch / scale / 2 };
    this.requestDraw();
  }

  /** Zoom by `factor` around canvas point (cx, cy) (centre by default). */
  zoomBy(factor: number, cx = this.canvas.clientWidth / 2, cy = this.canvas.clientHeight / 2): void {
    const v = this.view;
    const tx = v.ox + cx / v.scale, ty = v.oy + cy / v.scale;
    v.scale = Math.max(0.25, Math.min(40, v.scale * factor));
    v.ox = tx - cx / v.scale;
    v.oy = ty - cy / v.scale;
    this.requestDraw();
  }

  /** −, Fit and + buttons. */
  bindZoomButtons(zoomOut: HTMLElement, fit: HTMLElement, zoomIn: HTMLElement): void {
    zoomOut.addEventListener("click", () => this.zoomBy(1 / 1.5));
    fit.addEventListener("click", () => this.fit());
    zoomIn.addEventListener("click", () => this.zoomBy(1.5));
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
    this.draw();
  }

  private tileAt(ev: { offsetX: number; offsetY: number }): { x: number; y: number } {
    return { x: Math.floor(this.view.ox + ev.offsetX / this.view.scale), y: Math.floor(this.view.oy + ev.offsetY / this.view.scale) };
  }

  private inside(t: { x: number; y: number }): boolean {
    return t.x >= 0 && t.y >= 0 && t.x < this.w && t.y < this.h;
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
      this.drag = { x: ev.offsetX, y: ev.offsetY, ox: this.view.ox, oy: this.view.oy, moved: false };
    });
    c.addEventListener("pointermove", (ev) => {
      const d = this.drag;
      if (d) {
        const dx = ev.offsetX - d.x, dy = ev.offsetY - d.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
        if (d.moved) {
          this.view.ox = d.ox - dx / this.view.scale;
          this.view.oy = d.oy - dy / this.view.scale;
          c.classList.add("is-panning");
          this.requestDraw();
          return;
        }
      }
      const t = this.tileAt(ev);
      this.setHover(this.inside(t) ? t : null);
    });
    c.addEventListener("pointerup", (ev) => {
      const d = this.drag;
      this.drag = null;
      c.classList.remove("is-panning");
      if (d && !d.moved) {
        const t = this.tileAt(ev);
        if (this.inside(t)) this.hooks.onPick?.(t.x, t.y);
      }
    });
    c.addEventListener("pointerleave", () => this.setHover(null));
    c.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      this.zoomBy(Math.exp(-ev.deltaY * 0.0015), ev.offsetX, ev.offsetY);
    }, { passive: false });
    c.addEventListener("dblclick", () => this.fit());
  }

  draw(): void {
    const { ctx, canvas, view } = this;
    const dpr = devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!this.w) return;

    ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, -view.ox * view.scale * dpr, -view.oy * view.scale * dpr);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.off, 0, 0);
    ctx.strokeStyle = "rgba(255,255,255,.15)";
    ctx.lineWidth = 1 / view.scale;
    ctx.strokeRect(0, 0, this.w, this.h);

    // Overlays in CSS pixels (tile centres).
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const at: MapViewTransform = {
      sx: (x) => (x + 0.5 - view.ox) * view.scale,
      sy: (y) => (y + 0.5 - view.oy) * view.scale,
      scale: view.scale,
    };
    if (this.hooks.overlay) {
      ctx.save();
      this.hooks.overlay(ctx, at);
      ctx.restore();
    }
    if (this.hoverTile) {
      ctx.strokeStyle = "rgba(255,255,255,.8)";
      ctx.lineWidth = 1;
      const s = Math.max(view.scale, 3);
      ctx.strokeRect(at.sx(this.hoverTile.x) - s / 2, at.sy(this.hoverTile.y) - s / 2, s, s);
    }
  }
}
