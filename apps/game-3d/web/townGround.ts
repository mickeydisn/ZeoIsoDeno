/**
 * The ground of a hamlet, a village or a burg: trodden earth with ruts, straw and stones, soft edges in the
 * grass; in a burg, paving stones that do not repeat, gutters and grass between them. Only the drawing.
 */
import { hash, Tris } from "./crops.ts";

type P = [number, number, number];
export interface GroundPlan {
  /** Tile "x,y" -> anything: the paved tiles. */
  paving: Record<string, unknown>;
  cobbles: boolean;
  /** The line of the street: the carts leave two ruts along it (none with cobbles: two gutters). */
  street: { z: number; half: number };
}

/** Value noise, 0 to 1. */
function noise(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, s = u * u * (3 - 2 * u), w = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - w) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * w;
}

export function groundGeometry(p: GroundPlan, height: (x: number, z: number) => number) {
  const t = new Tris();
  const paved = (i: number, j: number) => p.paving[`${i},${j}`] ? 1 : 0;
  /** How trodden a point is: the four tiles around, plus noise at the edge. */
  const cover = (x: number, z: number): number => {
    const a = x - 0.5, b = z - 0.5, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j;
    const c = (paved(i, j) * (1 - u) + paved(i + 1, j) * u) * (1 - v) + (paved(i, j + 1) * (1 - u) + paved(i + 1, j + 1) * u) * v;
    return c + (noise(x * 2.3, z * 2.3) - 0.5) * 0.7;
  };
  const near = new Set<string>();
  for (const k of Object.keys(p.paving)) {
    const [i, j] = k.split(",").map(Number);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) near.add(`${i + a},${j + b}`);
  }
  const rut = (z: number) => p.cobbles ? 0 : Math.max(0, 1 - Math.abs(Math.abs(z - p.street.z) - 0.42) / 0.14);
  const alpha = (x: number, z: number) => Math.max(0, Math.min(1, (cover(x, z) - 0.25) * 2.2));
  const up = (x: number, z: number, d = 0): P => [x, height(x, z) + 0.05 + d, z];
  const N = 6;
  for (const k of near) {
    const [i, j] = k.split(",").map(Number);
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
      const x0 = i + a / N, x1 = i + (a + 1) / N, z0 = j + b / N, z1 = j + (b + 1) / N;
      const al = [alpha(x0, z0), alpha(x1, z0), alpha(x1, z1), alpha(x0, z1)];
      if (al.every((v) => v <= 0)) continue;
      const tone = (x: number, z: number) => {
        const v = 0.78 + 0.3 * noise(x * 0.9, z * 0.9) + 0.16 * noise(x * 4, z * 4);
        return v * (1 - 0.24 * rut(z + (noise(x * 1.5, 7) - 0.5) * 0.16));
      };
      const hex = p.cobbles ? "#5b5344" : "#8a6c48";
      const c = [tone(x0, z0), tone(x1, z0), tone(x1, z1), tone(x0, z1)];
      t.tri(up(x0, z0), up(x1, z1), up(x1, z0), hex, [c[0], c[2], c[1]], [0, 0, 0], [al[0], al[2], al[1]]);
      t.tri(up(x0, z0), up(x0, z1), up(x1, z1), hex, [c[0], c[3], c[2]], [0, 0, 0], [al[0], al[3], al[2]]);
    }
  }
  for (const k of Object.keys(p.paving)) {
    const [i, j] = k.split(",").map(Number);
    if (p.cobbles) cobbles(t, p, i, j, up, paved);
    // pebbles, straw, and tufts of grass at the edges
    for (let n = 0; n < (p.cobbles ? 2 : 9); n++) {
      const x = i + hash(i * 3 + n, j), z = j + hash(j * 5 + n, i), r = hash(n + i, j * 2), s = 0.02 + 0.035 * hash(i, n + j);
      const edge = !paved(i - 1, j) || !paved(i + 1, j) || !paved(i, j - 1) || !paved(i, j + 1);
      if (p.cobbles ? true : edge && r < 0.35) tuft(t, up(x, z), r);
      else if (r < 0.65 && !p.cobbles) {
        const a = r * 40, dx = Math.cos(a) * 0.09, dz = Math.sin(a) * 0.09;
        t.tri(up(x - dx, z - dz, 0.008), up(x + dx, z + dz, 0.012), up(x + dz * 0.2, z - dx * 0.2, 0.008), "#c9ab66", 0.8 + r * 0.5, [0, 0, 0], [1, 1, 1]);
      } else {
        const top = up(x, z, s * 0.8);
        for (let c = 0; c < 5; c++) {
          const a = c * 1.2566, b = a + 1.2566;
          t.tri(up(x + Math.cos(a) * s, z + Math.sin(a) * s), top, up(x + Math.cos(b) * s, z + Math.sin(b) * s), "#9c968a", 0.75 + 0.1 * c, [0, 0, 0], [1, 1, 1]);
        }
      }
    }
  }
  return t.geometry();
}

function tuft(t: Tris, at: P, r: number): void {
  const [x, y, z] = at;
  for (let c = 0; c < 4; c++) {
    const dx = (hash(c, x) - 0.5) * 0.1, dz = (hash(z, c) - 0.5) * 0.1;
    t.tri([x - 0.018, y, z + dz * 0.3], [x + 0.018, y, z], [x + dx, y + 0.06 + 0.07 * r, z + dz], c % 2 ? "#6f8c3a" : "#5c7a34", 1, [0, 0, 0.4], [1, 1, 1]);
  }
}

/** The stones of one tile: rows of uneven width, each stone its own shape; the street keeps two gutters. */
function cobbles(t: Tris, p: GroundPlan, i: number, j: number, up: (x: number, z: number, d?: number) => P, paved: (i: number, j: number) => number): void {
  for (let row = 0; row < 3; row++) {
    const z = j + (row + 0.5) / 3;
    const gutter = !paved(i, Math.floor(p.street.z - p.street.half - 0.5)) && Math.abs(Math.abs(z - p.street.z) - (p.street.half - 0.25)) < 0.13;
    if (gutter) {
      for (let s = 0; s < 2; s++) {
        const x0 = i + s / 2, x1 = x0 + 0.5;
        t.tri(up(x0, z - 0.1, 0.008), up(x1, z + 0.1, 0.008), up(x1, z - 0.1, 0.008), "#35332e", 1, [0, 0, 0], [1, 1, 1]);
        t.tri(up(x0, z - 0.1, 0.008), up(x0, z + 0.1, 0.008), up(x1, z + 0.1, 0.008), "#3e3c36", 1, [0, 0, 0], [1, 1, 1]);
      }
      continue;
    }
    let x = i + hash(i, j * 3 + row) * 0.2 - 0.05;
    while (x < i + 0.95) {
      const w = 0.2 + 0.2 * hash(x * 13, z * 7), cx = x + w / 2, cz = z + (hash(cx, z) - 0.5) * 0.06;
      x += w + 0.025;
      if (hash(cz * 9, cx * 5) < 0.06) {
        tuft(t, up(cx, cz), hash(cx, cz));
        continue;
      }
      const shade = 0.78 + 0.3 * hash(cz, cx), hex = ["#837d70", "#76726a", "#8c8170", "#6d6a63"][Math.floor(hash(cx * 3, cz * 3) * 4)];
      const mid = up(cx, cz, 0.035), rim: P[] = [];
      for (let c = 0; c < 6; c++) {
        const a = c * 1.047 + hash(cx, c) * 0.5, r = 0.82 + 0.3 * hash(c, cz);
        rim.push(up(cx + Math.cos(a) * w * 0.55 * r, cz + Math.sin(a) * 0.17 * r, 0.012));
      }
      for (let c = 0; c < 6; c++) t.tri(rim[c], mid, rim[(c + 1) % 6], hex, shade * (0.92 + 0.03 * c), [0, 0, 0], [1, 1, 1]);
    }
  }
}
