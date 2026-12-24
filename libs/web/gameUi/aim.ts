/**
 * Where the mouse points, in numbers only (no three.js): the ground point under a ray, the distance from a point
 * to a segment on the screen, and whether a plant is within reach. Pure, so it is tested.
 */

export interface Vec {
  x: number;
  y: number;
  z: number;
}

/**
 * The point where the ray (from `o`, toward `d`) meets the ground. The ground is a height function: we cut the ray
 * with the flat plane at a guess of the height, read the real height there, and start again (3 times is enough on
 * a gentle ground). Null when the ray goes up or the ground is not known there.
 */
export function groundPoint(o: Vec, d: Vec, heightAt: (x: number, z: number) => number | null, guess = 0): Vec | null {
  if (d.y >= -1e-4) return null;
  let y = guess;
  let p: Vec = { x: o.x, y, z: o.z };
  for (let k = 0; k < 4; k++) {
    const t = (y - o.y) / d.y;
    p = { x: o.x + d.x * t, y, z: o.z + d.z * t };
    const h = heightAt(p.x, p.z);
    if (h === null) return null;
    if (Math.abs(h - y) < 0.01) return { ...p, y: h };
    y = h;
  }
  return p;
}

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

/** A building as the mouse sees it: its tiles and how high it stands. */
export interface Block {
  id: number;
  cells: { x: number; y: number }[];
  /** The ground under it and the top of its drawing (3D heights). */
  floor: number;
  top: number;
}

/**
 * The tile of the building the ray goes through first, or null. A building hides the ground behind it: a trail
 * dragged onto its picture must end in it, not on the tile behind. A tile (x, y) covers [x, x + 1] on the ground.
 */
export function pickBlock(o: Vec, d: Vec, blocks: readonly Block[]): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null, near = Infinity;
  for (const b of blocks) {
    for (const c of b.cells) {
      const sides: [number, number, number, number][] = [[o.x, d.x, c.x, c.x + 1], [o.y, d.y, b.floor, b.top], [o.z, d.z, c.y, c.y + 1]];
      let from = 0, to = Infinity;
      for (const [at, way, low, high] of sides) {
        if (Math.abs(way) < 1e-9) {
          if (at < low || at > high) from = Infinity;
          continue;
        }
        const a = (low - at) / way, z = (high - at) / way;
        from = Math.max(from, Math.min(a, z));
        to = Math.min(to, Math.max(a, z));
      }
      if (from <= to && from < near) near = from, best = { x: c.x, y: c.y };
    }
  }
  return best;
}
