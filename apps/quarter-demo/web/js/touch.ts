/**
 * The fingers on the map: one moves it, two zoom round the point between them (and move it), a short touch that does
 * not move chooses. The mouse does the same with its button, and its wheel zooms. `fixed`: only the buttons change the zoom (a phone). Pure: the page gives the pointers.
 */
import type { SceneCamera } from "@iso-engine/iso/camera.ts";
import { ZOOM_NOTCH } from "@iso-engine/iso/camera.ts";
import type { Window2D } from "@iso-engine/iso/view.ts";

/** Px a finger may tremble, and ms it may stay, in a touch that chooses. */
const TREMBLE = 10, SHORT = 600;

interface Finger {
  x: number;
  y: number;
}

export class Touch {
  private fingers = new Map<number, Finger>();
  /** The touch that may still choose: where and when it began. */
  private tap: (Finger & { at: number }) | null = null;
  constructor(private camera: Pick<SceneCamera, "drag" | "pinch" | "zoomBy">, private win: () => Window2D, private held: () => void, private chosen: (x: number, y: number) => void, private fixed = false) {}

  down(id: number, x: number, y: number, now: number): void {
    this.fingers.set(id, { x, y });
    this.tap = this.fingers.size === 1 ? { x, y, at: now } : null;
  }

  move(id: number, x: number, y: number): void {
    const was = this.fingers.get(id);
    if (!was) return;
    if (this.tap) {
      if (Math.hypot(x - this.tap.x, y - this.tap.y) < TREMBLE) return;
      this.tap = null;
    }
    this.held();
    const before = this.span();
    this.fingers.set(id, { x, y });
    const after = this.span();
    if (!before || !after) return this.camera.drag(x - was.x, y - was.y);
    this.camera.drag(after.x - before.x, after.y - before.y);
    if (before.size > 0 && !this.fixed) this.camera.pinch(after.size / before.size, { sx: after.x, sy: after.y }, this.win());
  }

  up(id: number, now: number): void {
    if (!this.fingers.delete(id)) return;
    const { tap } = this;
    this.tap = null;
    if (tap && now - tap.at < SHORT) this.chosen(tap.x, tap.y);
  }

  /** The system took the finger away (a call, a gesture of the phone). */
  cancel(id: number): void {
    this.fingers.delete(id);
    this.tap = null;
  }

  wheel(notches: number, x: number, y: number): void {
    if (this.fixed) return;
    this.held();
    this.camera.zoomBy(ZOOM_NOTCH ** Math.max(-3, Math.min(3, notches)), { sx: x, sy: y });
  }

  /** The middle of the first two fingers and how far apart they are; null: not two. */
  private span(): (Finger & { size: number }) | null {
    const [a, b] = this.fingers.values();
    return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, size: Math.hypot(a.x - b.x, a.y - b.y) } : null;
  }
}
