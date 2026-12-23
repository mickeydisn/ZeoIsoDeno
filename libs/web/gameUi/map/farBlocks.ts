/// <reference lib="dom" />
/** The land seen from far, from the map itself: blocks of 64 x 64 tiles, a px for a tile, made once. */
import { groundColor } from "./followMath.ts";
import { landBlock } from "./land.ts";

/** A forest is darker than a meadow. */
const WOODS = 0.86;

export class FarBlocks {
  static readonly SIDE = 64;
  private kept = new Map<string, HTMLCanvasElement>();

  get(bx: number, by: number): HTMLCanvasElement | null {
    return this.kept.get(`${bx},${by}`) ?? null;
  }

  /** Makes a block; false: the page gave no map. */
  draw(bx: number, by: number): boolean {
    const { SIDE } = FarBlocks, made = landBlock(bx * SIDE, by * SIDE, SIDE, (map, wet, rise, plant) => {
      const c = groundColor(map, wet, rise);
      return plant ? [c[0] * WOODS, c[1] * WOODS, c[2] * WOODS] : c;
    });
    this.kept.set(`${bx},${by}`, made ?? document.createElement("canvas"));
    return !!made;
  }
}
