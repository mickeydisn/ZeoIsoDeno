/** Is a plant within the player's reach? Pure. */

/** Is a plant of tile (x, y) within `reach` tiles of the player? (The rules allow half a tile more: the same here.) */
export function inReach(player: { x: number; y: number } | null, tile: { x: number; y: number }, reach: number): boolean {
  return !player || Math.hypot(player.x - tile.x, player.y - tile.y) <= reach + 0.5;
}
