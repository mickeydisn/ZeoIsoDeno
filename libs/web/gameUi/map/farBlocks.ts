/// <reference lib="dom" />
/** The land seen from far, from the map itself: blocks of 64 x 64 tiles, a px for a tile, made once. */
import { groundColor } from "./followMath.ts";
import { landBlock } from "./land.ts";

/** A forest is darker than a meadow. */
const WOODS = 0.86;
/** Px of a side of the rough picture of all the land, about. */
const ROUGH = 320;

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

  private whole: { key: string; canvas: HTMLCanvasElement; side: number } | null = null;

  /** A rough picture of a whole square, made at once: it stands where the blocks have not come yet. */
  rough(x: number, y: number, side: number): { canvas: HTMLCanvasElement; side: number } | null {
    const key = `${x},${y},${side}`;
    if (this.whole?.key !== key) {
      const step = Math.max(1, Math.ceil(side / ROUGH)), size = Math.ceil(side / step), canvas = block(x, y, size, step);
      this.whole = canvas ? { key, canvas, side: size * step } : null;
    }
    return this.whole;
  }
}
