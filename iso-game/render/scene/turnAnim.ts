/**
 * The short move of a quarter turn of the view. The flat ground turns for real round the middle of the screen (the
 * player): unflattened, turned, flattened again. The picture of before leaves as the new one comes from the other side,
 * their grounds lying on each other all the way. The player is not in them: he is put over, upright.
 */
export const TURN_MS = 300;

type Ctx = OffscreenCanvasRenderingContext2D;

export class TurnAnim {
  private old = new OffscreenCanvas(1, 1);
  private next = new OffscreenCanvas(1, 1);
  private way = 0;
  /** Null until the first picture of the new side is there: the time it takes is not taken from the move. */
  private since: number | null = null;

  get running(): boolean {
    return this.way !== 0;
  }

  /** `from`: the picture of before, without the player. `way`: quarter turns, +1 or -1 (2: two at once). */
  start(from: OffscreenCanvas, way: number): void {
    keep(this.old, from);
    this.way = way;
    this.since = null;
  }
  stop(): void {
    this.way = 0;
  }

  /** `page` holds the picture of the new side: the move is painted over it, round (x, y). */
  draw(page: Ctx, now: number, x: number, y: number): void {
    const { width: w, height: h } = page.canvas;
    this.since ??= now;
    const k = (now - this.since) / TURN_MS;
    if (k >= 1 || this.old.width !== w || this.old.height !== h) return this.stop();
    const p = k * k * (3 - 2 * k), quarter = this.way * Math.PI / 2;
    keep(this.next, page.canvas);
    const turned = (picture: OffscreenCanvas, angle: number, alpha: number) => {
      page.save();
      page.globalAlpha = alpha;
      page.translate(x, y);
      page.scale(1, 0.5);
      page.rotate(angle);
      page.scale(1, 2);
      // a little larger half way: less is left of the corners
      const grow = 1 + 0.25 * Math.sin(Math.PI * p);
      page.scale(grow, grow);
      page.drawImage(picture, -x, -y);
      page.restore();
    };
    // the still new picture stays under: never an empty corner
    turned(this.next, quarter * (1 - p), 1);
    turned(this.old, -quarter * p, 1 - p);
  }
}

function keep(to: OffscreenCanvas, from: OffscreenCanvas | HTMLCanvasElement): void {
  if (to.width !== from.width || to.height !== from.height) to.width = from.width, to.height = from.height;
  to.getContext("2d")!.drawImage(from, 0, 0);
}
