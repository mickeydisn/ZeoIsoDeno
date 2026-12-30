/** Faces cut at the edges of the tiles, for the scenes drawn tile by tile (dungeonScene.ts, outpostScene.ts). Pure. */

/** A point: x, y in tiles, z up. */
export type V = [number, number, number];

/** The part of a face on one side of the plane `axis` = `v`: above it (`sign` 1) or below (-1). */
export function cut(pts: V[], axis: 0 | 1, v: number, sign: 1 | -1): V[] {
  const out: V[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], da = (a[axis] - v) * sign, db = (b[axis] - v) * sign;
    if (da >= 0) out.push(a);
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) out.push(a.map((c, j) => c + ((b[j] - c) * da) / (da - db)) as V);
  }
  return out;
}

const EPS = 1e-6;

/** The tiles a face reaches along one axis; flat on an edge, it goes to the tile behind it. */
export function span(pts: V[], axis: 0 | 1, back: number): [number, number] {
  const lo = Math.min(...pts.map((p) => p[axis])), hi = Math.max(...pts.map((p) => p[axis]));
  if (hi - lo < 4 * EPS) return [Math.floor(lo + back * 4 * EPS), Math.floor(lo + back * 4 * EPS)];
  return [Math.floor(lo + EPS), Math.floor(hi - EPS)];
}

/** Which way is into the solid, along x and y: against the normal of the face. */
export function behind([a, b, c]: V[]): [number, number] {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return [-Math.sign(u[1] * w[2] - u[2] * w[1]), -Math.sign(u[2] * w[0] - u[0] * w[2])];
}
