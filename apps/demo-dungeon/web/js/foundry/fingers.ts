/// <reference lib="dom" />
/** The fingers on the picture: one moves the view, two move and zoom, a short touch is a tap. The wheel zooms too. */
export interface Hands {
  tap(x: number, y: number): void;
  pan(dx: number, dy: number): void;
  pinch(k: number): void;
  /** One finger past the tremble: where it went down and where it is, in window px. True: used, the view does not move. */
  drag?(from: [number, number], to: [number, number]): boolean;
}

/** Px a finger may tremble and still tap. */
const STILL = 10;

export function listen(canvas: HTMLElement, hands: Hands, signal: AbortSignal): void {
  const fingers = new Map<number, [number, number]>();
  let moved = 0, pinching = false, down: [number, number] = [0, 0];
  const middle = () => {
    const [a, b] = [...fingers.values()];
    return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 };
  };
  const on = <K extends keyof HTMLElementEventMap>(type: K, f: (e: HTMLElementEventMap[K]) => void) => canvas.addEventListener(type, f, { signal, passive: false });
  on("pointerdown", (e) => {
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch { /* the finger is gone already */ }
    if (fingers.size === 1) moved = 0, pinching = false, down = [e.clientX, e.clientY];
    else pinching = true;
  });
  on("pointermove", (e) => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    if (fingers.size > 1) {
      const a = middle();
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      const b = middle();
      return hands.pinch(b.d / a.d), hands.pan(b.x - a.x, b.y - a.y);
    }
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    moved += Math.hypot(e.clientX - was[0], e.clientY - was[1]);
    if (!pinching && moved > STILL && !hands.drag?.(down, [e.clientX, e.clientY])) hands.pan(e.clientX - was[0], e.clientY - was[1]);
  });
  const up = (e: PointerEvent) => {
    if (fingers.delete(e.pointerId) && e.type === "pointerup" && !pinching && moved <= STILL) hands.tap(e.clientX, e.clientY);
  };
  on("pointerup", up), on("pointercancel", up);
  on("wheel", (e) => (e.preventDefault(), hands.pinch(Math.exp(-e.deltaY / 500))));
}
