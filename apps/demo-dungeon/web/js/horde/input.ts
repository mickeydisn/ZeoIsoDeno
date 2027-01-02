/// <reference lib="dom" />
/** One thumb leads the hero; behind it (3D) the left of the window leads and the rest turns the view, as in controls.ts. Everything is given back in `close`. */
import type { Stage } from "./stage.ts";

/** Px from the first touch to the full speed, of a tremble; share of the width that leads in 3D; how much more a finger turns than the mouse. */
const REACH = 50, STILL = 7, LEFT = 0.45, FINGER = 1.7;
const KEYS: Record<string, [number, number]> = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };

export class Input {
  /** The way asked for, on the screen: x right, y up. */
  x = 0;
  y = 0;
  private keys = new Set<string>();
  private thumb: { id: number; x: number; y: number; nx: number; ny: number } | null = null;
  private looks: { id: number; x: number; y: number } | null = null;
  /** The fingers on the town: two of them bring it nearer or farther. */
  private fingers = new Map<number, [number, number]>();
  private apart = 0;
  private stop = new AbortController();

  constructor(on: HTMLElement, private stick: HTMLElement, private stage: Stage) {
    const { signal } = this.stop, { behind } = stage;
    document.addEventListener("keydown", (e) => { if (KEYS[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault(), this.keys.add(e.code), this.steer(); }, { signal });
    document.addEventListener("keyup", (e) => (this.keys.delete(e.code), this.steer()), { signal });
    addEventListener("blur", () => this.rest(), { signal });
    on.addEventListener("pointerdown", (e) => {
      on.setPointerCapture(e.pointerId);
      if (e.pointerType !== "mouse") this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
      // (behind the hero one finger leads and one turns: only two of the same side pinch)
      if (this.fingers.size === 2 && !(behind && (e.clientX > innerWidth * LEFT) !== ([...this.fingers.values()][0][0] > innerWidth * LEFT))) return void (this.thumb = this.looks = null, this.apart = this.spread(), this.steer());
      if (this.fingers.size > 2) return;
      if (behind && (e.pointerType === "mouse" || e.clientX > innerWidth * LEFT)) return void (this.looks ??= { id: e.pointerId, x: e.clientX, y: e.clientY });
      this.thumb ??= { id: e.pointerId, x: e.clientX, y: e.clientY, nx: e.clientX, ny: e.clientY }, this.steer();
    }, { signal });
    on.addEventListener("pointermove", (e) => {
      if (this.fingers.has(e.pointerId)) this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.apart) {
        const now = this.spread();
        if (now) stage.zoomBy(now / this.apart), this.apart = now;
        return;
      }
      const { looks, thumb } = this;
      if (looks?.id === e.pointerId) behind!.turn((e.clientX - looks.x) * (e.pointerType === "mouse" ? 1 : FINGER)), behind!.tilt((e.clientY - looks.y) * 0.5), looks.x = e.clientX, looks.y = e.clientY;
      if (thumb?.id !== e.pointerId) return;
      thumb.nx = e.clientX, thumb.ny = e.clientY;
      // (drawn too far, the stick comes along: one turns back at once)
      const dx = thumb.nx - thumb.x, dy = thumb.ny - thumb.y, d = Math.hypot(dx, dy);
      if (d > REACH * 1.5) thumb.x += dx * (1 - REACH * 1.5 / d), thumb.y += dy * (1 - REACH * 1.5 / d);
      this.steer();
    }, { signal });
    const up = (e: PointerEvent) => {
      this.fingers.delete(e.pointerId);
      if (this.fingers.size < 2) this.apart = 0;
      if (this.looks?.id === e.pointerId) this.looks = null;
      if (this.thumb?.id === e.pointerId) this.thumb = null, this.steer();
    };
    on.addEventListener("pointerup", up, { signal }), on.addEventListener("pointercancel", up, { signal });
    on.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
    on.addEventListener("wheel", (e) => (e.preventDefault(), stage.zoomBy(Math.exp(-e.deltaY * 0.0015))), { passive: false, signal });
  }
  /** Nothing is held any more. */
  rest(): void {
    this.keys.clear(), this.thumb = this.looks = null, this.fingers.clear(), this.apart = 0, this.steer();
  }
  /** Px between the two fingers. */
  private spread(): number {
    const [a, b] = [...this.fingers.values()];
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  }
  private steer(): void {
    const { thumb, stick } = this;
    let x = 0, y = 0;
    for (const k of this.keys) x += KEYS[k][0], y += KEYS[k][1];
    if (thumb) {
      const dx = thumb.nx - thumb.x, dy = thumb.y - thumb.ny, d = Math.hypot(dx, dy);
      if (d > STILL) x = dx / Math.max(d, REACH), y = dy / Math.max(d, REACH);
      stick.style.transform = `translate(${thumb.x}px, ${thumb.y}px)`;
      (stick.firstElementChild as HTMLElement).style.transform = `translate(${x * REACH}px, ${-y * REACH}px)`;
    }
    stick.hidden = !thumb;
    const d = Math.max(1, Math.hypot(x, y));
    this.x = x / d, this.y = y / d;
  }
  close(): void {
    this.stop.abort();
  }
}
