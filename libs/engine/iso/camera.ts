/**
 * The free camera of the 2D game: follows the player, zooms (round the player, or at the mouse once it is free), is dragged, comes back. Pure: the page
 * calls `step` once per picture and sends `view` to the worker when it returns true.
 */
import { turnPoint } from "./turn.ts";
import { type IsoView, toLand, type Window2D } from "./view.ts";

export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 2.5;
/** One notch of the wheel. */
export const ZOOM_NOTCH = 1.15;

/** Speeds of the soft moves: the part of the way done in one second is 1 - e^-speed. */
const FOLLOW = 9, ZOOM = 14;
/**
 * The height is followed apart: each bump under the feet would slow the land down, then speed it up, though the player
 * walks at one pace. So many levels up or down do not move the view; further it goes softly, without a jolt at the start.
 */
const SLACK = 1.5, LEVEL = 3;
const near = (a: number, b: number, eps: number) => Math.abs(a - b) < eps;

export class SceneCamera {
  view: IsoView = { x: 0.5, y: 0.5, z: 0, zoom: 1 };
  /** The player drags or looks elsewhere: the camera no longer follows. */
  free = false;
  /** The farthest zoom. */
  zoomMin = ZOOM_MIN;
  private goal: { x: number; y: number; z: number } | null = null;
  private zoomGoal = 1;
  /** Levels a second the view goes up. */
  private rise = 0;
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
      const v = this.view, g = this.goal, k = 1 - Math.exp(-FOLLOW * dt), z = this.rising(v.z, g.z, dt);
      const to = (a: number, b: number, part: number) => near(a, b, 0.002) ? b : a + (b - a) * part;
      const x = to(v.x, g.x, k), y = to(v.y, g.y, k);
      if (x !== v.x || y !== v.y || z !== v.z) this.view = { ...v, x, y, z };
    }
    return this.view !== was;
  }

  /** A spring without rebound to the nearest level that is not too far from the goal. */
  private rising(z: number, goal: number, dt: number): number {
    const aim = Math.max(goal - SLACK, Math.min(goal + SLACK, z)), off = z - aim;
    if (near(off, 0, 0.002) && near(this.rise, 0, 0.02)) return this.rise = 0, aim;
    const push = (this.rise + LEVEL * off) * dt, left = Math.exp(-LEVEL * dt);
    this.rise = (this.rise - LEVEL * push) * left;
    return aim + (off + push) * left;
  }

  private jump(x: number, y: number, z: number): void {
    this.rise = 0;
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
