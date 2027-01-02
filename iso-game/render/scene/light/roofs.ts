/**
 * The decks people pass under (`SceneSprite.roof`), by tile, and the place in the order of drawing of who walks by one.
 *
 * A deck of tile sum t = x + y is painted a little farther than its tile, so that what runs on it goes over it. Its
 * beam is high: it only reaches the head of a walker who stands farther than it does. So who stands nearer than the
 * deck's tile (x + y > t) must be painted before it, under it; who stands on t or nearer the eye keeps its place.
 */
import type { SceneSprite } from "@iso-game/protocol/scene.ts";
import { tileKey } from "../ground/land.ts";

/** How far behind its tile a walker under a deck is sorted: farther than the deck and the frame of its gallery. */
const UNDER = 0.45;
/** Closer to the tile sum than this, one stands on it. */
const LEVEL_WITH = 0.02;

export class Roofs {
  /** Of each tile with a deck: how many sprites of it lie there. */
  private tiles = new Map<number, number>();

  get size(): number {
    return this.tiles.size;
  }

  /** `by`: 1 when the sprite comes, -1 when it goes. */
  count(s: SceneSprite, by: 1 | -1): void {
    if (!s.roof) return;
    const key = tileKey(Math.round(s.x), Math.round(s.y)), n = (this.tiles.get(key) ?? 0) + by;
    if (n > 0) this.tiles.set(key, n);
    else this.tiles.delete(key);
  }

  /** The depth of who stands at (x, y): x + y, or farther when a deck beside him must cover him. */
  depth(x: number, y: number): number {
    const own = x + y, rx = Math.round(x), ry = Math.round(y);
    let depth = own;
    for (let i = rx - 1; i <= rx + 1; i++) {
      for (let j = ry - 1; j <= ry + 1; j++) {
        if (i + j < own - LEVEL_WITH && i + j + UNDER > depth && this.tiles.has(tileKey(i, j))) depth = i + j + UNDER;
      }
    }
    return depth;
  }
}
