/// <reference lib="dom" />
/**
 * The player's paths in wood, over the trodden earth (works.ts draws it). Three styles:
 * "paves": end-grain blocks packed tight; "refendus": split logs laid across; "planches": thick planks
 * on two stringers. The pieces are built from the shape of the path (trails.ts), so a diagonal, a bend
 * or a crossing has no stairs, no hole and no doubled corner. One merged mesh per square of tiles.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { pathStrength } from "../../../libs/web/gameUi/trails.ts";
import type { WoodStyle } from "../../../libs/web/gameUi/settings.ts";

let style: WoodStyle = "planches";
export const woodStyle = (): WoodStyle => style;
export function setWoodStyle(s: WoodStyle): void {
  style = s;
}

type On = (x: number, y: number) => boolean;
type XZ = [number, number];

/** Half the width of the wood, in tiles. */
const HALF = 0.37;
/** The wood stands this much over the trodden earth, or the earth sheet hides it. */
const LIFT = 0.026;
/** Side of one mesh, in tiles. */
const SQUARE = 12;
/** Weathered wood, muted: the browns of the buildings, some of them gone grey. */
const WOODS = [0x6e5a45, 0x5f4e3c, 0x796651, 0x54453a, 0x6c6254, 0x76604a, 0x5c554a].map((c) => new THREE.Color(c));
const WORN = new THREE.Color(0x8c8270), SOIL = new THREE.Color(0x564330), BEAM = new THREE.Color(0x46372a), SHADE = new THREE.Color(0x14241f);
const GRASS = [0x59652a, 0x6f7a34, 0x485322, 0x7c7a3c].map((c) => new THREE.Color(c));

const hash = (a: number, b: number, c = 0): number => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Grain along the piece, or rings and a split on the end grain (aGrain: along, across, seed; seed < 0: end grain). */
const MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
MATERIAL.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec3 aGrain;\nvarying vec3 vGrain;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGrain = aGrain;");
  sh.fragmentShader = sh.fragmentShader
    .replace("#include <common>", `#include <common>
varying vec3 vGrain;
float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`)
    .replace("#include <color_fragment>", `#include <color_fragment>
  if (vGrain.z > 0.0) {
    vec2 g = vec2(vGrain.x * 4.0, vGrain.y * 46.0) + vGrain.z * 91.0;
    float n = wNoise(g) * 0.65 + wNoise(g * vec2(3.0, 2.0)) * 0.35;
    diffuseColor.rgb *= 0.8 + 0.4 * n;
    diffuseColor.rgb *= 1.0 - 0.34 * smoothstep(0.72, 0.8, wNoise(g * vec2(0.6, 0.5) + 17.0));
  } else if (vGrain.z < 0.0) {
    vec2 g = vGrain.xy;
    float r = length(g) + (wNoise(g * 22.0 - vGrain.z * 50.0) - 0.5) * 0.035;
    diffuseColor.rgb *= 0.98 - 0.17 * smoothstep(0.55, 0.9, fract(r * 34.0 + wNoise(g * 9.0) * 0.6));
    diffuseColor.rgb *= 1.0 - 0.3 * (1.0 - smoothstep(0.012, 0.03, r));
    float a = atan(g.y, g.x) - vGrain.z * 40.0;
    diffuseColor.rgb *= 1.0 - 0.35 * (1.0 - smoothstep(0.004, 0.01, abs(sin(a * 0.5)) * r)) * step(0.01, r);
    diffuseColor.rgb *= 0.88 + 0.24 * wNoise(g * 60.0 - vGrain.z * 70.0);
  }`);
};

interface Piece {
  /** Outline seen from above. */
  poly: XZ[];
  /** Direction of the grain. */
  ax: XZ;
  /** Height of the top over the ground, and how far the bevel goes down. */
  h: number;
  drop: number;
  /** Width of the bevel along and across the grain. */
  along: number;
  across: number;
  color: THREE.Color;
  seed: number;
  end?: boolean;
  /** Shade of the lower edge of the bevel, and rise of the middle. */
  edge?: number;
  crown?: number;
}

interface Buffers {
  pos: number[];
  col: number[];
  grain: number[];
}

class Builder {
  private squares = new Map<string, Buffers>();
  private c = new THREE.Color();

  constructor(private on: On, private height: (x: number, z: number) => number, private over: On) {}

  private square(x: number, z: number): Buffers {
    const key = `${Math.floor(x / SQUARE)},${Math.floor(z / SQUARE)}`;
    let b = this.squares.get(key);
    if (!b) this.squares.set(key, b = { pos: [], col: [], grain: [] });
    return b;
  }

  /** Height of the ground, the same over a whole bridge tile (the bed of the river does not bend the deck). */
  private ground(x: number, z: number): number {
    return this.height(x, z) + (this.over(Math.floor(x), Math.floor(z)) ? 0.06 : 0);
  }

  /** A bevelled piece: top fan, bevel, sides. Worn pale in the middle of the way, earthy and sunk at its edges. */
  piece(p: Piece): void {
    const n = p.poly.length;
    let cx = 0, cz = 0, area = 0;
    for (let i = 0; i < n; i++) {
      const [x, z] = p.poly[i], [x1, z1] = p.poly[(i + 1) % n];
      cx += x / n, cz += z / n, area += x * z1 - x1 * z;
    }
    const poly = area < 0 ? [...p.poly].reverse() : p.poly;
    const [ax, az] = p.ax;
    const local = (x: number, z: number): XZ => [(x - cx) * ax + (z - cz) * az, (z - cz) * ax - (x - cx) * az];
    let du = 0, dv = 0;
    for (const [x, z] of poly) {
      const [u, v] = local(x, z);
      du = Math.max(du, Math.abs(u)), dv = Math.max(dv, Math.abs(v));
    }
    const ku = 1 - Math.min(0.6, p.along / (du || 1)), kv = 1 - Math.min(0.75, p.across / (dv || 1));
    const inner: XZ[] = poly.map(([x, z]) => {
      const [u, v] = local(x, z);
      return [cx + u * ku * ax - v * kv * az, cz + u * ku * az + v * kv * ax];
    });
    const b = this.square(cx, cz), tilt = (hash(cx, cz, 5) - 0.5) * 0.014;
    const put = (x: number, z: number, lift: number, shade: number) => {
      const s = pathStrength(x, z, this.on), sunk = clamp((0.68 - s) / 0.16), worn = clamp((s - 0.72) / 0.24);
      this.c.copy(p.color).lerp(WORN, worn * 0.34).lerp(SOIL, sunk * 0.55).multiplyScalar(shade);
      b.pos.push(x, this.ground(x, z) + lift * (1 - sunk * 0.55), z);
      b.col.push(this.c.r, this.c.g, this.c.b);
      const [u, v] = local(x, z);
      b.grain.push(u, v, p.end ? -(0.05 + p.seed) : 0.05 + p.seed);
    };
    const h = p.h + tilt + LIFT, low = h - p.drop, edge = p.edge ?? 0.66, crown = p.crown ?? 0.006;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      put(cx, cz, h + crown, 1), put(...inner[j], h, 1), put(...inner[i], h, 1);
      put(...inner[i], h, 1), put(...inner[j], h, 1), put(...poly[j], low, edge);
      put(...inner[i], h, 1), put(...poly[j], low, edge), put(...poly[i], low, edge);
      if (low > 0.012) {
        put(...poly[i], low, 0.6), put(...poly[j], low, 0.6), put(...poly[j], -0.02, 0.4);
        put(...poly[i], low, 0.6), put(...poly[j], -0.02, 0.4), put(...poly[i], -0.02, 0.4);
      }
    }
  }

  /** A few blades of grass, bent their own way. */
  tuft(x: number, z: number, seed: number): void {
    const b = this.square(x, z), y = this.height(x, z) + 0.02;
    for (let i = 0; i < 8; i++) {
      const a = hash(x, z, i) * Math.PI * 2, r = 0.035 * hash(z, x, i), tall = 0.08 + 0.09 * hash(seed, i);
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, lean = tall * 0.6;
      const c = GRASS[Math.floor(hash(seed, i, 3) * GRASS.length)];
      for (const [vx, vy, vz] of [[px - 0.022, y, pz], [px + 0.022, y, pz], [px + Math.cos(a) * lean, y + tall, pz + Math.sin(a) * lean]]) {
        b.pos.push(vx, vy, vz);
        b.col.push(c.r, c.g, c.b);
        b.grain.push(0, 0, 0);
      }
    }
  }

  meshes(shadows: boolean): THREE.Group {
    const group = new THREE.Group();
    for (const b of this.squares.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(b.col, 3));
      g.setAttribute("aGrain", new THREE.Float32BufferAttribute(b.grain, 3));
      // lit as if seen from above on both sides: flat faces, no dark back face
      g.computeVertexNormals();
      const normals = g.getAttribute("normal") as THREE.BufferAttribute;
      for (let i = 0; i < normals.count; i++) if (normals.getY(i) < 0) normals.setXYZ(i, -normals.getX(i), -normals.getY(i), -normals.getZ(i));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, MATERIAL);
      mesh.receiveShadow = shadows;
      group.add(mesh);
    }
    return group;
  }
}

/**
 * The middle lines of the path, smoothed. Tiles are joined as in pathStrength; at a fork only the straightest
 * pair of ways goes through, the others stop against it (no two layers of wood on one spot).
 */
export function wayLines(tiles: { x: number; y: number }[], on: On): XZ[][] {
  const key = (x: number, y: number) => `${x},${y}`;
  const next = new Map<string, string[]>(), at = new Map<string, XZ>();
  const see = (x: number, y: number) => {
    const k = key(x, y);
    if (next.has(k)) return;
    at.set(k, [x + 0.5, y + 0.5]);
    const list: string[] = [];
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (on(x + dx, y + dy) && !(dx && dy && (on(x + dx, y) || on(x, y + dy)))) list.push(key(x + dx, y + dy));
    }
    next.set(k, list);
  };
  for (const t of tiles) see(t.x, t.y);
  // a tile next to the asked ones (bridge and land) ends the line there
  for (const list of [...next.values()]) for (const k of list) see(...k.split(",").map(Number) as XZ);
  // what lies further than that tile is not known here: a road longer than one block must not break the drawing
  for (const [k, list] of next) next.set(k, list.filter((m) => next.has(m)));
  const pair = new Map<string, string>();
  for (const [k, list] of next) {
    if (list.length < 2) continue;
    const [x, z] = at.get(k)!;
    let best = 2, a = "", b = "";
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const p = at.get(list[i])!, q = at.get(list[j])!;
        const dot = ((p[0] - x) * (q[0] - x) + (p[1] - z) * (q[1] - z)) / (Math.hypot(p[0] - x, p[1] - z) * Math.hypot(q[0] - x, q[1] - z));
        if (dot < best - 1e-9) best = dot, a = list[i], b = list[j];
      }
    }
    pair.set(`${k}|${a}`, b).set(`${k}|${b}`, a);
  }
  const used = new Set<string>(), lines: XZ[][] = [];
  const walk = (from: string, to: string) => {
    const keys = [from];
    for (let a = from, b = to; b && !used.has(`${a}|${b}`);) {
      used.add(`${a}|${b}`).add(`${b}|${a}`);
      keys.push(b);
      const c = pair.get(`${b}|${a}`);
      a = b, b = c ?? "";
    }
    const pts = keys.map((k) => [...at.get(k)!] as XZ);
    // an end of the road goes a little further; a way stopping at a fork stops at the edge of the other one
    const end = (i: number, i1: number, k: string, k1: string) => {
      if (pair.has(`${k}|${k1}`)) return;
      const d = next.get(k)!.length > 1 ? -HALF - 0.02 : 0.33;
      const dx = pts[i][0] - pts[i1][0], dz = pts[i][1] - pts[i1][1], l = Math.hypot(dx, dz);
      pts[i] = [pts[i][0] + (dx / l) * d, pts[i][1] + (dz / l) * d];
    };
    const n = keys.length - 1;
    end(0, 1, keys[0], keys[1]);
    end(n, n - 1, keys[n], keys[n - 1]);
    lines.push(smooth(pts));
  };
  for (const [k, list] of next) for (const m of list) if (!pair.has(`${k}|${m}`) && !used.has(`${k}|${m}`)) walk(k, m);
  for (const [k, list] of next) for (const m of list) if (!used.has(`${k}|${m}`)) walk(k, m); // loops
  for (const [k, list] of next) {
    const [x, z] = at.get(k)!;
    if (!list.length) lines.push(smooth([[x - 0.33, z], [x + 0.33, z]]));
  }
  return lines;
}

/** Points every 0.05 along the line, its corners rounded, its two ends kept. */
function smooth(pts: XZ[]): XZ[] {
  let line: XZ[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.05));
    for (let k = 1; k <= n; k++) line.push([x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]);
  }
  for (let pass = 0; pass < 3; pass++) {
    line = line.map((p, i) => {
      const w = Math.min(10, i, line.length - 1 - i);
      let x = 0, z = 0;
      for (let k = i - w; k <= i + w; k++) x += line[k][0], z += line[k][1];
      return w ? [x / (2 * w + 1), z / (2 * w + 1)] : p;
    });
  }
  return line;
}

/** Point and direction at `s` along a line. */
function along(line: XZ[], lengths: number[], s: number): { x: number; z: number; tx: number; tz: number } {
  let i = 1;
  while (i < line.length - 1 && lengths[i] < s) i++;
  const [x0, z0] = line[i - 1], [x1, z1] = line[i], d = lengths[i] - lengths[i - 1] || 1, f = clamp((s - lengths[i - 1]) / d);
  return { x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, tx: (x1 - x0) / d, tz: (z1 - z0) / d };
}

/** Cuts a line into stretches of `from` to `from + more`, `gap` apart, and lays one thing on each. */
function stretches(line: XZ[], from: number, more: number, gap: number, seed: number, lay: (a: ReturnType<typeof along>, b: ReturnType<typeof along>, i: number) => void): void {
  const lengths = [0];
  for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = lengths[lengths.length - 1];
  for (let s = 0, i = 0; s < total - 0.04; i++) {
    let w = from + more * hash(seed, i, 1);
    if (total - s - w < from * 0.7) w = total - s;
    lay(along(line, lengths, s + gap / 2), along(line, lengths, s + w - gap / 2), i);
    s += w;
  }
}

const side = (p: { x: number; z: number; tx: number; tz: number }, v: number): XZ => [p.x - p.tz * v, p.z + p.tx * v];
const woodOf = (a: number, b: number): THREE.Color => WOODS[Math.floor(hash(a, b, 9) * WOODS.length)];

/** Planks or split logs across the lines; the planks lie on two stringers. */
function across(b: Builder, lines: XZ[][], planks: boolean): void {
  for (const line of lines) {
    const seed = line[0][0] * 13 + line[0][1] * 7 + line.length;
    if (planks) {
      stretches(line, 0.45, 0.35, 0.01, seed + 3, (p, q) => {
        for (const v of [-HALF - 0.005, HALF - 0.075]) {
          b.piece({ poly: [side(p, v), side(q, v), side(q, v + 0.08), side(p, v + 0.08)], ax: [p.tx, p.tz], h: 0.034, drop: 0.012, along: 0.008, across: 0.008, color: BEAM, seed: hash(seed, v) });
        }
      });
    }
    stretches(line, planks ? 0.2 : 0.13, planks ? 0.12 : 0.09, planks ? 0.035 : 0.006, seed, (p, q, i) => {
      const half = (k: number) => planks ? HALF - 0.11 + 0.09 * hash(seed, i, k) : HALF - 0.08 + 0.13 * hash(seed, i, k);
      const l = half(2) + (hash(seed, i, 3) - 0.5) * 0.06, r = half(4) + (hash(seed, i, 12) - 0.5) * 0.06;
      const skew = (hash(seed, i, 5) - 0.5) * 0.09, rough = (k: number) => (hash(seed, i, k) - 0.5) * 0.07;
      const mid = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, tx: p.tx, tz: p.tz };
      // broken ends: three points at each, never square
      const outline: XZ[] = [side(p, -l - rough(6)), side(mid, -l + rough(7)), side(q, -l + skew), side(q, r + rough(9)), side(mid, r + rough(8)), side(p, r - skew)];
      const n = Math.hypot(p.tz + q.tz, p.tx + q.tx) || 1;
      b.piece({
        poly: outline,
        ax: [-(p.tz + q.tz) / n, (p.tx + q.tx) / n],
        h: (planks ? 0.066 : 0.078) + 0.012 * hash(seed, i, 10),
        drop: planks ? 0.012 : 0.05,
        edge: planks ? 0.7 : 0.36,
        crown: planks ? 0.003 : 0.014,
        along: planks ? 0.014 : 0.02,
        across: planks ? 0.012 : 0.062,
        color: woodOf(seed, i),
        seed: hash(seed, i, 11),
      });
    });
  }
}

/** End-grain blocks: a jittered honeycomb over the whole world, cells of uneven size, kept where the path is. */
function blocks(b: Builder, tiles: { x: number; y: number }[], on: On): void {
  const STEP = 0.27, ROW = STEP * 0.866;
  const site = (i: number, j: number) => ({
    x: (i + (j & 1) / 2 + (hash(i, j, 1) - 0.5) * 0.5) * STEP,
    z: (j + (hash(i, j, 2) - 0.5) * 0.5) * ROW,
    w: (hash(i, j, 3) - 0.5) * STEP * STEP * 0.7,
  });
  const done = new Set<string>();
  for (const t of tiles) {
    for (let j = Math.floor((t.y - 0.1) / ROW); j <= Math.ceil((t.y + 1.1) / ROW); j++) {
      for (let i = Math.floor((t.x - 0.2) / STEP); i <= Math.ceil((t.x + 1.1) / STEP); i++) {
        const key = `${i},${j}`;
        if (done.has(key)) continue;
        done.add(key);
        const s = site(i, j);
        if (pathStrength(s.x, s.z, on) < 0.61 + (hash(i, j, 4) - 0.5) * 0.1) continue;
        let poly: XZ[] = [[s.x - STEP, s.z - STEP], [s.x + STEP, s.z - STEP], [s.x + STEP, s.z + STEP], [s.x - STEP, s.z + STEP]];
        for (let dj = -2; dj <= 2; dj++) {
          for (let di = -2; di <= 2; di++) {
            if (!di && !dj) continue;
            const o = site(i + di, j + dj), nx = o.x - s.x, nz = o.z - s.z, d2 = nx * nx + nz * nz;
            const limit = d2 * (0.5 + (s.w - o.w) / (2 * d2)) - 0.006 * Math.sqrt(d2);
            poly = cut(poly, (x, z) => (x - s.x) * nx + (z - s.z) * nz - limit);
          }
        }
        if (poly.length < 3) continue;
        const turn = hash(i, j, 6) * Math.PI;
        b.piece({
          poly,
          ax: [Math.cos(turn), Math.sin(turn)],
          h: 0.042 + 0.022 * hash(i, j, 7),
          drop: 0.026,
          along: 0.017,
          across: 0.017,
          color: woodOf(i, j),
          edge: 0.5,
          seed: hash(i, j, 8),
          end: true,
        });
      }
    }
  }
}

/** The part of a convex outline where `f` is negative. */
function cut(poly: XZ[], f: (x: number, z: number) => number): XZ[] {
  const out: XZ[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(...a), fb = f(...b);
    if (fa <= 0) out.push(a);
    if (fa * fb < 0) {
      const k = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
  }
  return out;
}

/** Under the wood of a bridge: a dark bed, two beams and posts in the water. */
function underBridge(b: Builder, lines: XZ[][], over: On): void {
  for (const line of lines) {
    stretches(line, 0.32, 0, 0, line.length, (p, q, i) => {
      if (!over(Math.floor((p.x + q.x) / 2), Math.floor((p.z + q.z) / 2))) return;
      const ax: XZ = [p.tx, p.tz], flat = { ax, along: 0.004, across: 0.004, color: BEAM, seed: 0.3 };
      b.piece({ ...flat, poly: [side(p, -0.31), side(q, -0.31), side(q, 0.31), side(p, 0.31)], h: 0.012, drop: 0.008 });
      // the shadow of the deck on the water, to the south
      const low = (pt: XZ): XZ => [pt[0] + 0.1, pt[1] + 0.17];
      b.piece({ ...flat, color: SHADE, poly: [side(p, -0.36), side(q, -0.36), side(q, 0.36), side(p, 0.36)].map(low), h: -0.05, drop: 0.001 });
      for (const v of [-HALF - 0.05, HALF - 0.05]) {
        b.piece({ ...flat, poly: [side(p, v), side(q, v), side(q, v + 0.1), side(p, v + 0.1)], h: 0.05, drop: 0.012 });
        const x = side(p, v + 0.05)[0], z = side(p, v + 0.05)[1], post: XZ[] = [[x - 0.065, z - 0.065], [x + 0.065, z - 0.065], [x + 0.065, z + 0.065], [x - 0.065, z + 0.065]];
        if (i % 3 === 1) b.piece({ ...flat, poly: post, h: 0.2, drop: 0.02, along: 0.02, across: 0.02, end: true });
      }
    });
  }
}

/** The wood of every path tile (`over`: the tiles on water); null when there is no path. */
export function woodPaths(tiles: { x: number; y: number }[], on: On, height: (x: number, z: number) => number, over: On, shadows: boolean, as: WoodStyle = style): THREE.Group | null {
  if (!tiles.length) return null;
  const b = new Builder(on, height, over), lines = wayLines(tiles, on);
  underBridge(b, lines, over);
  if (as === "paves") blocks(b, tiles, on);
  else across(b, lines, as === "planches");
  // grass creeping in from the sides
  for (const t of tiles) {
    if (over(t.x, t.y)) continue;
    for (let j = -1; j < 8; j++) {
      for (let i = -1; i < 8; i++) {
        const x = t.x + (i + hash(t.x * 8 + i, t.y * 8 + j)) / 7, z = t.y + (j + hash(t.y * 8 + j, t.x * 8 + i)) / 7;
        const s = pathStrength(x, z, on);
        // only from this tile, so that two tiles never plant the same spot twice
        if (s > 0.46 && s < 0.63 && Math.floor(x) === t.x && Math.floor(z) === t.y && hash(x, z, 2) < 0.3 + 0.5 * hash(Math.floor(x * 1.7), Math.floor(z * 1.7), 4) - 0.15) b.tuft(x, z, hash(z, x, 3));
      }
    }
  }
  return b.meshes(shadows);
}
