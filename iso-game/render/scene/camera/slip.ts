/**
 * A picture made of large px slides by px of the screen; the player stands on whole px of it, so beside the land that
 * slides he would tremble as he walks. What is seen of him is taken from the picture and laid where he truly is.
 */
import type { Patch } from "../ground/patches.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** What is seen of him (`mask`, its corner at `x`, `y` of the picture) and how far he is from where he was drawn, px of the picture. */
export interface Slipped {
  mask: OffscreenCanvas;
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export class Slip {
  readonly mask: Ctx = new OffscreenCanvas(1, 1).getContext("2d")!;
  private cut: Ctx = new OffscreenCanvas(1, 1).getContext("2d")!;
  /** In this picture; null: he is not in it. */
  body: Slipped | null = null;

  constructor(private smooth: boolean) {}

  /** He is about to be drawn within `p`, `dx`, `dy` px from his place. */
  begin(p: Patch, dx: number, dy: number): Ctx {
    const { mask } = this, w = p.r - p.l, h = p.b - p.t;
    // its size changes from one step of his to the next: it only grows
    if (mask.canvas.width < w || mask.canvas.height < h) mask.canvas.width = Math.max(w, mask.canvas.width), mask.canvas.height = Math.max(h, mask.canvas.height);
    mask.setTransform(1, 0, 0, 1, 0, 0);
    mask.globalAlpha = 1, mask.globalCompositeOperation = "source-over";
    mask.clearRect(0, 0, mask.canvas.width, mask.canvas.height);
    mask.imageSmoothingEnabled = this.smooth;
    mask.setTransform(1, 0, 0, 1, -p.l, -p.t);
    this.body = { mask: mask.canvas, x: p.l, y: p.t, dx, dy };
    return mask;
  }

  /** Over the picture `from` enlarged on `to` (its px (`x`, `y`) at the corner, `kx`, `ky` px for one): he is taken away, what lies beside him in his place. */
  leave(from: OffscreenCanvas, to: Ctx, x: number, y: number, kx: number, ky: number): void {
    const { body, cut } = this;
    if (!body) return;
    const { width: w, height: h } = body.mask;
    if (cut.canvas.width !== w || cut.canvas.height !== h) cut.canvas.width = w, cut.canvas.height = h;
    this.take(from, body, Math.sign(body.dx), Math.sign(body.dy));
    to.drawImage(cut.canvas, 0, 0, w, h, (body.x - x) * kx, (body.y - y) * ky, w * kx, h * ky);
    this.take(from, body, 0, 0);
  }

  /** After `leave`, once the picture was moved by `slide`: he is put where he truly is, on whole px. */
  lay(to: Ctx, x: number, y: number, kx: number, ky: number, slide: readonly [number, number]): void {
    const { body, cut } = this;
    if (!body) return;
    const { width: w, height: h } = body.mask;
    to.drawImage(cut.canvas, 0, 0, w, h, Math.round((body.x + body.dx - x) * kx + slide[0]), Math.round((body.y + body.dy - y) * ky + slide[1]), w * kx, h * ky);
  }

  /** The px of the picture `sx`, `sy` beside him, in his shape. */
  private take(from: OffscreenCanvas, body: Slipped, sx: number, sy: number): void {
    const { cut } = this, { width: w, height: h } = body.mask;
    cut.globalCompositeOperation = "copy";
    cut.drawImage(from, body.x - sx, body.y - sy, w, h, 0, 0, w, h);
    cut.globalCompositeOperation = "destination-in";
    cut.drawImage(body.mask, 0, 0);
  }
}
