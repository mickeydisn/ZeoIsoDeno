/// <reference lib="dom" />
/** A figure of Iso game 2 drawn by its own code: one gesture, one direction large, the 8 directions under it. */
import { type Anim, type Cell, headingOf, renderCell } from "@iso-engine/asset/isoLife/sheet.ts";
import { h } from "../../../../../libs/web/dom.ts";

/** The rows of an animation sheet, and their place round the figure. */
export const DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

export class LifeView {
  readonly el = h("div", { class: "fig-life" });
  private large = h("canvas", { class: "fig-large" });
  private strip = h("div", { class: "fig-strip" });
  private cells = new Map<string, HTMLCanvasElement>();
  private anim: Anim | null = null;
  private cell: Cell = { w: 1, h: 1 };
  /** The direction shown large (row of DIRS). */
  private dir = 3;
  private frame = 0;

  constructor() {
    this.el.append(this.large, this.strip);
  }

  show(anim: Anim, cell: Cell): void {
    this.anim = anim, this.cell = cell, this.cells.clear(), this.frame = 0;
    this.large.width = cell.w, this.large.height = cell.h;
    this.strip.replaceChildren(...DIRS.map((name, d) => {
      const canvas = h("canvas");
      canvas.width = cell.w, canvas.height = cell.h;
      const b = h("button", { type: "button", class: d === this.dir ? "on" : "", title: `Seen going ${name}` }, canvas, name);
      b.addEventListener("click", () => {
        this.dir = d;
        [...this.strip.children].forEach((c, i) => c.classList.toggle("on", i === d));
        this.draw(this.frame);
      });
      return b;
    }));
    this.draw(0);
  }

  get frames(): number {
    return this.anim?.frames ?? 1;
  }

  /** Each picture is drawn once, the first time it is seen. */
  private picture(dir: number, frame: number): HTMLCanvasElement {
    const key = `${dir} ${frame}`;
    let canvas = this.cells.get(key);
    if (!canvas) {
      const { width, height, data } = renderCell(this.anim!.draw(frame), headingOf(dir), this.cell, this.anim!.bare, this.anim!.rim);
      this.cells.set(key, canvas = h("canvas"));
      canvas.width = width, canvas.height = height;
      canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
    }
    return canvas;
  }

  draw(frame: number): void {
    if (!this.anim) return;
    this.frame = frame % this.anim.frames;
    const put = (canvas: HTMLCanvasElement, dir: number) => {
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(this.picture(dir, this.frame), 0, 0);
    };
    put(this.large, this.dir);
    this.strip.querySelectorAll("canvas").forEach((c, d) => put(c, d));
  }
}
