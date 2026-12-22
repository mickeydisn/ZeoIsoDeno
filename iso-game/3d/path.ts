/**
 * A line through points (tiles and height), walked by distance. Pure: used by
 * the moving things (movers.ts) and the belts (belts.ts).
 */
export interface Point {
  x: number;
  y: number;
  z: number;
}

/** Length of the line, in units. */
export function pathLength(points: Point[]): number {
  let l = 0;
  for (let i = 1; i < points.length; i++) l += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y, points[i].z - points[i - 1].z);
  return l;
}

/** The place at share `t` (0 to 1) of the line, and the heading there (radians round the vertical, 0 towards +x). */
export function pointAt(points: Point[], t: number): Point & { yaw: number } {
  if (points.length < 2) return { ...(points[0] ?? { x: 0, y: 0, z: 0 }), yaw: 0 };
  let left = Math.min(1, Math.max(0, t)) * pathLength(points);
  for (let i = 1;; i++) {
    const a = points[i - 1], b = points[i], l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (left <= l || i === points.length - 1) {
      const k = l ? Math.min(1, left / l) : 0;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(-(b.z - a.z), b.x - a.x) };
    }
    left -= l;
  }
}
