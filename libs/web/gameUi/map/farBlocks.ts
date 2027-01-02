/// <reference lib="dom" />
/** The land seen from far, from the map itself: blocks of 64 x 64 tiles, a px for a tile, made once. */
import { groundColor } from "./followMath.ts";
import { landBlock } from "./land.ts";

/** A forest is darker than a meadow. */
const WOODS = 0.86;
/** Px of a side of the rough picture of all the land, about. */
const ROUGH = 320;
/** Px of a side of what is made of it at a time: a frame has room for one. */
const PART = 64;

/** The square of `size` px from the tile (x, y), in the colours of this map. */
const block = (x: number, y: number, size: number, step = 1) =>
  landBlock(x, y, size, (map, wet, rise, plant) => {
    const c = groundColor(map, wet, rise);
    return plant ? [c[0] * WOODS, c[1] * WOODS, c[2] * WOODS] : c;
  }, step);

export class FarBlocks {
  static readonly SIDE = 64;
  private kept = new Map<string, HTMLCanvasElement>();

  get(bx: number, by: number): HTMLCanvasElement | null {
    return this.kept.get(`${bx},${by}`) ?? null;
  }

  /** Makes a block; false: the page gave no map. */
  draw(bx: number, by: number): boolean {
    const { SIDE } = FarBlocks, made = block(bx * SIDE, by * SIDE, SIDE);
    this.kept.set(`${bx},${by}`, made ?? document.createElement("canvas"));
    return !!made;
  }

  private whole: { key: string; canvas: HTMLCanvasElement; side: number; step: number; done: number } | null = null;

  /** A rough picture of a whole square: it stands where the blocks have not come yet. */
  rough(): { canvas: HTMLCanvasElement; side: number } | null {
    return this.whole;
  }

  /** Makes one more part of the rough picture of this square, a row after the other; false: all is there, or there is no map. */
  roughen(x: number, y: number, side: number): boolean {
    const key = `${x},${y},${side}`;
    if (this.whole?.key !== key) {
      const step = Math.max(1, Math.ceil(side / ROUGH)), size = Math.ceil(side / step), canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      this.whole = { key, canvas, side: size * step, step, done: 0 };
    }
    const { canvas, step } = this.whole!, n = Math.ceil(canvas.width / PART), at = this.whole!.done;
    if (at >= n * n) return false;
    const px = at % n * PART, py = Math.floor(at / n) * PART;
    // a px more, drawn over by the next part: the light of a tile comes from the one under it
    const part = block(x + px * step, y + py * step, PART + 1, step);
    this.whole!.done = part ? at + 1 : n * n;
    if (part) canvas.getContext("2d")!.drawImage(part, px, py);
    return !!part;
  }
}
