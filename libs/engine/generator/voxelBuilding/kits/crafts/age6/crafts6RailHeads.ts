/**
 * The wheel the works of age 6 share. Pure.
 */
import { type Primitive, rod, type Vec3 } from "../../quarters/electricTools.ts";

/** A wheel on an axle along x or y: its tyre, its hub. */
export const wheel = (x: number, y: number, z: number, r: number, axis: "x" | "y", w = 0.07): Primitive[] => {
  const p = (d: number): Vec3 => axis === "x" ? [x + d, y, z] : [x, y + d, z];
  return [rod(p(-w / 2), p(w / 2), r, r, "nav6", 12), rod(p(-w / 2 - 0.012), p(w / 2 + 0.012), r * 0.66, r * 0.66, "chr6", 12), rod(p(-w / 2 - 0.028), p(w / 2 + 0.028), r * 0.22, r * 0.22, "nav6B", 8)];
};

