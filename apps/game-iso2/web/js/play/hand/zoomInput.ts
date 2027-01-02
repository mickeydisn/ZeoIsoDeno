/// <reference lib="dom" />
/** Zooming the view with the wheel, over the world or over what lies on it; two fingers, where nothing else takes them. */
import type { SceneCamera } from "@iso-engine/iso/camera.ts";

interface ZoomedView {
  camera: SceneCamera;
  readonly window: Parameters<SceneCamera["pinch"]>[2];
}

const NOTCH = 100, STEP = 1.15;

export function listenWheel(el: HTMLElement, client: ZoomedView): void {
  el.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = el.getBoundingClientRect(), notches = Math.max(-3, Math.min(3, -(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY) / NOTCH));
    client.camera.zoomBy(STEP ** notches, { sx: e.clientX - r.left, sy: e.clientY - r.top });
  }, { passive: false });
}

export function listenPinch(el: HTMLElement, client: ZoomedView): void {
  const fingers = new Map<number, { x: number; y: number }>();
  const apart = () => {
    const [a, b] = [...fingers.values()];
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  };
  const between = () => {
    const [a, b] = [...fingers.values()], r = el.getBoundingClientRect();
    return { sx: (a.x + b.x) / 2 - r.left, sy: (a.y + b.y) / 2 - r.top };
  };
  el.addEventListener("pointerdown", (e) => e.pointerType === "touch" && fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }));
  el.addEventListener("pointermove", (e) => {
    if (!fingers.has(e.pointerId)) return;
    const before = fingers.size === 2 ? apart() : 0;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // (who is followed stays in the middle; a free camera keeps what is between the fingers)
    if (before) client.camera.pinch(apart() / before, between(), client.window);
  });
  for (const type of ["pointerup", "pointercancel", "pointerleave"] as const) el.addEventListener(type, (e) => fingers.delete(e.pointerId));
}

/** The keys + and -. True: it was one of them. */
export function zoomKey(e: KeyboardEvent, client: ZoomedView): boolean {
  const by = e.key === "+" || e.key === "=" || e.code === "NumpadAdd" ? 1 : e.key === "-" || e.code === "NumpadSubtract" ? -1 : 0;
  if (by) client.camera.zoomBy(STEP ** by);
  return by !== 0;
}
