/**
 * Where the mouse points, in numbers only: the distance from a point to a segment on the screen, and whether a plant is within reach. Pure, so it is tested.
 */

/** Distance from the point (px, py) to the segment (ax, ay)-(bx, by). */
export function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Is a plant of tile (x, y) within `reach` tiles of the player? (The rules allow half a tile more: the same here.) */
export function inReach(player: { x: number; y: number } | null, tile: { x: number; y: number }, reach: number): boolean {
  return !player || Math.hypot(player.x - tile.x, player.y - tile.y) <= reach + 0.5;
}
