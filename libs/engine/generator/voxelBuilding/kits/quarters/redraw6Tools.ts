/** Tools of the redrawn kits of age 6 (kits6New.ts): a finished drawing cut, picked over, moved point by point. Pure. */
import { modelFaces } from "../../../../asset/voxelEnv/stylize.ts";
import { type Primitive, sheet, type Vec3 } from "./electricTools.ts";

/** What a drawing has over the height `z`: whole pieces kept, those that cross it cut there. */
export function above(prims: Primitive[], z: number): Primitive[] {
  return prims.flatMap((p) => {
    const faces = modelFaces([p]), zs = faces.flatMap((f) => f.pts.map((q) => q[2]));
    if (Math.min(...zs) >= z - 0.01) return [p];
    if (Math.max(...zs) <= z + 0.01) return [];
    return faces.flatMap((f) => {
      const cut: Vec3[] = [];
      f.pts.forEach((a, i) => {
        const b = f.pts[(i + 1) % f.pts.length];
        if (a[2] >= z) cut.push(a);
        if (a[2] >= z !== b[2] >= z) { const t = (z - a[2]) / (b[2] - a[2]); cut.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z]); }
      });
      const s = cut.length > 2 ? sheet(f.role, cut) : null;
      return s ? [s] : [];
    });
  });
}
/** The middle of a piece and its colour: enough to tell it in a drawing. */
export interface Seen { role: string; x: number; y: number; z: number; low: number; high: number }
export const seen = (p: Primitive): Seen => {
  const faces = modelFaces([p]), pts = faces.flatMap((f) => f.pts), mid = (k: 0 | 1 | 2) => (Math.min(...pts.map((q) => q[k])) + Math.max(...pts.map((q) => q[k]))) / 2;
  return { role: faces[0]?.role ?? "", x: mid(0), y: mid(1), z: mid(2), low: Math.min(...pts.map((q) => q[2])), high: Math.max(...pts.map((q) => q[2])) };
};
/** The drawing without the pieces `is` tells. */
export const without = (prims: Primitive[], is: (s: Seen) => boolean): Primitive[] => prims.filter((p) => !is(seen(p)));
/** Every point of a drawing sent elsewhere, straight pieces staying straight; `mirror`: the map turns left into right. `paint` may change a colour. */
export const remap = (prims: Primitive[], to: (p: Vec3) => Vec3, mirror = false, paint = (role: string) => role): Primitive[] =>
  modelFaces(prims).flatMap((f) => { const pts = f.pts.map((p) => to(p)), s = sheet(paint(f.role), mirror ? pts.reverse() : pts, 0.02); return s ? [s] : []; });
