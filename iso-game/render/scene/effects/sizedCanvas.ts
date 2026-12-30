type Ctx = OffscreenCanvasRenderingContext2D;

/** This canvas at this size, or a new one. */
export function sized(ctx: Ctx | null, w: number, h: number, alpha = true): Ctx {
  if (!ctx) return new OffscreenCanvas(w, h).getContext("2d", { alpha })! as Ctx;
  if (ctx.canvas.width !== w || ctx.canvas.height !== h) ctx.canvas.width = w, ctx.canvas.height = h;
  return ctx;
}
