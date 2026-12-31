/** Where the right of the screen is on the ground: what is laid along the screen (signs, figures, bars of life) reads it. The fixed view, unless the camera is behind the player (behind.ts). */
export const facing = { x: Math.SQRT1_2, y: -Math.SQRT1_2 };

/** The view looks that way, radians on the ground; none: the fixed one. */
export function faces(yaw = Math.PI / 4): void {
  facing.x = Math.sin(yaw), facing.y = -Math.cos(yaw);
}
