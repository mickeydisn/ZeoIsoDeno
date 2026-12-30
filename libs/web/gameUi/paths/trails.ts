/**
 * The shape of the player's paths, in numbers only (tested without a browser): how strong the trodden
 * earth is at a point, and the tiles between two places of the mouse.
 */
import type { Point } from "@iso-engine/game/types.ts";
import { segmentDistance } from "./aim.ts";

/** From the middle of a path to where nothing of it is left, in tiles; its edge is drawn at half of it. */
const REACH = 0.92;

/**
 * 0 (grass) to 1 (the middle of the path; its edge is at 0.5) at (px, pz). The path runs between the middles of its tiles:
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
  return Math.max(0, 1 - d / REACH);
}

/** The tiles from `a` to `b`, both included, one step at a time (a fast mouse skips no tile). */
export function lineTiles(a: Point, b: Point): Point[] {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: Math.round(a.x + ((b.x - a.x) * i) / Math.max(1, n)),
    y: Math.round(a.y + ((b.y - a.y) * i) / Math.max(1, n)),
  }));
}
