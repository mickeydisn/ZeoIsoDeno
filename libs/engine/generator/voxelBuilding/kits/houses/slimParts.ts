/** Small shapes the trades of the houses two tiles wide share (slimHouse.ts): flat cut-outs for the tips and the fronts. */
import type { HullPrim, Primitive } from "../../../../asset/voxelEnv/types.ts";

/**
 * A flat convex piece in the plane (x, z), `t` thick around y: its outline given clockwise seen from the front (-y). At
 * three quarters from every turn of the camera, so never seen edge on.
 */
export function plate(role: string, t: number, pts: readonly (readonly [number, number])[], y = 0): HullPrim {
  const planes: HullPrim["planes"] = pts.map(([x, z], i) => {
    const [x1, z1] = pts[(i + 1) % pts.length], l = Math.hypot(x1 - x, z1 - z), nx = (z - z1) / l, nz = (x1 - x) / l;
    return [nx, 0, nz, nx * x + nz * z];
  });
  planes.push([0, 1, 0, y + t / 2], [0, -1, 0, t / 2 - y]);
  return { shape: "hull", role, planes };
}
/** A round of `n` sides in the same plane. */
export const roundel = (role: string, t: number, x: number, z: number, r: number, y = 0, n = 12): HullPrim =>
  plate(role, t, Array.from({ length: n }, (_, i) => [x - Math.cos((i / n) * 2 * Math.PI) * r, z + Math.sin((i / n) * 2 * Math.PI) * r] as const), y);
/** A bar from (x0, z0) to (x1, z1) in the same plane, `w` wide. */
export function bar(role: string, t: number, [x0, z0]: readonly [number, number], [x1, z1]: readonly [number, number], w: number, y = 0): Primitive {
  const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l * w / 2, uz = (z1 - z0) / l * w / 2;
  // clockwise for a bar that goes to the right
  const pts: [number, number][] = [[x0 - uz, z0 + ux], [x1 - uz, z1 + ux], [x1 + uz, z1 - ux], [x0 + uz, z0 - ux]];
  return plate(role, t, pts, y);
}
