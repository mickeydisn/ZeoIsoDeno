/**
 * The land under the picture, for the programs of the effects: one pixel per tile (its level, water or not, its kind, its road),
 * in a square of SIDE tiles that repeats. Only the squares of land that changed are sent again. Pure but for `send`.
 */
import type { LandSquare, SceneLand, Ways } from "../ground/land.ts";
import { LAND_SIDE } from "../ground/land.ts";
import { WATER } from "@iso-engine/asset/isoLife/land/landKinds.ts";
import type { SceneScreen } from "../camera/screen.ts";

/** Tiles on a side: more than the widest view shows. */
export const SIDE = 512;
/** Added to a level: a byte holds none under zero. */
export const DEEP = 60;
const ROW = SIDE / LAND_SIDE;

/** 4 bytes per tile, as WebGL reads them: line after line of y. */
export function packSquare(s: Pick<LandSquare, "levels" | "kinds" | "cx" | "cy">, ways: Ways | null = null): Uint8Array {
  const out = new Uint8Array(LAND_SIDE * LAND_SIDE * 4);
  for (let i = 0; i < LAND_SIDE; i++) {
    for (let j = 0; j < LAND_SIDE; j++) {
      const from = i * LAND_SIDE + j, to = (j * LAND_SIDE + i) * 4;
      out[to] = Math.max(0, Math.min(255, Math.round(s.levels[from]) + DEEP));
      out[to + 1] = s.kinds[from] === WATER ? 255 : 0;
      out[to + 2] = s.kinds[from];
      out[to + 3] = ways?.way(s.cx * LAND_SIDE + i, s.cy * LAND_SIDE + j) ?? 0;
    }
  }
  return out;
}

export class LandTexture {
  private held = new Map<number, LandSquare>();
  private stamps = new Map<number, number>();
  /** The levels seen on the screen. */
  low = 0;
  high = 0;
  /** Said once more when a square was sent. */
  version = 0;

  /** `send`: 16 x 16 tiles at (x, y) of the texture. */
  constructor(private land: SceneLand, private send: (x: number, y: number, bytes: Uint8Array) => void) {}

  update(screen: SceneScreen): void {
    let low = Infinity, high = -Infinity;
    const { from, to } = screen.squares(LAND_SIDE);
    for (let cx = from.cx; cx <= to.cx; cx++) {
      for (let cy = Math.max(from.cy, from.sum - cx); cy <= Math.min(to.cy, to.sum - cx); cy++) {
        if (!screen.sees(cx * LAND_SIDE, cy * LAND_SIDE, LAND_SIDE, LAND_SIDE, 40, 40)) continue;
        const s = this.land.square(cx, cy);
        if (!s) continue;
        low = Math.min(low, s.low), high = Math.max(high, s.high);
        const u = mod(cx), v = mod(cy), slot = u * ROW + v, stamp = this.land.ways?.wayStamp(cx, cy) ?? 0;
        // a square that changed is another object (land.ts)
        if (this.held.get(slot) === s && this.stamps.get(slot) === stamp) continue;
        this.held.set(slot, s), this.stamps.set(slot, stamp);
        this.send(u * LAND_SIDE, v * LAND_SIDE, packSquare(s, this.land.ways));
        this.version++;
      }
    }
    if (low <= high) this.low = Math.round(low), this.high = Math.round(high);
  }
}

const mod = (n: number): number => ((n % ROW) + ROW) % ROW;
