import { DrawContext } from "./type.ts";

/**
 * Depth-sorted sprite queue (player, entities, tile items).
 *
 * Why: tiles are painted back -> front. A sprite with a negative `off`
 * overlaps the tile(s) in front of its own tile; if it is drawn with its own
 * tile, the front tile floor is painted over it afterwards (clipped feet).
 *
 * Fix: each sprite is queued on the front-most tile its footprint touches
 * (the "owner" tile) and is flushed only once that tile's whole diagonal
 * has been painted. The draw position / level stay those of the source
 * tile, only the paint order changes.
 */

type SpriteEntry = {
  /** Footprint centre depth (xx + yy): larger = further = drawn first. */
  depth: number;
  /** Local stacking level, ascending. */
  lvl: number;
  draw: () => void;
};

const EPS = 1e-6;

export class SpriteQueue {
  private size = 0;
  private buckets: SpriteEntry[][] = [];

  reset(size: number) {
    if (this.size !== size) {
      this.size = size;
      this.buckets = Array.from({ length: size * size }, () => []);
      return;
    }
    for (const b of this.buckets) b.length = 0;
  }

  /**
   * Queue a sprite placed at tile (xx, yy) with offset `off`.
   * The owner tile is the front-most tile overlapped by the footprint,
   * unless that tile is higher than the source tile (then the front tile
   * must still hide the sprite: cliff / wall in front).
   * `srcLvl`: raw lvl of the sprite when it is not its tile's lvl (climbing).
   */
  push(
    _ctx: DrawContext,
    xx: number,
    yy: number,
    off: { x: number; y: number } | undefined,
    lvl: number,
    draw: () => void,
    srcLvl?: number,
  ) {
    const ox = off?.x ?? 0;
    const oy = off?.y ?? 0;
    const tiles = _ctx.tilesMatrix.tiles;
    srcLvl ??= tiles[xx]?.[yy]?.lvl ?? 0;

    let dx = ox < -EPS ? Math.max(-1, Math.floor(ox)) : 0;
    let dy = oy < -EPS ? Math.max(-1, Math.floor(oy)) : 0;

    // Keep inside the drawn area [1, size - 2]
    if (xx + dx < 1) dx = 0;
    if (yy + dy < 1) dy = 0;

    // Do not move in front of a higher tile (it must occlude the sprite)
    const lvlAt = (x: number, y: number) => tiles[x]?.[y]?.lvl ?? srcLvl!;
    if (dx && lvlAt(xx + dx, yy) > srcLvl) dx = 0;
    if (dy && lvlAt(xx, yy + dy) > srcLvl) dy = 0;
    if (dx && dy && lvlAt(xx + dx, yy + dy) > srcLvl) dy = 0;

    const owner = (xx + dx) * this.size + (yy + dy);
    this.buckets[owner]?.push({
      depth: xx + ox + yy + oy,
      lvl,
      draw,
    });
  }

  /** Draw every sprite owned by tile (xx, yy), back to front. */
  flush(xx: number, yy: number) {
    const bucket = this.buckets[xx * this.size + yy];
    if (!bucket || bucket.length === 0) return;
    bucket
      .sort((a, b) => (b.depth - a.depth) || (a.lvl - b.lvl))
      .forEach((s) => s.draw());
    bucket.length = 0;
  }
}
