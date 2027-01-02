/** The profile of a path going up one level, shared by its pictures and by whoever walks on it. Pure. */

export type ClimbShape = "full" | "half" | "fill";

/** Steps of a stone way up over its length. */
export const CLIMB_STEPS = 4;

/** The height (0 to 1 level) at `t` of the tile, 0 at its low side and 1 where it meets the upper one. */
export function climbAt(t: number, shape: ClimbShape, stepped = false): number {
  const v = Math.max(0, Math.min(1, shape === "half" ? 2 * t - 1 : t));
  return stepped ? Math.round(v * CLIMB_STEPS) / CLIMB_STEPS : v;
}
