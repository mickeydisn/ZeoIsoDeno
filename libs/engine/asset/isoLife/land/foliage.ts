/**
 * The painter of the natural scenery (trees, rocks, plants): a few masses covered with tufts of leaves, lit by the
 * shape of the mass and not one by one, in ramps of hues that go from a cold dark to a warm light; stones cut by
 * planes, one tone a plane, a pale line on their edges; an edge in the colour of what it goes round.
 * Everything is laid on squares of `PX` sheet px, those the pixel art look keeps (pixelCells.ts). Pure, no random.
 */
import { Raster } from "../../../raster/raster.ts";
import { projectModel } from "../../voxelEnv/render.ts";
import type { Vec3 } from "../../voxelEnv/types.ts";
import { add, ball, bar, type Poly, PX_LEVEL, PX_TILE, scale, sub, unit, yaw } from "../solid.ts";
import type { Cell } from "../sheet.ts";

/** Colours from the darkest to the lightest; take them from asset/pixelPalette.ts, or the pixel art look moves them. */
export type Ramp = readonly number[];

/** A mass of leaves: an ellipsoid of radii `r` round `at`, or a cone (foot at `at`, radius r[0], height r[2]). */
export interface Mass {
  at: Vec3;
  r: Vec3;
  cone?: boolean;
  ramp: Ramp;
  /** Width of a tuft, sheet px (9 to 14), and its length for a width of 1. */
  leaf: number;
  long?: number;
  /** Lighter or darker than the light makes it, -0.3 to 0.3. */
  lift?: number;
  /** What lies on its top (snow): the tufts looking up more than `up` (-1 to 1) take it. */
  cap?: { ramp: Ramp; up: number };
}

/** Hard things: `bark` has strokes along it, `birch` dark marks, `stone` pale edges, chips and moss, `plain` nothing. */
export interface Solid {
  faces: Poly[];
  ramp: Ramp;
  look: "bark" | "birch" | "stone" | "plain";
  /** On a stone, what covers its top and hangs over its sides (moss, snow): 4 colours. */
  moss?: Ramp;
  /** Part of the top it covers, 0 to 1 (0.82). */
  share?: number;
}

/** A blade of grass, a stalk, a frond: a line through `pts`, `wide` sheet px at its foot, thin at its tip, dark to light. */
export interface Blade {
  pts: Vec3[];
  wide: number;
  tip?: number;
  ramp: Ramp;
}

/** A small round thing always seen (fruit, flower): radius in sheet px (4 or 6), ramp of 3. */
export interface Dot {
  at: Vec3;
  r: number;
  ramp: Ramp;
}

export interface Piece {
  masses?: Mass[];
  solids?: Solid[];
  blades?: Blade[];
  dots?: Dot[];
  /** The middle and the radius of the whole crown: it rounds the light over all its masses. */
  centre?: Vec3;
  radius?: number;
}

/** Side of a square of the pixel art look, sheet px. */
const PX = 4;
/** The light comes from the left of the screen, high. */
const SUN = unit([-0.56, 0.12, 0.78]);
/** A neighbour nearer by this much (tiles) stands in front: a dark line between them. */
const STEP = 0.28;

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (v: number, max: number): number => Math.max(0, Math.min(max, v));
/** A repeatable random series, and a value of a place. */
const series = (seed: number) => () => ((seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
const grain = (x: number, y: number, z: number): number => {
  const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return h - Math.floor(h);
};
const normal = (p: Vec3[]): Vec3 => {
  const u = sub(p[1], p[0]), v = sub(p[2], p[0]);
  return unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
};

function inside(m: Mass, p: Vec3, k: number): boolean {
  const d = sub(p, m.at);
  if (!m.cone) return (d[0] / m.r[0]) ** 2 + (d[1] / m.r[1]) ** 2 + (d[2] / m.r[2]) ** 2 < k * k;
  const t = d[2] / m.r[2];
  return t > 0 && t < 1 && Math.hypot(d[0], d[1]) < m.r[0] * (1 - t) * k;
}

/** The volume of a mass, as faces. */
const body = (m: Mass, k: number, color = 0): Poly[] => m.cone ? bar(m.at, add(m.at, [0, 0, m.r[2]]), m.r[0] * k, 1, color, 10) : ball(m.at, scale(m.r, k), color, 1);

/** The plain volumes of a piece, for the shadows (plantVolume.ts) and the tests. */
export const solidsOf = (p: Piece): Poly[] => [
  ...(p.solids ?? []).flatMap((s) => s.faces),
  ...(p.masses ?? []).flatMap((m) => body(m, 1, m.ramp[2])),
  ...(p.blades ?? []).flatMap((b) => b.pts.slice(1).flatMap((to, i) => bar(b.pts[i], to, b.wide / 2, b.wide / 2.5, b.ramp[1], 4))),
];

/** `piece` seen turned by `heading` degrees, in a cell of the iso sheets (the same place as renderCell of sheet.ts). */
export function renderPiece(piece: Piece, heading: number, size: Cell): Raster {
  const { w, h } = size, cy = size.cy ?? h - 40, cx = w / 2;
  const depth = new Float32Array(w * h).fill(-1e9), color = new Int32Array(w * h).fill(-1), thin = new Uint8Array(w * h);
  const project = (p: Vec3): Vec3 => {
    const q = projectModel([p[0] / PX_TILE, p[1] / PX_TILE, p[2] / PX_LEVEL], 0);
    return [q[0] + cx - 96, q[1] + cy - 184, q[2]];
  };
  const turned = (p: Vec3) => yaw(p, heading);
  const snapX = (x: number) => Math.round((x - cx) / PX) * PX + cx, snapY = (y: number) => Math.round((y - cy) / PX) * PX + cy;
  const cellX = (x: number) => Math.floor((x - cx) / PX), cellY = (y: number) => Math.floor((y - cy) / PX);
  const put = (x: number, y: number, z: number, c: number, line = 0) => {
    if (x < 0 || y < 0 || x >= w || y >= h || z < depth[y * w + x]) return;
    depth[y * w + x] = z, color[y * w + x] = c, thin[y * w + x] = line;
  };
  const masses = (piece.masses ?? []).map((m) => ({ ...m, at: turned(m.at) }));
  const centre = turned(piece.centre ?? [0, 0, 0]), radius = piece.radius ?? 1e9;

  /** Part of the way to the sun that goes through the other masses, 0..1. */
  const shade = (p: Vec3, own: Mass | null): number => {
    let hit = 0;
    for (let t = 12; t < 120; t += 9) {
      const q = add(p, scale(SUN, t));
      if (masses.some((m) => m !== own && inside(m, q, 0.92))) hit++;
    }
    return Math.min(1, hit / 4);
  };

  function fill(v: Vec3[], paint: (x: number, y: number) => number) {
    for (let t = 1; t + 1 < v.length; t++) {
      const a = v[0], b = v[t], c = v[t + 1], area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-6) continue;
      for (let y = Math.floor(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y++) {
        for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x++) {
          const px = x + 0.5, py = y + 0.5;
          const i = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area, j = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area, l = 1 - i - j;
          if (i > -1e-6 && j > -1e-6 && l > -1e-6) put(x, y, i * a[2] + j * b[2] + l * c[2], paint(x, y));
        }
      }
    }
  }

  // ---- what is hard
  const stones: { ns: Vec3[]; tones: number[]; solid: Solid }[] = [];
  for (const s of piece.solids ?? []) {
    if (s.look === "stone") {
      // painted once all is in place: each px keeps its stone and its plane until then
      const ns: Vec3[] = [], tones: number[] = [], id = stones.push({ ns, tones, solid: s }) - 1;
      for (const f of s.faces) {
        const pts = f.pts.map(turned), n = normal(pts), d = dot(n, SUN), me = ns.push(n) - 1;
        tones.push(d > 0.72 ? 4 : d > 0.42 ? 3 : d > 0.05 ? 2 : d > -0.38 ? 1 : 0);
        fill(pts.map(project), () => 0x1000000 + id * 0x1000 + me);
      }
      continue;
    }
    for (const f of s.faces) {
      const pts = f.pts.map(turned), lit = dot(normal(pts), SUN), middle = scale(pts.reduce((a, b) => add(a, b)), 1 / pts.length);
      const last = s.ramp.length - 1, base = (lit > 0.45 ? last : lit > 0.1 ? last - 1 : last - 2) - (masses.length && shade(middle, null) > 0.5 ? 1 : 0);
      fill(pts.map(project), (x, y) => {
        if (s.look === "birch" && grain(Math.floor((x - cx) / PX / 3), cellY(y), 8) > 0.84) return s.ramp[0];
        const g = s.look === "bark" ? grain(cellX(x), Math.floor((y - cy) / (PX * 4)), 3) : 0.5;
        return s.ramp[clamp(base + (g > 0.82 ? 1 : g < 0.22 ? -1 : 0), last)];
      });
    }
  }
  paintStones(stones, { w, h, color, cellX, cellY });

  // ---- the leaves
  masses.forEach((m, mi) => {
    // what shows between the tufts: the mass itself, a tone darker than they are there
    for (const f of body(m, 0.84)) {
      const light = dot(normal(f.pts), SUN), tone = clamp(Math.floor((0.3 + 0.43 * light) / 0.84 * m.ramp.length) - 1, m.ramp.length - 1);
      fill(f.pts.map(project), () => m.ramp[tone]);
    }
    const random = series(mi * 977 + 31), long = m.long ?? 1.25, [rx, ry, rz] = m.r, last = m.ramp.length;
    const area = m.cone ? Math.PI * rx * Math.hypot(rx, rz) : 4 * Math.PI * ((rx * ry + rx * rz + ry * rz) / 3);
    const count = Math.max(6, Math.round(area / (m.leaf * m.leaf * (m.cone ? 0.5 : 0.62))));
    for (let i = 0; i < count; i++) {
      // evenly spread (golden angle), a little moved
      const u = (i + 0.5) / count, a = i * 2.399963 + random() * 0.5;
      let p: Vec3, n: Vec3;
      if (m.cone) {
        const t = 1 - Math.sqrt(u), r = rx * (1 - t) * (1 + 0.1 * Math.sin(a * 5 + mi));
        p = [Math.cos(a) * r, Math.sin(a) * r, t * rz], n = unit([Math.cos(a), Math.sin(a), rx / rz]);
      } else {
        const z = 1 - 2 * u, s = Math.sqrt(1 - z * z), b = 1 + (random() - 0.5) * 0.12;
        p = [Math.cos(a) * s * rx * b, Math.sin(a) * s * ry * b, z * rz * b], n = unit([p[0] / rx ** 2, p[1] / ry ** 2, p[2] / rz ** 2]);
      }
      p = add(turned(p), m.at), n = turned(n);
      const light = piece.centre ? unit(add(scale(n, 0.72), scale(unit(sub(p, centre)), 0.42))) : n;
      let v = 0.44 + 0.43 * dot(light, SUN) + 0.13 * n[2] + (piece.centre ? (p[2] - centre[2]) / radius * 0.1 : 0) - shade(add(p, scale(n, 5)), m) * 0.3 + (random() - 0.5) * 0.13 + (m.lift ?? 0);
      // a tier of a pine: its rim is light, the next one shades its top
      const up = (p[2] - m.at[2]) / rz;
      if (m.cone) v += up < 0.08 ? -0.04 : up < 0.36 ? 0.12 : mi === masses.length - 1 ? 0.08 : -0.24;
      const ramp = m.cap && (m.cone ? up > m.cap.up && up < 0.62 : n[2] > m.cap.up) ? m.cap.ramp : m.ramp;
      const tone = clamp(Math.floor((v - 0.14) / 0.84 * last), ramp.length - 1), width = m.leaf * (0.88 + random() * 0.3);
      // it hangs outwards and down
      const q = project(p), o = project(add(p, scale(m.cone ? unit([n[0], n[1], -0.9]) : unit(add(n, [0, 0, -0.55])), 10)));
      tuft(snapX(q[0]), snapY(q[1]), q[2] + (piece.centre ? (p[2] - centre[2]) * 0.0011 : 0), unit([o[0] - q[0], o[1] - q[1], 0]), width, width * long, ramp, tone);
    }
  });

  /** A tuft: round at its head, pointed at its tip, which is one tone darker. */
  function tuft(x0: number, y0: number, z: number, to: Vec3, wide: number, tall: number, ramp: Ramp, tone: number) {
    const reach = Math.ceil(tall / 2 + 2);
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const t = ((x + 0.5) * to[0] + (y + 0.5) * to[1]) / (tall / 2), b = Math.abs((y + 0.5) * to[0] - (x + 0.5) * to[1]);
        if (Math.abs(t) > 1 || b > wide / 2 * (t < 0 ? Math.sqrt(1 - t * t) : 1 - t * 0.85)) continue;
        put(Math.floor(x0 + x), Math.floor(y0 + y), z - 0.02 * t, ramp[Math.max(0, tone - (t > 0.3 ? 1 : 0))]);
      }
    }
  }

  // ---- blades and small round things: whole squares, so that they stay when the cell is made smaller
  const square = (x: number, y: number, z: number, c: number) => {
    for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) put(x + i, y + j, z, c, 1);
  };
  for (const b of piece.blades ?? []) {
    const q = b.pts.map(turned).map(project), spans = q.slice(1).map((to, i) => Math.hypot(to[0] - q[i][0], to[1] - q[i][1])), whole = spans.reduce((s, l) => s + l, 0) || 1;
    let gone = 0;
    spans.forEach((span, i) => {
      for (let d = 0; d <= span; d += PX / 2) {
        const t = d / (span || 1), k = (gone + d) / whole, wide = b.wide + ((b.tip ?? 1) - b.wide) * k, half = Math.max(0, Math.round((wide / PX - 1) / 2));
        const x = snapX(q[i][0] + (q[i + 1][0] - q[i][0]) * t - PX / 2), y = snapY(q[i][1] + (q[i + 1][1] - q[i][1]) * t - PX / 2), z = q[i][2] + (q[i + 1][2] - q[i][2]) * t;
        for (let e = -half; e <= half; e++) square(x + e * PX, y, z + 0.01, b.ramp[clamp(Math.floor(k * b.ramp.length) + (e < 0 ? 1 : e > 0 ? -1 : 0), b.ramp.length - 1)]);
      }
      gone += span;
    });
  }
  for (const d of piece.dots ?? []) {
    const q = project(turned(d.at)), x0 = snapX(q[0]), y0 = snapY(q[1]);
    for (let y = -d.r; y < d.r; y++) {
      for (let x = -d.r; x < d.r; x++) if ((x + 0.5) ** 2 + (y + 0.5) ** 2 < d.r ** 2 + 1) put(x0 + x, y0 + y, q[2] + 0.12, d.ramp[x + y < -d.r * 0.4 ? 2 : x + y > d.r * 0.7 ? 0 : 1]);
    }
  }
  return edged(w, h, depth, color, thin);
}

/** The px of the stones painted: one tone a plane, a pale line on the edges towards the light, chips, a dark foot, moss. */
function paintStones(stones: { ns: Vec3[]; tones: number[]; solid: Solid }[], at: { w: number; h: number; color: Int32Array; cellX: (x: number) => number; cellY: (y: number) => number }) {
  const { w, h, color } = at, own = color.slice();
  const plane = (x: number, y: number, id: number): number => {
    const k = x < 0 || y < 0 || x >= w || y >= h ? -1 : own[y * w + x] - 0x1000000;
    return k >= 0 && k >> 12 === id ? k & 0xfff : -1;
  };
  for (let i = 0; i < own.length; i++) {
    if (own[i] < 0x1000000) continue;
    const id = (own[i] - 0x1000000) >> 12, me = own[i] & 0xfff, { ns, tones, solid } = stones[id], { ramp, moss } = solid;
    const x = i % w, y = (i - x) / w, gx = at.cellX(x), gy = at.cellY(y), last = ramp.length - 1, flat = ns[me][2];
    const up = plane(x, y - PX, id), down = plane(x, y + PX, id), left = plane(x - PX, y, id);
    const turns = (o: number) => o >= 0 && o !== me && dot(ns[o], ns[me]) < 0.93;
    let tone = tones[me];
    if ((turns(down) && flat > ns[down][2] + 0.12) || up < 0 || (turns(left) && tones[left] < tone && grain(gx, gy >> 2, 9) > 0.3)) tone += up < 0 || flat > 0.55 ? 2 : 1;
    else if (grain(gx >> 1, gy, 7) > 0.94) tone--;
    else if (grain(gx >> 2, gy >> 1, 5) > 0.9) tone++;
    if (plane(x, y + PX * 2, id) < 0) tone = Math.min(tone, last) - 1;
    color[i] = ramp[clamp(tone, last)];
    if (!moss) continue;
    // it hangs over the sides by a few squares, not the same everywhere
    const over = plane(x, y - PX * (2 + Math.round((grain(gx >> 1, 1, 1) - 0.5) * 3)), id);
    if (!(flat > 0.5 || over >= 0 && ns[over][2] > 0.5) || grain(gx >> 2, gy >> 2, 2) < 1 - (solid.share ?? 0.82)) continue;
    color[i] = moss[clamp((flat > 0.5 ? 2 : 1) + (up < 0 ? 1 : 0) + (grain(gx >> 1, gy, 4) > 0.72 ? 1 : 0) - (grain(gx, gy >> 1, 6) > 0.84 ? 1 : 0), moss.length - 1)];
  }
}

/** The edge: below and on the sides, never on the top, darker and a little colder than what it goes round. A blade (`thin`) has none: it would be all edge. */
function edged(w: number, h: number, depth: Float32Array, color: Int32Array, thin: Uint8Array): Raster {
  const out = new Raster(w, h), rim = PX / 2;
  const empty = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || color[y * w + x] < 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, c = color[i];
      if (c < 0) continue;
      const behind = [[x, y - PX], [x + rim, y], [x - rim, y]].some(([a, b]) => !empty(a, b) && depth[b * w + a] - depth[i] > STEP);
      const k = thin[i] ? 1 : empty(x, y + rim) || empty(x - rim, y) || empty(x + rim, y) ? 0.72 : behind ? 0.8 : 1;
      out.data.set([(c >> 16 & 255) * k, (c >> 8 & 255) * k, Math.min(255, (c & 255) * (k < 1 ? k * 1.12 : 1)), 255], i * 4);
    }
  }
  return out;
}

/** A stone standing on the ground at `at`: a block of half sizes `r` cut by planes, so it has few, clear faces. */
export function stone(at: Vec3, r: Vec3, seed: number, cuts = 8, top = 0.8): Poly[] {
  const random = series(seed * 7919 + 13);
  let faces: Vec3[][] = [
    [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]],
    [[-1, 1, -1], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1]],
    [[1, 1, -1], [-1, 1, -1], [-1, 1, 1], [1, 1, 1]],
    [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
    [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
    [[-1, 1, -1], [1, 1, -1], [1, -1, -1], [-1, -1, -1]],
  ];
  /** Keeps what is under the plane of normal `n` at `d` from the middle. */
  const cut = (n: Vec3, d: number) => {
    const fresh: Vec3[] = [], kept: Vec3[][] = [];
    for (const f of faces) {
      const left: Vec3[] = [];
      f.forEach((a, i) => {
        const b = f[(i + 1) % f.length], da = dot(a, n) - d, db = dot(b, n) - d;
        if (da <= 0) left.push(a);
        if (da * db >= 0) return;
        const q = add(a, scale(sub(b, a), da / (da - db)));
        left.push(q), fresh.push(q);
      });
      if (left.length > 2) kept.push(left);
    }
    if (fresh.length > 2) {
      const c = scale(fresh.reduce((a, b) => add(a, b)), 1 / fresh.length), u = unit(sub(fresh[0], c));
      const v: Vec3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      const angle = (p: Vec3) => Math.atan2(dot(sub(p, c), v), dot(sub(p, c), u));
      const ring = [...fresh].sort((a, b) => angle(a) - angle(b)).filter((p, i, l) => !i || Math.hypot(...sub(p, l[i - 1])) > 1e-4);
      if (ring.length > 2) kept.push(ring);
    }
    faces = kept;
  };
  const turn = random() * 6.28;
  cut(unit([random() * 0.3 - 0.15, random() * 0.3 - 0.15, 1]), top);
  for (let i = 0; i < cuts; i++) {
    const a = turn + i * 6.28 / cuts + random() * 0.5, steep = i % 2 ? 0.75 + random() * 0.5 : 0.12 + random() * 0.2;
    cut(unit([Math.cos(a), Math.sin(a), steep]), 0.74 + random() * 0.16 - (i % 2 ? 0.02 : 0));
  }
  return faces.map((pts) => ({ color: 0x888378, pts: pts.map((p): Vec3 => [at[0] + p[0] * r[0], at[1] + p[1] * r[1], at[2] + (p[2] + 1) * r[2]]) }));
}

/** The ramps shared by the land. All of these colours are in the palette of the pixel art look. */
export const LAND_RAMPS = {
  oak: [0x25442b, 0x35592f, 0x487536, 0x69923f, 0x85b74f, 0x99c75b],
  pine: [0x25442b, 0x35592f, 0x3c5f38, 0x41683d, 0x51813a, 0x73a045],
  birch: [0x41683d, 0x5a7d36, 0x73a045, 0x8cbd53, 0x92c257, 0x99c75b],
  bark: [0x412d1f, 0x5b3f29, 0x82442e, 0xab6943],
  birchBark: [0x48494e, 0xc9c0ad, 0xe7e1d2, 0xeef3f8],
  stone: [0x48494e, 0x6b6760, 0x888378, 0xa19c93, 0xbab3a2, 0xdcd3bd],
  moss: [0x35592f, 0x51813a, 0x73a045, 0x92c257],
  snow: [0x7c8cb1, 0xb5bac2, 0xe7e1d2, 0xeef3f8],
} satisfies Record<string, Ramp>;
