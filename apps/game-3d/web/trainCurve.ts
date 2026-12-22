/**
 * The shape of the track, shared by the rails and the trains: inside a tile the line goes from the
 * middle of one edge to the middle of the other, bent at the corners.
 */
export interface Spot {
  x: number;
  z: number;
  /** Heading: atan2(dx, dz). */
  yaw: number;
}

export const tileOf = (k: string) => {
  const [x, y] = k.split(",").map(Number);
  return { x: x + 0.5, z: y + 0.5 };
};

/** `u` from 0 (edge towards `a`) to 1 (edge towards `b`) through the tile `at`. */
export function bend(a: { x: number; z: number }, at: { x: number; z: number }, b: { x: number; z: number }, u: number): Spot {
  const p = { x: (a.x + at.x) / 2, z: (a.z + at.z) / 2 }, q = { x: (b.x + at.x) / 2, z: (b.z + at.z) / 2 }, v = 1 - u;
  return {
    x: v * v * p.x + 2 * v * u * at.x + u * u * q.x,
    z: v * v * p.z + 2 * v * u * at.z + u * u * q.z,
    yaw: Math.atan2(v * (at.x - p.x) + u * (q.x - at.x), v * (at.z - p.z) + u * (q.z - at.z)),
  };
}

/** The point `s` tiles along the way of a train (tile `i` is at index i). */
export function along(tiles: string[], s: number): Spot {
  const i = Math.max(0, Math.min(tiles.length - 1, Math.round(s)));
  const at = tileOf(tiles[i]);
  const mirror = (o: { x: number; z: number }) => ({ x: 2 * at.x - o.x, z: 2 * at.z - o.z });
  const a = i > 0 ? tileOf(tiles[i - 1]) : mirror(tileOf(tiles[i + 1] ?? tiles[i]));
  const b = i < tiles.length - 1 ? tileOf(tiles[i + 1]) : mirror(a);
  return bend(a, at, b, Math.max(0, Math.min(1, s - i + 0.5)));
}
