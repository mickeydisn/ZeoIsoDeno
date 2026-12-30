/// <reference lib="dom" />
/**
 * The step of a place (outpost or dungeon) on screen, drawn as the game draws it, like the research quarters: one
 * picture per step, made once and kept. Drag to pan, wheel to zoom, a click picks the tile under it.
 */
import { h } from "../../../../libs/web/dom.ts";
import type { PlanStep } from "./actions.ts";
import { faceOf, type Frame, frameOf, renderFaces, tileAt } from "./placeDraw.ts";

interface Picture {
  frame: Frame;
  canvas: HTMLCanvasElement;
}

export class PlaceView {
  readonly el: HTMLElement;
  private readonly canvas = h("canvas");
  private steps: PlanStep[] = [];
  private index = 0;
  private view = { x: 0, y: 0, scale: 1 };
  /** The view is fitted to the whole place again when the steps or the size change. */
  private fitted = false;
  private frame = 0;
  private readonly pictures = new WeakMap<PlanStep, Picture>();

  constructor(private readonly onPick: (x: number, y: number) => void) {
    this.el = h("div", { class: "st-view" }, this.canvas);
    new ResizeObserver(() => (this.fitted = false, this.redraw())).observe(this.el);
    this.bind();
  }

  show(steps: PlanStep[], index: number): void {
    if (steps !== this.steps) this.steps = steps, this.fitted = false;
    this.index = index;
    this.redraw();
  }

  redraw(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.draw());
  }

  /** The picture of a step, drawn once. */
  private picture(step: PlanStep): Picture {
    let pic = this.pictures.get(step);
    if (!pic) {
      const faces = faceOf(step), frame = frameOf(faces), raster = renderFaces(faces, frame);
      const canvas = h("canvas");
      canvas.width = raster.width, canvas.height = raster.height;
      canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(raster.data), raster.width, raster.height), 0, 0);
      pic = { frame, canvas };
      this.pictures.set(step, pic);
    }
    return pic;
  }

  private draw(): void {
    const dpr = devicePixelRatio || 1, w = this.el.clientWidth, hgt = this.el.clientHeight;
    this.canvas.width = Math.round(w * dpr), this.canvas.height = Math.round(hgt * dpr);
    const c = this.canvas.getContext("2d")!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = "#1d1f24";
    c.fillRect(0, 0, w, hgt);
    const last = this.steps.at(-1), step = this.steps[this.index];
    if (!last || !step) return;
    if (!this.fitted) {
      // fitted to the last step, so that the view does not move while the place grows
      const f = this.picture(last).frame, scale = Math.min(4, 0.94 * Math.min(w / f.w, hgt / f.h));
      this.view = { x: (w - f.w * scale) / 2, y: (hgt - f.h * scale) / 2, scale };
      this.fitted = true;
    }
    const pic = this.picture(step), v = this.view;
    c.imageSmoothingEnabled = true;
    c.drawImage(pic.canvas, v.x, v.y, pic.canvas.width * v.scale, pic.canvas.height * v.scale);
  }

  private bind(): void {
    let from: { x: number; y: number; moved: boolean } | null = null;
    const el = this.canvas;
    el.addEventListener("pointerdown", (e) => (el.setPointerCapture(e.pointerId), from = { x: e.clientX, y: e.clientY, moved: false }));
    el.addEventListener("pointermove", (e) => {
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!from.moved && Math.hypot(dx, dy) < 4) return;
      this.view.x += dx, this.view.y += dy;
      from = { x: e.clientX, y: e.clientY, moved: true };
      this.redraw();
    });
    el.addEventListener("pointerup", (e) => {
      const click = from && !from.moved;
      from = null;
      const step = this.steps[this.index];
      if (!click || !step) return;
      const v = this.view;
      const [x, y] = tileAt(this.picture(step).frame, (e.offsetX - v.x) / v.scale, (e.offsetY - v.y) / v.scale);
      this.onPick(x, y);
    });
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      const v = this.view, scale = Math.min(8, Math.max(0.1, v.scale * Math.exp(-e.deltaY * 0.0012))), k = scale / v.scale;
      this.view = { x: e.offsetX - (e.offsetX - v.x) * k, y: e.offsetY - (e.offsetY - v.y) * k, scale };
      this.redraw();
    }, { passive: false });
  }
}
