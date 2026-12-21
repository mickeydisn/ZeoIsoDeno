/**
 * The shape of the player's paths, in numbers only (tested without a browser): how strong the trodden
 * earth is at a point, and the tiles between two places of the mouse.
 */
import type { Point } from "@iso-engine/game/types.ts";
import { segmentDistance } from "./aim.ts";

/** Half width of a path, and of its soft edge, in tiles. */
const HALF = 0.34, SOFT = 0.2;

/**
 * 0 (grass) to 0.95 (trodden earth) at (px, pz). The path runs between the middles of its tiles:
 * neighbours by a side are joined, and by a corner when no side already joins them.
 */
export function pathStrength(px: number, pz: number, on: (x: number, y: number) => boolean): number {
  const tx = Math.floor(px), ty = Math.floor(pz);
  let d = Infinity;
  for (let y = ty - 1; y <= ty + 1; y++) {
    for (let x = tx - 1; x <= tx + 1; x++) {
      if (!on(x, y)) continue;
      d = Math.min(d, Math.hypot(px - x - 0.5, pz - y - 0.5));
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        if (!on(x + dx, y + dy) || (dx && dy && (on(x + dx, y) || on(x, y + dy)))) continue;
        d = Math.min(d, segmentDistance(px, pz, x + 0.5, y + 0.5, x + dx + 0.5, y + dy + 0.5));
      }
    }
  }
  // an uneven edge, always the same at the same place
  const rough = 0.06 * Math.sin(px * 5.1 + pz * 2.3) + 0.04 * Math.sin(pz * 9.7 - px * 3.9);
  return 0.95 * Math.max(0, Math.min(1, (HALF + SOFT + rough - d) / SOFT));
}

/** The tiles from `a` to `b`, both included, one step at a time (a fast mouse skips no tile). */
export function lineTiles(a: Point, b: Point): Point[] {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: Math.round(a.x + ((b.x - a.x) * i) / Math.max(1, n)),
    y: Math.round(a.y + ((b.y - a.y) * i) / Math.max(1, n)),
  }));
}
