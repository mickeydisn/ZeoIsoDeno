/// <reference lib="dom" />
/** Fingers and keys of « Dernier métro »: a swipe answers as soon as its way is known, without waiting for the finger to leave. */
import type { Act } from "./line.ts";

/** Css px of a swipe; of a second one of the same finger the same way. A tap: under TAP ms, without a swipe. */
const SWIPE = 20, AGAIN = 74, TAP = 300;
const KEYS: Record<string, Act> = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "jump", KeyW: "jump", Space: "jump", ArrowDown: "slide", KeyS: "slide" };

/** `asks`: what was asked for; false: it is not for the game now. `pause`: Escape. Returns what gives all back. */
export function listen(on: HTMLElement, asks: (act: Act) => boolean, pause: () => void): () => void {
  let finger = -1, x = 0, y = 0, was: Act | null = null, t0 = 0, swiped = false;
  const down = (e: PointerEvent) => { if (finger < 0) finger = e.pointerId, x = e.clientX, y = e.clientY, was = null, t0 = e.timeStamp, swiped = false; };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== finger) return;
    const dx = e.clientX - x, dy = e.clientY - y, wide = Math.abs(dx), high = Math.abs(dy), far = Math.max(wide, high);
    if (far < SWIPE) return;
    swiped = true;
    const act: Act = wide > high ? dx > 0 ? "right" : "left" : dy > 0 ? "slide" : "jump";
    if (act === was && far < AGAIN) return;
    x = e.clientX, y = e.clientY, was = act, asks(act);
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== finger) return;
    if (e.type === "pointerup" && !swiped && e.timeStamp - t0 < TAP) asks("jump");
    finger = -1;
  };
  const key = (e: KeyboardEvent) => {
    if (e.code === "Escape") { e.preventDefault(), e.stopImmediatePropagation(); if (!e.repeat) pause(); return; }
    const act = KEYS[e.code];
    if (!act || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.repeat || asks(act)) e.preventDefault(), e.stopImmediatePropagation();
  };
  on.addEventListener("pointerdown", down), on.addEventListener("pointermove", move);
  for (const n of ["pointerup", "pointercancel"] as const) addEventListener(n, up);
  addEventListener("keydown", key, { capture: true });
  return () => {
    on.removeEventListener("pointerdown", down), on.removeEventListener("pointermove", move);
    for (const n of ["pointerup", "pointercancel"] as const) removeEventListener(n, up);
    removeEventListener("keydown", key, { capture: true });
  };
}
