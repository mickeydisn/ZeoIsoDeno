/** Round things seen from above, shared by the worked buildings of ages 7 to 9: rings, fans, tanks. */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rod } from "../camp/camp.ts";
import { box, cyl } from "../drawing/hameauOutils.ts";

/** A flat ring of `n` thick segments around (x, y) at height z. */
export function ring(role: string, x: number, y: number, z: number, r: number, t: number, n = 14): Primitive[] {
  const at = (a: number): Vec3 => [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
  return Array.from({ length: n }, (_, i) => rod(at((i / n) * Math.PI * 2 - 0.03), at(((i + 1) / n) * Math.PI * 2 + 0.03), t, t, role, 6));
}

/** A big fan lying flat: wide pale blades and a hub, inside its casing ring (the ring stays, the blades turn). */
export function blades(role: string, x: number, y: number, z: number, r: number, n = 4): Primitive[] {
  const out: Primitive[] = [cyl("wIron", r * 0.24, 0.09, x, y, z - 0.02, 8)];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(box(role, r * 0.9, r * 0.34, 0.035, x + Math.cos(a) * r * 0.52, y + Math.sin(a) * r * 0.52, z, a));
  }
  return out;
}

/** A ball tank on four legs, with a pale band and a cap. */
export function sphereTank(role: string, x: number, y: number, r: number, z: number): Primitive[] {
  const out: Primitive[] = [{ shape: "blob", detail: 2, role, jitter: 0, seed: 1, pos: [x, y, z + r], rot: [0, 0, 0], scale: [r, r, r] }];
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(rod([x + dx * r * 0.78, y + dy * r * 0.78, 0.05], [x + dx * r * 0.55, y + dy * r * 0.55, z + r * 0.8], 0.05, 0.05, "wIron", 6));
  out.push(...ring("wIronHi", x, y, z + r, r * 1.01, 0.035), cyl("wIron", r * 0.24, 0.1, x, y, z + r * 1.93, 8));
  return out;
}
