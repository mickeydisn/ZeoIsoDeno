/// <reference lib="dom" />
/**
 * The step of a place (outpost or dungeon) on screen, drawn as the game draws it, like the research quarters: one
 * picture per step, made once and kept. Drag to pan, wheel to zoom, a click picks the tile under it.
 */
import { h } from "../../../../libs/web/dom.ts";
import type { PlanStep } from "./actions.ts";
import { faceOf, type Frame, frameOf, renderFaces, tileAt } from "./placeDraw.ts";
import { dragZoom, sizeCanvas } from "../../../../libs/web/view/canvas.ts";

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
    const w = this.el.clientWidth, hgt = this.el.clientHeight, dpr = sizeCanvas(this.canvas, w, hgt);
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
    const click = (e: PointerEvent) => {
      const step = this.steps[this.index];
      if (!step) return;
      const v = this.view;
      const [x, y] = tileAt(this.picture(step).frame, (e.offsetX - v.x) / v.scale, (e.offsetY - v.y) / v.scale);
      this.onPick(x, y);
    };
    dragZoom(this.canvas, () => this.view, { min: 0.1, max: 8, redraw: () => this.redraw(), click });
  }
}
