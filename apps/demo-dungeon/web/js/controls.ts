/**
 * What moves the player and the view. The keys (arrows, or WASD by their place: ZQSD on a French keyboard) and a finger
 * or the mouse held on the picture: how far it went from where it was put down is the way to go. A short
 * touch, the space bar or J is a blow. While nobody walks, the same finger moves the view. Two fingers and the wheel zoom.
 */
import type { DungeonView } from "./scene.ts";
import { onGround } from "./walk.ts";

/** Px from the first touch to the full speed, and px of a tremble. */
const REACH = 56, STILL = 8;
/** Ms a touch lasts at most to be a blow, and the keys of it. */
const TOUCH = 220, STRIKE = ["Space", "KeyJ"];
const KEYS: Record<string, [number, number]> = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };

export class Controls {
  private keys = new Set<string>();
  private fingers = new Map<number, { x: number; y: number }>();
  private from: { id: number; x: number; y: number; at: number } | null = null;

  constructor(private view: DungeonView, canvas: HTMLCanvasElement, private stick: HTMLElement) {
    document.addEventListener("keydown", (e) => {
      if (STRIKE.includes(e.code) && view.at) return e.preventDefault(), void (view.striking = true);
      if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      this.keys.add(e.code), this.steer();
    });
    document.addEventListener("keyup", (e) => {
      if (STRIKE.includes(e.code)) view.striking = false;
      this.keys.delete(e.code), this.steer();
    });
    addEventListener("blur", () => this.rest());
    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.from = this.fingers.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp } : null;
      this.steer();
    });
    canvas.addEventListener("pointermove", (e) => {
      const was = this.fingers.get(e.pointerId);
      if (!was) return;
      const before = this.span();
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const after = this.span();
      if (before && after) view.zoomBy(after / before);
      else if (!view.at) view.drag(e.clientX - was.x, e.clientY - was.y);
      this.steer();
    });
    const up = (e: PointerEvent) => {
      const { from } = this;
      if (e.type === "pointerup" && from?.id === e.pointerId && e.timeStamp - from.at < TOUCH && Math.hypot(e.clientX - from.x, e.clientY - from.y) <= STILL) view.once = true;
      this.fingers.delete(e.pointerId);
      if (this.from?.id === e.pointerId) this.from = null;
      this.steer();
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("wheel", (e) => (e.preventDefault(), view.zoomBy(1.0015 ** -(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY))), { passive: false });
    // Safari zooms the page on its own gesture
    document.addEventListener("gesturestart", (e) => e.preventDefault());
  }

  /** Nothing is held any more. */
  rest(): void {
    this.view.striking = this.view.once = false;
    this.keys.clear(), this.fingers.clear(), this.from = null;
    this.steer();
  }

  private span(): number | null {
    const [a, b] = this.fingers.values();
    return a && b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : null;
  }

  private steer(): void {
    const { view, from, stick } = this;
    let x = 0, y = 0;
    for (const k of this.keys) x += KEYS[k][0], y += KEYS[k][1];
    const now = from && view.at ? this.fingers.get(from.id) : undefined;
    if (now) {
      const dx = now.x - from!.x, dy = from!.y - now.y, d = Math.hypot(dx, dy);
      if (d > STILL) x = dx / Math.max(d, REACH), y = dy / Math.max(d, REACH);
      stick.style.transform = `translate(${from!.x}px, ${from!.y}px)`;
      (stick.firstElementChild as HTMLElement).style.transform = `translate(${x * REACH}px, ${-y * REACH}px)`;
    }
    stick.hidden = !now;
    const d = Math.max(1, Math.hypot(x, y));
    view.way = onGround(x / d, y / d);
  }
}
