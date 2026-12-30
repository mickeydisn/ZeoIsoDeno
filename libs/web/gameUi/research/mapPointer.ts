/// <reference lib="dom" />
/** The wheel steps toward the pointer, a drag moves, two fingers pinch; the map behind hears none of it. */
import type { View } from "./window/treeView.ts";

export interface Camera {
  readonly view: View;
  /** The wheel goes through the cards rather than zooming. */
  scrolls(): boolean;
  move(x: number, y: number): void;
  step(dir: 1 | -1, x: number, y: number): void;
  pinch(view: View): void;
  /** The fingers left the screen. */
  pinched(): void;
}

/** True from a drag or a pinch to the next press: the click that ends it chooses nothing. */
export function listenPointer(viewport: HTMLElement, camera: Camera): () => boolean {
  const local = (x: number, y: number): [number, number] => {
    const r = viewport.getBoundingClientRect();
    return [x - r.left, y - r.top];
  };
  let dragged = false, wheel = 0, wheelAt = 0;
  viewport.addEventListener("wheel", (e) => {
    e.preventDefault();
    const unit = e.deltaMode ? 16 : 1;
    if (camera.scrolls() && !e.ctrlKey) return camera.move(camera.view.x - e.deltaX * unit, camera.view.y - e.deltaY * unit);
    const now = performance.now();
    if (now - wheelAt > 300) wheel = 0;
    wheelAt = now;
    wheel += e.deltaY * unit * (e.ctrlKey ? 8 : 1);
    if (Math.abs(wheel) < 60) return;
    camera.step(wheel < 0 ? 1 : -1, ...local(e.clientX, e.clientY));
    wheel = 0;
  }, { passive: false });
  const fingers = new Map<number, { x: number; y: number }>();
  let from: { x: number; y: number; view: View; id: number } | null = null;
  let pinch: { d: number; z: number; wx: number; wy: number } | null = null;
  const two = () => {
    const [a, b] = [...fingers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: local((a.x + b.x) / 2, (a.y + b.y) / 2) };
  };
  viewport.addEventListener("pointerdown", (e) => {
    if (!fingers.size) dragged = false;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      const t = two(), v = camera.view;
      pinch = { d: t.d, z: v.z, wx: (t.m[0] - v.x) / v.z, wy: (t.m[1] - v.y) / v.z };
      from = null;
      dragged = true;
    } else if (fingers.size === 1) from = { x: e.clientX, y: e.clientY, view: camera.view, id: e.pointerId };
  });
  viewport.addEventListener("pointermove", (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && fingers.size === 2) {
      const t = two(), z = pinch.z * t.d / pinch.d;
      return camera.pinch({ x: t.m[0] - pinch.wx * z, y: t.m[1] - pinch.wy * z, z });
    }
    if (!from || from.id !== e.pointerId) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!dragged && Math.hypot(dx, dy) < 6) return;
    if (!dragged) viewport.setPointerCapture(e.pointerId);
    dragged = true;
    camera.move(from.view.x + dx, from.view.y + dy);
  });
  for (const type of ["pointerup", "pointercancel"] as const) {
    viewport.addEventListener(type, (e) => {
      fingers.delete(e.pointerId);
      from = null;
      if (pinch && fingers.size < 2) {
        pinch = null;
        camera.pinched();
      }
    });
  }
  // pressing on the tree neither focuses a tile nor selects text: the click chooses
  viewport.addEventListener("mousedown", (e) => e.preventDefault());
  viewport.addEventListener("scroll", () => (viewport.scrollLeft = viewport.scrollTop = 0));
  return () => {
    const was = dragged;
    dragged = false;
    return was;
  };
}
