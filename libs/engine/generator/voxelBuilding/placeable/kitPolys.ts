import type { Vec3 } from "../../../asset/voxelEnv/types.ts";

/** A little more saturated than the 3D, as the iso sheets are. */
export function vivid(c: Vec3): number {
  const grey = (c[0] + c[1] + c[2]) / 3;
  const [r, g, b] = c.map((v) => Math.round(Math.max(0, Math.min(1, grey + (v - grey) * 1.2)) * 255));
  return (r << 16) | (g << 8) | b;
}

