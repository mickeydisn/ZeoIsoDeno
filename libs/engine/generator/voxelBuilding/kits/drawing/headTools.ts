/**
 * Tools of the heads: the trades that end a wing of a hall (`Head`), three tiles wide and `d` long. The front looks to N
 * (y = -d/2), the last row (y up to d/2) joins the hall behind it, wall to wall and roof to roof. `hallRows` gives rows of
 * the very hall it joins, so the seam always fits. Models as in researchTools.ts. Pure.
 */
import { modelFaces } from "../../../../asset/voxelEnv/stylize.ts";
import { type Model, moved, type Primitive, type Rng, sheet, type Vec3 } from "../research/researchTools.ts";

/** One drawing, three tiles wide, `d` long. */
export const head = (d: number, draw: (rng: Rng) => Primitive[]): Model => ({ w: 3, d, parts: { Head: draw } });

/**
 * Rows (0, 1 or 2) of the straight part of a hall, laid one after the other along y from `y0`, each one tile long. What
 * lies in a row is kept whole, what crosses its edge is cut there. `part` "End": its row 0 is the front of the hall.
 */
export function hallRows(hall: Model, rows: readonly number[], y0: number, part = "Line", rng: Rng = () => 0.5): Primitive[] {
  const line = hall.parts[part](rng).map((p) => {
    const faces = modelFaces([p]), ys = faces.flatMap((f) => f.pts.map((q) => q[1]));
    return { p, faces, lo: Math.min(...ys), hi: Math.max(...ys) };
  });
  return rows.flatMap((row, n) => {
    const a = row - 1.5, b = row - 0.5, out: Primitive[] = [];
    for (const { p, faces, lo, hi } of line) {
      if (hi <= a + 0.02 || lo >= b - 0.02) continue;
      if (lo >= a - 0.02 && hi <= b + 0.02) { out.push(p); continue; }
      for (const f of faces) {
        const cut = clipY(clipY(f.pts, a, 1), b, -1), s = cut.length > 2 ? sheet(f.role, cut) : null;
        if (s) out.push(s);
      }
    }
    return moved(out, 0, y0 + n - a);
  });
}
/** A flat face cut at the plane y = `at`: what is over it (`side` 1) or under it (-1). */
function clipY(pts: Vec3[], at: number, side: 1 | -1): Vec3[] {
  const out: Vec3[] = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], a = (p[1] - at) * side, b = (q[1] - at) * side;
    if (a >= 0) out.push(p);
    if (a >= 0 !== b >= 0) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, at, p[2] + (q[2] - p[2]) * t]); }
  });
  return out;
}

/** A wall across x between y0 and y1 (both sides seen), `half` wide each way: from `z`, its shoulders at `e`, its point at `a`. */
export const gableY = (role: string, half: number, y0: number, y1: number, e: number, a: number, z = 0): Primitive =>
  ({ shape: "hull", role, planes: [[0, -1, 0, -y0], [0, 1, 0, y1], [0, 0, -1, -z], [-1, 0, 0, half], [1, 0, 0, half], [(a - e) / half, 0, 1, a], [-(a - e) / half, 0, 1, a]] });

/** A round-headed face of half width `r` springing at `s`, on the plane y, about `x`, from `z`. Seen from the front. */
export function archFace(role: string, r: number, s: number, y: number, z = 0, x = 0): Primitive[] {
  const pts: Vec3[] = [[x - r, y, z], [x + r, y, z], ...Array.from({ length: 13 }, (_, i): Vec3 => { const a = (i / 12) * Math.PI; return [x + Math.cos(a) * r, y, s + Math.sin(a) * r]; })];
  const p = sheet(role, pts, 0.02);
  return p ? [p] : [];
}
