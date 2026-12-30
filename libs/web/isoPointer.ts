/**
 * Mouse and fingers over the 2D iso map, turned into a few plain gestures. Wheel: zoom at the mouse. Drag: a line when a
 * tool wants one, else the map moves. Middle or right drag: the map always moves. Right click: cancel. Two fingers: zoom
 * and move. No game rule and no camera here: the caller decides.
 */
export interface IsoGestures {
  /** `factor` more than 1: nearer; `soft`: a wheel notch, not fingers. */
  zoom(factor: number, sx: number, sy: number, soft: boolean): void;
  pan(dx: number, dy: number): void;
  hover(sx: number, sy: number): void;
  /** A click or a tap that did not move. */
  tap(sx: number, sy: number): void;
  /** Right click, or a long press of a finger. */
  cancel(sx: number, sy: number): void;
  /** True when the tool in hand draws lines: a drag then gives `line` instead of moving the map. */
  drawsLines(): boolean;
  /** From where the drag began to where it is; `done` once, at the end; `stopped`: given up (second finger, right click). */
  line(from: [number, number], to: [number, number], state: "moving" | "done" | "stopped"): void;
}

/** Px before a press becomes a drag. */
const SLIP = 5;
const LONG_PRESS_MS = 550;
/** Wheel px of one notch (a touchpad sends many small ones). */
const NOTCH = 100, STEP = 1.15;

interface Press {
  x: number;
  y: number;
  /** Last place. */
  lx: number;
  ly: number;
  button: number;
  mode: "still" | "pan" | "line";
}

/** A wheel event's vertical move in px (a browser may count in lines). */
export const wheelDelta = (e: WheelEvent): number => e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;

/** Starts listening on `el`; the returned function stops. */
export function isoPointer(el: HTMLElement, on: IsoGestures): () => void {
  const presses = new Map<number, Press>();
  let long: ReturnType<typeof setTimeout> | undefined;
  const stop = new AbortController(), opts = { signal: stop.signal };
  const at = (e: MouseEvent): [number, number] => {
    const r = el.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const giveUpLine = () => {
    for (const p of presses.values()) {
      if (p.mode === "line") on.line([p.x, p.y], [p.lx, p.ly], "stopped");
      p.mode = "pan";
    }
  };

  el.style.touchAction = "none";
  el.addEventListener("wheel", (e) => {
    e.preventDefault();
    const notches = Math.max(-3, Math.min(3, -wheelDelta(e) / NOTCH));
    on.zoom(STEP ** notches, ...at(e), true);
  }, { ...opts, passive: false });
  el.addEventListener("contextmenu", (e) => e.preventDefault(), opts);

  el.addEventListener("pointerdown", (e) => {
    const [x, y] = at(e);
    el.setPointerCapture(e.pointerId);
    clearTimeout(long);
    if (presses.size) giveUpLine();
    // the right button during a line gives the line up and is not a click of its own
    presses.set(e.pointerId, { x, y, lx: x, ly: y, button: e.button, mode: presses.size ? "pan" : "still" });
    if (e.pointerType === "touch" && presses.size === 1) {
      long = setTimeout(() => {
        const p = presses.get(e.pointerId);
        if (p?.mode === "still") p.mode = "pan", on.cancel(x, y);
      }, LONG_PRESS_MS);
    }
  }, opts);

  el.addEventListener("pointermove", (e) => {
    const [x, y] = at(e), p = presses.get(e.pointerId);
    if (!p) return on.hover(x, y);
    // a mouse button pressed while another is held sends no pointerdown
    if (p.mode === "line" && e.buttons & 2) giveUpLine();
    const dx = x - p.lx, dy = y - p.ly;
    if (presses.size === 2) {
      const other = [...presses.values()].find((q) => q !== p)!;
      const before = Math.hypot(p.lx - other.lx, p.ly - other.ly), now = Math.hypot(x - other.lx, y - other.ly);
      p.lx = x, p.ly = y;
      if (before > 10 && now > 10) on.zoom(now / before, (x + other.lx) / 2, (y + other.ly) / 2, false);
      return on.pan(dx / 2, dy / 2);
    }
    if (p.mode === "still") {
      if (Math.hypot(x - p.x, y - p.y) < SLIP) return;
      clearTimeout(long);
      p.mode = p.button === 0 && on.drawsLines() ? "line" : "pan";
    }
    p.lx = x, p.ly = y;
    if (p.mode === "line") on.line([p.x, p.y], [x, y], "moving");
    else on.pan(dx, dy);
  }, opts);

  const end = (e: PointerEvent, done: boolean) => {
    const p = presses.get(e.pointerId);
    if (!p) return;
    presses.delete(e.pointerId);
    clearTimeout(long);
    if (p.mode === "line") on.line([p.x, p.y], [p.lx, p.ly], done ? "done" : "stopped");
    else if (p.mode === "still" && done) {
      if (p.button === 0) on.tap(p.x, p.y);
      else if (p.button === 2) on.cancel(p.x, p.y);
    }
  };
  el.addEventListener("pointerup", (e) => end(e, true), opts);
  el.addEventListener("pointercancel", (e) => end(e, false), opts);
  return () => stop.abort();
}
