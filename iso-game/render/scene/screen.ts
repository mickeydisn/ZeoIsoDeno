/** The window of one picture, in device px: from the land to the canvas, and what is on the screen. */
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { type IsoView, LEVEL_PX, toLand, toScreen } from "@iso-engine/iso/view.ts";

/** Levels above and below the view's where the land is still looked for. */
const LEVELS = 25;

export class SceneScreen {
  /** Device px per px at zoom 1. */
  readonly zoom: number;
  private ox: number;
  private oy: number;

  /** `snap`: a zoom a hair off a 24th is that 24th (the steps of pixel art: 1/2, 1/3, 1/4, 1/6...). */
  constructor(readonly view: IsoView, readonly w: number, readonly h: number, ratio: number, snap = false) {
    const zoom = view.zoom * ratio, even = Math.round(zoom * 24) / 24;
    this.zoom = snap && Math.abs(zoom - even) < 1e-6 ? even : zoom;
    // the land's origin falls on a whole px: nothing trembles while the camera slides
    const o = toScreen({ ...view, zoom: this.zoom }, { w, h }, 0, 0, 0);
    this.ox = Math.round(o.sx);
    this.oy = Math.round(o.sy);
  }

  /** Canvas px of a point of the land. */
  at(x: number, y: number, z: number): [number, number] {
    return [this.ox + (x - y) * SX * this.zoom, this.oy - ((x + y) * SY + z * LEVEL_PX) * this.zoom];
  }
  x(x: number, y: number): number {
    return this.ox + (x - y) * SX * this.zoom;
  }
  y(x: number, y: number, z: number): number {
    return this.oy - ((x + y) * SY + z * LEVEL_PX) * this.zoom;
  }

  /** May a w x h footprint, `up` levels higher or `down` lower than the view, be on the screen? */
  sees(x: number, y: number, w: number, h: number, up: number, down: number): boolean {
    const left = this.x(x, y + h), right = this.x(x + w, y);
    if (right < 0 || left > this.w) return false;
    const z = this.view.z;
    return this.y(x + w, y + h, z + up) < this.h && this.y(x, y, z - down) > 0;
  }

  /** The squares of `side` tiles that may be on the screen. */
  squares(side: number): { from: { cx: number; cy: number; sum: number }; to: { cx: number; cy: number; sum: number } } {
    const v = { ...this.view, zoom: this.zoom }, win = { w: this.w, h: this.h };
    const xs: number[] = [], ys: number[] = [], sums: number[] = [];
    for (const sx of [0, this.w]) {
      for (const [sy, z] of [[0, v.z - LEVELS], [this.h, v.z + LEVELS]]) {
        const p = toLand(v, win, sx, sy, z);
        xs.push(p.x), ys.push(p.y), sums.push(p.x + p.y);
      }
    }
    const f = (n: number) => Math.floor(n / side);
    return {
      from: { cx: f(Math.min(...xs)), cy: f(Math.min(...ys)), sum: f(Math.min(...sums)) - 1 },
      to: { cx: f(Math.max(...xs)), cy: f(Math.max(...ys)), sum: f(Math.max(...sums)) + 1 },
    };
  }
}
