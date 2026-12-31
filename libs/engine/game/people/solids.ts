/**
 * What nobody walks through: tree trunks, rocks, buildings, other people. In numbers only (tested without
 * a browser). A mover is a disc; it is pushed out of what it touches, so it slides round a trunk instead
 * of stopping dead, and it never gets stuck: from inside something, any step outwards is allowed.
 */
export interface Disc {
  x: number;
  z: number;
  r: number;
}
export interface Box {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}
export interface Solids {
  discs: Disc[];
  boxes: Box[];
}

/** The boxes of built tiles, `m` inside their edges; tiles side by side make one wall, with no crack to slip into. */
export function tileBoxes(tiles: { x: number; y: number }[], m: number): Box[] {
  const at = new Set(tiles.map((t) => `${t.x},${t.y}`)), gap = (x: number, y: number) => at.has(`${x},${y}`) ? 0 : m;
  return tiles.map(({ x, y }) => ({ x0: x + gap(x - 1, y), z0: y + gap(x, y - 1), x1: x + 1 - gap(x + 1, y), z1: y + 1 - gap(x, y + 1) }));
}

/** How deep a disc at (x, z) of radius r is in the solids: 0 when it touches nothing. */
export function depthIn(s: Solids, x: number, z: number, r: number): number {
  let deep = 0;
  for (const d of s.discs) deep = Math.max(deep, d.r + r - Math.hypot(x - d.x, z - d.z));
  for (const b of s.boxes) {
    const dx = Math.max(b.x0 - x, 0, x - b.x1), dz = Math.max(b.z0 - z, 0, z - b.z1);
    if (dx || dz) deep = Math.max(deep, r - Math.hypot(dx, dz));
    else deep = Math.max(deep, r + Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z));
  }
  return deep > 1e-6 ? deep : 0;
}

/** Where a disc wanting to be at (x, z) ends up: pushed out of what it would enter. */
export function pushOut(s: Solids, x: number, z: number, r: number): { x: number; z: number } {
  for (let turn = 0; turn < 3; turn++) {
    let moved = false;
    for (const d of s.discs) {
      const dx = x - d.x, dz = z - d.z, l = Math.hypot(dx, dz), over = d.r + r - l;
      if (over <= 1e-6) continue;
      const k = l > 1e-6 ? over / l : 0;
      x += k ? dx * k : over;
      z += dz * k;
      moved = true;
    }
    for (const b of s.boxes) {
      const nx = Math.min(Math.max(x, b.x0), b.x1), nz = Math.min(Math.max(z, b.z0), b.z1), dx = x - nx, dz = z - nz, l = Math.hypot(dx, dz);
      if (l >= r - 1e-6) continue;
      if (l > 1e-6) {
        x = nx + (dx / l) * r;
        z = nz + (dz / l) * r;
      } else {
        // inside: out by the nearest side
        const out = [[x - b.x0, b.x0 - r, z], [b.x1 - x, b.x1 + r, z], [z - b.z0, x, b.z0 - r], [b.z1 - z, x, b.z1 + r]].sort((a, c) => a[0] - c[0])[0];
        x = out[1];
        z = out[2];
      }
      moved = true;
    }
    if (!moved) break;
  }
  return { x, z };
}
