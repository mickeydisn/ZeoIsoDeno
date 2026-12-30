/**
 * What moves the player and the view. The keys (arrows, or WASD by their place: ZQSD on a French keyboard) and a finger
 * or the mouse held on the picture: how far it went from where it was put down is the way to go. A short
 * touch, the space bar or J is a blow, held a charged one; Shift, K or the right button of the mouse a dodge. In a mission the blow throws the tool of the place, and the dodge crouches: the keys while they are held; F makes it go faster. In a fire the blow is water: a pointer held on a flame goes there and
 * sprays it (beside one in reach too), E calls the great wave, the right button sprays where the mouse is. With deliveries the blow takes a crate, held
 * one after the other, and the dodge puts them all away. While nobody walks, the same finger moves the view. Two fingers and the wheel zoom. Over an arena, where nobody walks, a short
 * touch says where to build.
 */
import type { DungeonView } from "./scene.ts";
import { onGround } from "./walk.ts";
import { wheelPx, wheelZoom } from "./wheel.ts";

/** Px from the first touch to the full speed, and px of a tremble. */
const REACH = 56, STILL = 8;
/** Ms a touch lasts at most to be a blow, and the keys of it. */
const TOUCH = 220, STRIKE = ["Space", "KeyJ"], DODGE = ["ShiftLeft", "ShiftRight", "KeyK"];
const KEYS: Record<string, [number, number]> = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };

export class Controls {
  private keys = new Set<string>();
  private fingers = new Map<number, { x: number; y: number }>();
  private from: { id: number; x: number; y: number; at: number } | null = null;
  /** The pointer that sprays. */
  private sprays: { id: number; right: boolean; x: number; y: number } | null = null;

  constructor(private view: DungeonView, canvas: HTMLCanvasElement, private stick: HTMLElement) {
    document.addEventListener("keydown", (e) => {
      if (STRIKE.includes(e.code) && view.at) return e.preventDefault(), void (view.striking = true, e.repeat || (view.once = true));
      if (DODGE.includes(e.code) && view.at) return e.preventDefault(), void ((view.low = true, e.repeat || (view.rolling = true)));
      if (e.code === "KeyE" && view.wet && !e.repeat && !e.ctrlKey && !e.metaKey) return void (view.wave = true);
      if (e.code === "KeyF" && view.at && !e.repeat && !e.ctrlKey && !e.metaKey) return void (view.fast = !view.fast);
      if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;
      // (over the menus the arrows turn the page)
      if (view.at) e.preventDefault();
      this.keys.add(e.code), this.steer();
    });
    document.addEventListener("keyup", (e) => {
      if (STRIKE.includes(e.code)) view.striking = false;
      if (DODGE.includes(e.code)) view.low = false;
      this.keys.delete(e.code), this.steer();
    });
    addEventListener("blur", () => this.rest());
    canvas.addEventListener("pointerdown", (e) => {
      const right = e.button === 2;
      if (view.wet && !this.sprays && (right || view.flameBy(e.clientX, e.clientY) >= 0)) return canvas.setPointerCapture(e.pointerId), this.water(e, right);
      if (right) return view.duck();
      canvas.setPointerCapture(e.pointerId);
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.from = this.fingers.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp } : null;
      this.steer();
    });
    canvas.addEventListener("pointermove", (e) => {
      // (a second button of the mouse is told as a move)
      const right = e.pointerType === "mouse" && !!(e.buttons & 2), { sprays } = this;
      view.hover = e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : null;
      // drawn far from every flame: it walks from there
      if (sprays?.id === e.pointerId && !sprays.right && Math.hypot(e.clientX - sprays.x, e.clientY - sprays.y) > REACH && view.flameBy(e.clientX, e.clientY) < 0) {
        this.dry(), this.fingers.set(e.pointerId, { x: sprays.x, y: sprays.y });
        this.from = { id: e.pointerId, x: sprays.x, y: sprays.y, at: 0 };
      }
      if (this.sprays?.id === e.pointerId) {
        if (this.sprays.right && !right) this.dry();
        else view.hose = { x: e.clientX, y: e.clientY, free: this.sprays.right };
      } else if (right && view.wet && !this.sprays) this.water(e, true);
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
      if (this.sprays?.id === e.pointerId) this.dry();
      if (e.type === "pointerup" && from?.id === e.pointerId && e.timeStamp - from.at < TOUCH && Math.hypot(e.clientX - from.x, e.clientY - from.y) <= STILL) view.once = true, view.press(e.clientX, e.clientY);
      this.fingers.delete(e.pointerId);
      if (this.from?.id === e.pointerId) this.from = null;
      this.steer();
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("wheel", (e) => (e.preventDefault(), view.zoomBy(wheelZoom(wheelPx(e, innerHeight)))), { passive: false });
    // Safari zooms the page on its own gesture
    document.addEventListener("gesturestart", (e) => e.preventDefault());
  }

  private water(e: PointerEvent, right: boolean): void {
    this.sprays = { id: e.pointerId, right, x: e.clientX, y: e.clientY }, this.view.hose = { x: e.clientX, y: e.clientY, free: right };
  }
  private dry(): void {
    this.sprays = this.view.hose = null;
  }
  /** Nothing is held any more. */
  rest(): void {
    this.dry();
    this.view.striking = this.view.once = this.view.low = false;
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
