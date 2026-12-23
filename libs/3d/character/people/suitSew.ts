/** Things sewn, strapped and fixed on a suit: each takes the bone weights of the cloth under it, so nothing floats. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Tile } from "./atlas.ts";
import { finder, type Hit, normals, type Surface } from "./suitSurface.ts";

export interface Sewn {
  g: THREE.BufferGeometry;
  tile: Tile;
  tint: number;
  kind: number;
}

/** A point of a line on the body: [a point inside, the way out]. */
export type Spot = [THREE.Vector3, THREE.Vector3];

export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** The same uneven value at the same place, 0..1. */
export const grime = (x: number, y: number, z: number) =>
  0.5 + 0.25 * (Math.sin(x * 41 + z * 17) * Math.sin(y * 33 - x * 13) + Math.sin(y * 71 + z * 59) * Math.sin(x * 83 + 1.7));

export class Sewing {
  readonly list: Sewn[] = [];
  readonly hit: (axis: THREE.Vector3, dir: THREE.Vector3, reach?: number) => Hit;

  constructor(readonly surface: Surface) {
    this.hit = finder(surface);
  }

  /** Keeps `g`; `at(i)` = the vertex of the suit its vertex i follows; `light(i)` darkens it. */
  add(g: THREE.BufferGeometry, tile: Tile, tint: number, at: number | ((i: number) => number), kind = 24, light?: (i: number) => number): void {
    const p = g.getAttribute("position"), n = p.count, joints = new Float32Array(n * 4), weights = new Float32Array(n * 4), shade = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      this.surface.skin[typeof at === "number" ? at : at(i)].forEach(([j, w], k) => (joints[i * 4 + k] = j, weights[i * 4 + k] = w));
      // a little dirt on everything
      const k = (light ? light(i) : 1) * (0.82 + 0.3 * grime(p.getX(i) * 0.6, p.getY(i) * 0.6, p.getZ(i) * 0.6));
      // what is dirty or in a hollow goes warm, never grey
      shade.set([k, k * (1 - 0.14 * Math.max(0, 1 - k)), k * (1 - 0.36 * Math.max(0, 1 - k))], i * 3);
    }
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    if (!g.getAttribute("uv")) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(joints, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(weights, 4));
    g.setAttribute("color", new THREE.BufferAttribute(shade, 3));
    this.list.push({ g, tile, tint, kind });
  }

  /** The triangles of the surface that pass `keep` (all three corners), as a piece. */
  cloth(keep: (i: number) => boolean, tile: Tile, tint: number, light: (i: number) => number, uv: (p: THREE.Vector3, i: number) => [number, number], kind = 0): void {
    const s = this.surface, n = normals(s), own = new Map<number, number>(), from: number[] = [], index: number[] = [];
    for (let t = 0; t < s.index.length; t += 3) {
      const tri = [s.index[t], s.index[t + 1], s.index[t + 2]];
      if (!tri.every(keep)) continue;
      for (const i of tri) {
        if (!own.has(i)) own.set(i, from.push(i) - 1);
        index.push(own.get(i)!);
      }
    }
    if (!index.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(from.flatMap((i) => s.p[i].toArray()), 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(from.flatMap((i) => n[i].toArray()), 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(from.flatMap((i) => uv(s.p[i], i)), 2));
    g.setIndex(index);
    this.add(g, tile, tint, (i) => from[i], kind, (i) => light(from[i]));
  }

  /** A grid laid on the cloth: `spot(u, w)` says where, `lift(u, w)` how far above; u and w go from 0 to 1. */
  laid(cols: number, rows: number, spot: (u: number, w: number) => Spot, lift: (u: number, w: number) => number, tile: Tile, tint: number, kind = 24): void {
    const position: number[] = [], uv: number[] = [], index: number[] = [], follow: number[] = [], dark: number[] = [];
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const u = c / cols, w = r / rows, [axis, dir] = spot(u, w), h = this.hit(axis, dir), up = lift(u, w);
        position.push(...h.p.addScaledVector(dir, up).toArray());
        uv.push(u, w);
        follow.push(h.i);
        // the stitched border is darker
        dark.push(c === 0 || r === 0 || c === cols || r === rows ? 0.66 : 1);
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * (cols + 1) + c, b = a + cols + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    // the faces towards the outside
    const [axis, dir] = spot(0.5, 0.5), middle = Math.floor(rows / 2) * (cols + 1) + Math.floor(cols / 2), N = g.getAttribute("normal");
    if (axis && N.getX(middle) * dir.x + N.getY(middle) * dir.y + N.getZ(middle) * dir.z < 0) {
      g.setIndex(index.map((_, i) => index[i - (i % 3) + [0, 2, 1][i % 3]]));
      g.computeVertexNormals();
    }
    this.add(g, tile, tint, (i) => follow[i], kind, (i) => dark[i]);
  }

  /** A pad with round corners, sewn around the spot `at(u, w)`, raised by `high` in its middle. */
  pad(at: (u: number, w: number) => Spot, high: number, tile: Tile, tint: number, ridges = 0, base = 0.004): void {
    const round = (u: number, w: number): [number, number] => {
      // the square squeezed into a rounded one
      const x = u * 2 - 1, y = w * 2 - 1, k = 0.3;
      return [(x * Math.sqrt(1 - k * y * y / 2) + 1) / 2, (y * Math.sqrt(1 - k * x * x / 2) + 1) / 2];
    };
    const edge = (u: number, w: number) => Math.min(1, Math.min(u, 1 - u, w, 1 - w) * 5);
    this.laid(10, 10, (u, w) => at(...round(u, w)), (u, w) => base + high * edge(u, w) * (1 - 0.35 * ridges * Math.abs(Math.sin(w * Math.PI * 3)) ), tile, tint, 8);
  }

  /** A strap along `spots`, `wide` metres, lying on the cloth. */
  strap(spots: Spot[], wide: number, tile: Tile, tint: number, high = 0.012, steps = 24): void {
    const along = (t: number): Spot => {
      const f = Math.min(spots.length - 1.0001, t * (spots.length - 1)), i = Math.floor(f), k = f - i;
      return [spots[i][0].clone().lerp(spots[i + 1][0], k), spots[i][1].clone().lerp(spots[i + 1][1], k).normalize()];
    };
    this.laid(steps, 2, (u, w) => {
      const [axis, dir] = along(u), ahead = along(Math.min(1, u + 0.02)), back = along(Math.max(0, u - 0.02));
      const side = ahead[0].clone().addScaledVector(ahead[1], 0.15).sub(back[0]).addScaledVector(back[1], -0.15).cross(dir).normalize();
      return [axis.addScaledVector(side, (w - 0.5) * wide), dir];
    }, (_, w) => w === 0.5 ? high : high * 0.6, tile, tint);
  }

  /** A solid thing fixed where the cloth is at `spot`, turned to face out, pressed `sink` metres into it. */
  fix(g: THREE.BufferGeometry, spot: Spot, tile: Tile, tint: number, sink = 0.005, anchor?: Hit): Hit {
    const h = anchor ?? this.hit(...spot), out = spot[1];
    g.rotateY(Math.atan2(out.x, out.z));
    g.translate(h.p.x - out.x * sink, h.p.y - out.y * sink, h.p.z - out.z * sink);
    this.add(g, tile, tint, h.i);
    return h;
  }

  /** A hose or a cord through `points`, each vertex following the cloth nearest to it; `ribs` rings along it. */
  hose(points: THREE.Vector3[], radius: number, tile: Tile, tint: number, ribs = 0): void {
    const curve = new THREE.CatmullRomCurve3(points), steps = Math.max(12, ribs * 4), around = 8;
    const g = new THREE.TubeGeometry(curve, steps, radius, around, false), p = g.getAttribute("position") as THREE.BufferAttribute;
    const dark: number[] = [], follow: number[] = [], s = this.surface;
    for (let r = 0; r <= steps; r++) {
      const c = curve.getPointAt(r / steps), swell = ribs ? 1 + 0.24 * (r % 2 ? -1 : 1) : 1;
      let near = 0;
      s.p.forEach((q, i) => q.distanceToSquared(c) < s.p[near].distanceToSquared(c) && (near = i));
      for (let a = 0; a <= around; a++) {
        const i = r * (around + 1) + a;
        p.setXYZ(i, c.x + (p.getX(i) - c.x) * swell, c.y + (p.getY(i) - c.y) * swell, c.z + (p.getZ(i) - c.z) * swell);
        follow[i] = near;
        dark[i] = ribs && r % 2 ? 0.55 : 1;
      }
    }
    g.computeVertexNormals();
    this.add(g, tile, tint, (i) => follow[i], 24, (i) => dark[i]);
  }
}

/** A flat shape with round corners, `deep` thick with soft edges, centred, its back at z = 0. */
export function slab(wide: number, high: number, deep: number, corner: number, bevel = 0.008): THREE.BufferGeometry {
  const s = new THREE.Shape(), x = wide / 2 - bevel, y = high / 2 - bevel, r = Math.min(corner, x, y);
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y), s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r), s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y), s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r), s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, deep - 2 * bevel), bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, bevel);
  return g;
}
