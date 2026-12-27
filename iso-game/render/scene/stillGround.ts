/**
 * The ground of a view that does not move, kept as one picture of the whole canvas: a frame copies it once in place of
 * a dozen squares that lie half over one another. Made at the second picture of the same view, so a camera on the move
 * pays nothing for it, and dropped as soon as the land, a tile or the view changes.
 */
import type { GroundPictures } from "./groundPictures.ts";
import type { SceneScreen } from "./screen.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

export class StillGround {
  private ctx: Ctx | null = null;
  private of = "";
  /** The view as drawn last, all its squares being there. */
  private seen = "";
  /** Drawn pixel by pixel. */
  pixel = false;

  constructor(private ground: GroundPictures, private empty: string) {}

  /** Draws the ground over the whole canvas. True when some pictures are still to be made. */
  draw(to: Ctx, screen: SceneScreen): boolean {
    const { x, y, z } = screen.view, { w, h } = screen, key = () => `${x} ${y} ${z} ${screen.zoom} ${w} ${h} ${this.ground.version}`;
    if (this.ctx && this.of === key()) {
      to.drawImage(this.ctx.canvas, 0, 0);
      return false;
    }
    const again = this.seen === key();
    if (again && (this.ctx?.canvas.width !== w || this.ctx.canvas.height !== h)) this.ctx = new OffscreenCanvas(w, h).getContext("2d", { alpha: false })! as Ctx;
    const on = again ? this.ctx! : to;
    if (this.pixel) on.imageSmoothingEnabled = false;
    on.fillStyle = this.empty;
    on.fillRect(0, 0, w, h);
    const more = this.ground.draw(on, screen);
    this.seen = more ? "" : key();
    this.of = again && !more ? this.seen : "";
    if (again) to.drawImage(this.ctx!.canvas, 0, 0);
    return more;
  }
  /** Forgets its picture and gives the memory back. */
  drop(): void {
    this.ctx = null;
    this.of = this.seen = "";
  }
  get bytes(): number {
    return this.ctx ? this.ctx.canvas.width * this.ctx.canvas.height * 4 : 0;
  }
}
