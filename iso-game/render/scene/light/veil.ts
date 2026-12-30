/**
 * The plants that stand in front of what must stay in sight (a sprite with `clear`, the building in hand): they are
 * drawn half transparent. The tiles are worked out again only when one of these sprites changes. Pure.
 */
import type { SceneSprite } from "@iso-game/protocol/scene.ts";
import { tileKey } from "../ground/land.ts";

/** Alpha of such a plant. */
export const VEILED = 0.3;
/** Alpha of a hill painted again in front of such a thing: the thing shows through, the relief still reads. */
export const HILL_SEEN_THROUGH = 0.4;
/** Alpha of a plant that stands behind a hill. */
export const BEHIND_HILL = 0.5;
/** A tree is about 7 half tiles high on the screen: one farther in front does not reach the thing. */
const TALL = 7;

type Box = Pick<SceneSprite, "x" | "y" | "w" | "h">;

/** The tiles in front of a footprint whose tree covers what stands on it. */
function tilesBefore({ x, y, w, h }: Box, add: (key: number) => void): void {
  const x0 = Math.round(x), y0 = Math.round(y);
  for (let i = -TALL; i < w; i++) {
    for (let j = -TALL; j < h; j++) {
      // in front of its sides, near enough, and in the same column of the screen
      if ((i < 0 || j < 0) && -(Math.min(i, 0) + Math.min(j, 0)) <= TALL && i - j <= w && j - i <= h) add(tileKey(x0 + i, y0 + j));
    }
  }
}

export class Veil {
  private known = new Map<string, SceneSprite>();
  private still = new Set<number>();
  private now = new Set<number>();

  /** Before each picture. `moving`: what changes place all the time (the player, the building in hand). */
  begin(sprites: Iterable<SceneSprite>, moving: Box[]): void {
    let n = 0, same = true;
    const clear: SceneSprite[] = [];
    for (const s of sprites) {
      if (!s.clear) continue;
      n++;
      clear.push(s);
      if (this.known.get(s.id) !== s) same = false;
    }
    if (!same || n !== this.known.size) {
      this.known = new Map(clear.map((s) => [s.id, s]));
      this.still.clear();
      for (const s of clear) tilesBefore(s, (k) => this.still.add(k));
    }
    this.now.clear();
    for (const m of moving) tilesBefore(m, (k) => this.now.add(k));
  }

  alpha(x: number, y: number): number {
    if (!this.still.size && !this.now.size) return 1;
    const key = tileKey(x, y);
    return this.still.has(key) || this.now.has(key) ? VEILED : 1;
  }
}
