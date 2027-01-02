/// <reference lib="dom" />
/** What every 2D view does with its canvas: its size in device pixels, drag to move, wheel to zoom. */

/** Sizes the canvas for a w × h view in CSS pixels; returns the pixel ratio used. */
export function sizeCanvas(canvas: HTMLCanvasElement, w: number, h: number, maxRatio = Infinity): number {
  const ratio = Math.min(maxRatio, devicePixelRatio || 1);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  return ratio;
}

/** Drag moves `view()`, the wheel zooms it around the pointer; a press without a drag is a click. */
export function dragZoom(el: HTMLElement, view: () => { x: number; y: number; scale: number }, o: { min: number; max: number; redraw(): void; click(e: PointerEvent): void }): void {
  let from: { x: number; y: number; moved: boolean } | null = null;
  el.addEventListener("pointerdown", (e) => (el.setPointerCapture(e.pointerId), from = { x: e.clientX, y: e.clientY, moved: false }));
  el.addEventListener("pointermove", (e) => {
    if (!from) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!from.moved && Math.hypot(dx, dy) < 4) return;
    const v = view();
    v.x += dx, v.y += dy;
    from = { x: e.clientX, y: e.clientY, moved: true };
    o.redraw();
  });
  el.addEventListener("pointerup", (e) => {
    const click = from && !from.moved;
    from = null;
    if (click) o.click(e);
  });
  el.addEventListener("wheel", (e) => {
    e.preventDefault();
    const v = view(), scale = Math.min(o.max, Math.max(o.min, v.scale * Math.exp(-e.deltaY * 0.0012))), k = scale / v.scale;
    v.x = e.offsetX - (e.offsetX - v.x) * k, v.y = e.offsetY - (e.offsetY - v.y) * k, v.scale = scale;
    o.redraw();
  }, { passive: false });
}
