/**
 * The free camera of the 2D game: follows the player, zooms (round the player, or at the mouse once it is free), is dragged, comes back. Pure: the page
 * calls `step` once per picture and sends `view` to the worker when it returns true.
 */
import { SoftRise } from "./softRise.ts";
import { turnPoint } from "./turn.ts";
import { type IsoView, toLand, type Window2D } from "./view.ts";

export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 2.5;

/** Speeds of the soft moves: the part of the way done in one second is 1 - e^-speed. */
const FOLLOW = 9, ZOOM = 14;
/** Watching someone: the least speed, more for each tile he is ahead (never lost, however fast the game goes), the seconds to set off. */
const SOFT = 2.5, AHEAD = 6, SET_OFF = 1.2;
/** Levels up or down that do not move the view (SoftRise). */
const SLACK = 1.5;
const near = (a: number, b: number, eps: number) => Math.abs(a - b) < eps;

export class SceneCamera {
  view: IsoView = { x: 0.5, y: 0.5, z: 0, zoom: 1 };
  /** The player drags or looks elsewhere: the camera no longer follows. */
  free = false;
  /** Someone else is watched: followed softly. */
  private soft = false;
  /** 0 to 1: how far the camera is in setting off to another one. */
  private off = 1;
  /** The farthest zoom. */
  zoomMin = ZOOM_MIN;
  private goal: { x: number; y: number; z: number } | null = null;
  private zoomGoal = 1;
  private rise = new SoftRise(SLACK);
  /** The px that keeps its land point during a zoom; null: the middle. */
  private pin: { sx: number; sy: number } | null = null;

  /** The middle of what is followed and its ground's level, each time it moves. The first call jumps there. */
  follow(x: number, y: number, z: number): void {
    const first = !this.goal;
    this.goal = { x, y, z };
    if (first && !this.free) this.jump(x, y, z);
  }

  /** Look at a point at once, without following. */
  lookAt(x: number, y: number, z = this.view.z): void {
    this.free = true;
    this.jump(x, y, z);
  }

  /** The view turned by quarter turns round its middle: the player himself when he is followed, even if the camera lags. */
  turnTo(turn: number): void {
    this.pin = null;
    if (!this.free && this.goal) this.jump(this.goal.x, this.goal.y, this.goal.z);
    this.view = { ...this.view, turn };
  }

  /** Goes to the one watched, or home from him, starting gently. */
  watch(on: boolean): void {
    if (on === this.soft) return;
    this.soft = on, this.off = 0;
  }

  /** Back to the player. */
  back(): void {
    this.free = false;
    this.pin = null;
  }

  /** Moved by the mouse: the land follows the pointer. */
  drag(dx: number, dy: number): void {
    this.free = true;
    const v = this.view, a = dx / (64 * v.zoom), b = dy / (32 * v.zoom);
    const [x, y] = turnPoint(-(v.turn ?? 0), b - a, a + b);
    this.view = { ...v, x: v.x + x, y: v.y + y };
  }

  /** The zoom it has, or is going to. */
  get goalZoom(): number {
    return this.zoomGoal;
  }
  /** Zoom by `factor` (more than 1: nearer); (sx, sy): the px that must not move (the mouse), when the player is not followed. */
  zoomBy(factor: number, pin: { sx: number; sy: number } | null = null): void {
    this.zoomTo(this.zoomGoal * factor, pin);
  }
  zoomTo(zoom: number, pin: { sx: number; sy: number } | null = null): void {
    this.zoomGoal = Math.max(this.zoomMin, Math.min(ZOOM_MAX, zoom));
    this.pin = this.free ? pin : null;
  }
  /** Two fingers: at once, no soft move. */
  pinch(factor: number, pin: { sx: number; sy: number }, win: Window2D): void {
    this.zoomTo(this.view.zoom * factor, pin);
    this.setZoom(this.zoomGoal, win);
  }

  /** `dt` seconds later. True when the view changed. */
  step(dt: number, win: Window2D): boolean {
    const was = this.view;
    if (this.view.zoom !== this.zoomGoal) {
      const z = this.view.zoom + (this.zoomGoal - this.view.zoom) * (1 - Math.exp(-ZOOM * dt));
      this.setZoom(near(z, this.zoomGoal, 0.002) ? this.zoomGoal : z, win);
    }
    if (!this.free && this.goal) {
      const v = this.view, g = this.goal, k = 1 - Math.exp(-this.pace(v, g, dt) * dt), z = this.rise.step(v.z, g.z, dt);
      const to = (a: number, b: number, part: number) => near(a, b, 0.002) ? b : a + (b - a) * part;
      const x = to(v.x, g.x, k), y = to(v.y, g.y, k);
      if (x !== v.x || y !== v.y || z !== v.z) this.view = { ...v, x, y, z };
    }
    return this.view !== was;
  }

  private pace(v: IsoView, g: { x: number; y: number }, dt: number): number {
    this.off = Math.min(1, this.off + dt / SET_OFF);
    return (this.soft ? SOFT * (1 + Math.min(AHEAD, Math.hypot(g.x - v.x, g.y - v.y))) : FOLLOW) * this.off ** 3;
  }

  private jump(x: number, y: number, z: number): void {
    this.rise.reset();
    this.view = { ...this.view, x, y, z };
  }

  /** The land under the pinned px stays there: the middle moves. */
  private setZoom(zoom: number, win: Window2D): void {
    const v = this.view;
    const next = { ...v, zoom };
    if (this.pin) {
      const before = toLand(v, win, this.pin.sx, this.pin.sy), after = toLand(next, win, this.pin.sx, this.pin.sy);
      next.x += before.x - after.x;
      next.y += before.y - after.y;
    }
    this.view = next;
  }
}
