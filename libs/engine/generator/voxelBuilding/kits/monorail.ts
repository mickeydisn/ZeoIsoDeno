/**
 * The monorail, in the colours of the glass house (age 4, researchTools.ts): the beam and its rounded bends and
 * climbs, its stone and iron pylons, the cars and the end of the line (the stations: monorailStation.ts).
 * A tile is one unit, a level of ground a third (26 px, as the paths climb). The under side of the beam stays
 * DECK above the ground: people and porters pass. Not yet an archetype. Pure.
 */
import { box, cyl, type Primitive, rock, rod, type Vec3 } from "./researchTools.ts";

export const DECK = 1;
export const BEAM = 0.16;
export const STEP = 1 / 3;
/** The floor of the cars and of the platforms, above the under side of the beam. */
export const FLOOR = BEAM + 0.1;

type Plane = [number, number, number, number];
const hull = (role: string, planes: Plane[]): Primitive => ({ shape: "hull", role, planes, pos: [0, 0, 0] });
export const ball = (role: string, x: number, y: number, z: number, rx: number, rz = rx) => rock(role, x, y, z, rx, rx, rz, () => 0.5, 0, 1);

/** Primitives drawn around the origin along x, set at `at`, turned by `yaw`, their +x end raised by `pitch`. */
export function place(prims: Primitive[], at: Vec3, yaw = 0, pitch = 0): Primitive[] {
  const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return prims.map((p) => {
    const [x, y, z] = p.pos ?? [0, 0, 0], [a, b, g] = p.rot ?? [0, 0, 0], u = x * cp - z * sp;
    return { ...p, pos: [at[0] + u * c - y * s, at[1] + u * s + y * c, at[2] + x * sp + z * cp] as Vec3, rot: [a, b - pitch, g + yaw] as Vec3 };
  });
}

// ---------- the line: straight runs and bends, rounded in plan and in height ----------

export type Run = { go: number } | { turn: 1 | -1; radius: number };

/**
 * The line from `from` (heading +x), its under side following `rise` ([distance along the line, height]), the
 * breaks of that profile rounded over `soft` tiles. `frame(d)`: the place, the way and the slope at distance d.
 */
export function route(from: [number, number], runs: Run[], rise: [number, number][], soft = 0.9) {
  const flat: [number, number, number][] = [[from[0], from[1], 0]];
  let [x, y] = from, way = 0, d = 0;
  for (const r of runs) {
    const len = "go" in r ? r.go : (r.radius * Math.PI) / 2, n = Math.ceil(len / 0.09), step = len / n;
    for (let i = 0; i < n; i++) {
      const turn = "go" in r ? 0 : (r.turn * step) / r.radius, chord = turn ? 2 * r_(r) * Math.sin(Math.abs(turn) / 2) : step;
      x += Math.cos(way + turn / 2) * chord, y += Math.sin(way + turn / 2) * chord, way += turn, d += step;
      flat.push([x, y, d]);
    }
  }
  const line = (s: number) => {
    const i = rise.findIndex(([a]) => a > s);
    if (i < 0) return rise[rise.length - 1][1];
    if (i === 0) return rise[0][1];
    const [a, za] = rise[i - 1], [b, zb] = rise[i];
    return za + ((zb - za) * (s - a)) / (b - a);
  };
  const height = (s: number) => Array.from({ length: 21 }, (_, i) => line(s + soft * (i / 20 - 0.5))).reduce((a, b) => a + b) / 21;
  const points: Vec3[] = flat.map(([px, py, s]) => [px, py, height(s)]);
  const frame = (s: number): { at: Vec3; yaw: number; pitch: number } => {
    const i = Math.max(1, flat.findIndex((p) => p[2] >= s)), a = flat[i - 1], b = flat[i], k = (s - a[2]) / (b[2] - a[2]);
    return { at: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, height(s)], yaw: Math.atan2(b[1] - a[1], b[0] - a[0]), pitch: Math.atan(height(s + 0.3) / 0.6 - height(s - 0.3) / 0.6) };
  };
  return { points, frame, length: d };
}
const r_ = (r: Run) => "radius" in r ? r.radius : 0;

/** A band along the line through `pts`: `u0` to `u1` across, `w0` to `w1` up, cut at the half angle at each point. */
export type Ends = [[number, number], [number, number]];
export function band(role: string, pts: readonly Vec3[], u0: number, u1: number, w0: number, w1: number, ends?: Ends): Primitive[] {
  const dirs = pts.slice(1).map((b, i) => { const a = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { t: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], s: (b[2] - a[2]) / l }; });
  const mitre = (i: number): [number, number] => {
    if (ends && (i === 0 || i === dirs.length)) { const [ex, ey] = ends[i ? 1 : 0], l = Math.hypot(ex, ey); return [ex / l, ey / l]; }
    const a = dirs[Math.max(0, i - 1)].t, b = dirs[Math.min(dirs.length - 1, i)].t, x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y);
    return [x / l, y / l];
  };
  return dirs.map(({ t: [tx, ty], s }, i) => {
    const a = pts[i], b = pts[i + 1], nx = -ty, ny = tx, side = nx * a[0] + ny * a[1], along = s * (tx * a[0] + ty * a[1]), [ax, ay] = mitre(i), [bx, by] = mitre(i + 1);
    return hull(role, [
      [nx, ny, 0, side + u1], [-nx, -ny, 0, -side - u0],
      [-s * tx, -s * ty, 1, a[2] + w1 - along], [s * tx, s * ty, -1, -(a[2] + w0) + along],
      [-ax, -ay, 0, -(ax * a[0] + ay * a[1])], [bx, by, 0, bx * b[0] + by * b[1]],
    ]);
  });
}

/** Across the beam: [role, half width, from, to]. The top is where the cars run. */
const LAYERS: [string, number, number, number][] = [["stWoodD", 0.12, 0, 0.032], ["stWood", 0.08, 0.032, 0.108], ["stOrange", 0.13, 0.108, 0.134], ["stPlank", 0.105, 0.134, 0.148], ["iron", 0.03, 0.148, BEAM]];
export const beam = (pts: readonly Vec3[], ends?: Ends): Primitive[] => LAYERS.flatMap(([role, half, lo, hi]) => band(role, pts, -half, half, lo, hi, ends));

// ---------- the pylons ----------

/** A pylon on the tile's middle, from the ground `g` to the under side of the beam `top`: a timber trestle on stone. */
export function pylon(x: number, y: number, g: number, top: number, yaw = 0): Primitive[] {
  const h = top - g, low = 0.13, high = h - 0.1, bays = Math.max(2, Math.round((high - low) / 0.36)), step = (high - low) / bays;
  const half = (z: number) => 0.18 - 0.065 * ((z - low) / (high - low));
  const corner = (sx: number, sy: number, z: number): Vec3 => [sx * half(z), sy * half(z), z];
  const out: Primitive[] = [
    box("stStoneB", 0.46, 0.46, 0.045, 0, 0, 0), ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => box("stStone", 0.15, 0.15, 0.1, sx * 0.16, sy * 0.16, 0.045))),
    box("stDark", 0.07, 0.07, high - low, 0, 0, low),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => rod(corner(sx, sy, low), corner(sx, sy, high), 0.038, 0.034, "stWood", 4))),
  ];
  // each bay: its crossed braces on the four faces and the ring that ties its top
  for (let i = 0; i < bays; i++) {
    const a = low + i * step, b = a + step;
    for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
      out.push(rod(corner(p[0], p[1], a + 0.02), corner(q[0], q[1], b - 0.02), 0.019, 0.019, "stWoodB", 4), rod(corner(q[0], q[1], a + 0.02), corner(p[0], p[1], b - 0.02), 0.019, 0.019, "stWoodB", 4),
        rod(corner(p[0], p[1], b), corner(q[0], q[1], b), 0.024, 0.024, i === bays - 1 ? "stWoodD" : "stOrangeD", 4), ball("iron", ...corner(p[0], p[1], b), 0.03, 0.022));
    }
  }
  // the head: the cap, the orange board and the saddle under the beam, held by two knees
  out.push(box("stWoodB", 0.31, 0.31, 0.04, 0, 0, high), box("stOrange", 0.35, 0.35, 0.028, 0, 0, high + 0.032), box("stWoodD", 0.27, 0.4, 0.045, 0, 0, h - 0.045),
    ...[-1, 1].map((s) => rod([0, s * half(high - 0.2), high - 0.2], [0, s * 0.19, h - 0.04], 0.026, 0.026, "stOrangeD", 4)));
  return place(out, [x, y, g], yaw);
}

// ---------- the gallery: the line above a street, people pass under it ----------

/** Where the post of the gallery stands, from the middle of its tile, both ways. */
const CORNER = 0.455;

/**
 * One post of the gallery, at the (+x, +y) corner of its tile, from the ground to `h` (the under side of the beam):
 * a stone foot, iron bands, and a curved bracket that leans to the middle. The game sets it four times, turned.
 */
export function galleryPost(h: number): Primitive[] {
  const c = CORNER, from = h - 0.3;
  // the bracket: a quarter of a round from the post up to the frame
  const arc = (k: number): Vec3 => { const q = (k / 6) * (Math.PI / 2), d = c - 0.015 - 0.17 * (1 - Math.cos(q)); return [d, d, from + (h - 0.035 - from) * Math.sin(q)]; };
  return [
    box("stStoneB", 0.09, 0.09, 0.035, c, c, 0), box("stStone", 0.088, 0.088, 0.06, c, c, 0.035), box("iron", 0.09, 0.09, 0.03, c, c, 0.095),
    box("stWood", 0.08, 0.08, h - 0.185, c, c, 0.125), box("iron", 0.09, 0.09, 0.022, c, c, from), box("iron", 0.09, 0.09, 0.022, c, c, 0.34),
    box("stOrange", 0.09, 0.09, 0.025, c, c, h - 0.085),
    ...Array.from({ length: 6 }, (_, i) => rod(arc(i), arc(i + 1), 0.022, 0.022, "iron", 4)),
    rod(arc(2), [c - 0.02, c - 0.02, h - 0.09], 0.011, 0.011, "iron", 4), ball("stOchre", ...arc(0), 0.028),
  ];
}

/** The frame that ties the four posts under the beam at `h`: a ring from corner to corner and two thin crossed ties. */
export function galleryFrame(h: number): Primitive[] {
  const c = CORNER;
  return [0, 1, 2, 3].flatMap((q) => place([
    box("stWoodD", 2 * c, 0.06, 0.055, 0, c, h - 0.06), box("stOrange", 2 * c, 0.075, 0.012, 0, c, h - 0.012),
    box("stWoodB", 0.09, 0.09, 0.065, c, c, h - 0.065), ball("iron", c, c, h - 0.012, 0.022, 0.012),
    rod([0, 0, h - 0.035], [c, c, h - 0.035], 0.02, 0.02, "stWoodB", 4),
  ], [0, 0, 0], q * (Math.PI / 2)));
}

/** The end of the line: two iron stops across the beam and a red lamp, the beam ending at x, under side z. */
export function buffer(x: number, y: number, z: number): Primitive[] {
  const f = z + BEAM;
  return [
    box("stWoodD", 0.09, 0.34, BEAM + 0.02, x, y, z - 0.01), box("stOrange", 0.1, 0.35, 0.02, x, y, f),
    ...[-0.13, 0.13].flatMap((d) => [rod([x, y + d, f], [x, y + d, f + 0.3], 0.03, 0.026, "stWoodB", 8), rod([x, y + d, f + 0.2], [x + 0.13, y + d, f + 0.2], 0.022, 0.022, "stWoodB", 8), cyl("stOrange", 0.045, 0.04, x + 0.13, y + d, f + 0.18, 8)]),
    box("stOrange", 0.05, 0.36, 0.07, x, y, f + 0.26), ball("bookR", x, y, f + 0.39, 0.05, 0.055), ball("stOrange", x, y, f + 0.45, 0.022),
  ];
}

// ---------- the cars ----------

/** A solid along x from `x0` to `x1`, its section the convex (y, z) `ring` counter-clockwise; `cuts`: more planes. */
export function loft(role: string, x0: number, x1: number, ring: [number, number][], cuts: Plane[] = []): Primitive {
  const sides = ring.map(([y, z], i): Plane => { const [b, c] = ring[(i + 1) % ring.length], ny = c - z, nz = y - b; return [0, ny, nz, ny * y + nz * z]; });
  return hull(role, [[-1, 0, 0, -x0], [1, 0, 0, x1], ...sides, ...cuts]);
}
export const slab = (half: number, lo: number, hi: number, y = 0): [number, number][] => [[y - half, lo], [y + half, lo], [y + half, hi], [y - half, hi]];
export const arch = (half: number, z: number, rise: number, y = 0, n = 10): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [y + Math.cos(a) * half, z + Math.sin(a) * rise]; });

export const CAR = { half: 0.33, length: 1.32, gap: 0.08 };

const noise = (n: number) => { const v = Math.sin(n * 91.7) * 24634.6; return v - Math.floor(v); };

/** The arched roof in square tiles, row by row from eave to eave, over `half` at height z. */
function roofTiles(x0: number, x1: number, half: number, z: number, rise: number, cuts: Plane[]): Primitive[] {
  const rows = 8, out: Primitive[] = [loft("stTileB", x0, x1, arch(half - 0.02, z, rise - 0.02), cuts)], n = Math.round((x1 - x0) / 0.19), w = (x1 - x0) / n;
  for (let r = 0; r < rows; r++) {
    const a = (r / rows) * Math.PI, b = ((r + 1) / rows) * Math.PI;
    const at = (q: number, k: number): [number, number] => [Math.cos(q) * (half + k), z + Math.sin(q) * (rise + k)];
    for (let j = -1; j < n; j++) {
      const xa = Math.max(x0, x0 + (j + (r % 2) / 2) * w), xb = Math.min(x1, x0 + (j + 1 + (r % 2) / 2) * w);
      if (xb - xa < 0.03) continue;
      const k = noise(r * 37 + j * 5 + 9);
      out.push(loft(k < 0.45 ? "stTile" : k < 0.75 ? "stTileB" : "stTileC", xa + 0.005, xb - 0.005, [at(a + 0.015, -0.02), at(a + 0.015, 0.018), at(b - 0.015, 0.018), at(b - 0.015, -0.02)], cuts));
    }
  }
  return out;
}

const lamp = (x: number, y: number, z: number): Primitive[] => [box("iron", 0.06, 0.06, 0.016, x, y, z), box("lit", 0.045, 0.045, 0.07, x, y, z + 0.016), box("iron", 0.068, 0.068, 0.022, x, y, z + 0.086)];

/**
 * A passenger car around the origin, z = 0 at the top of the beam; `head`: a rounded nose that way. In the timber
 * of the workshops, its roof in tiles. See `place`.
 */
export function car(head: 0 | 1 | -1 = 0): Primitive[] {
  const L = CAR.length / 2, half = CAR.half, a = 0.46;
  // the nose: the planes of an ellipsoid, cutting every layer of that end
  const cuts: Plane[] = !head ? [] : [0, 14, 28, 43, 60].flatMap((up) => [-75, -60, -44, -29, -14, 0, 14, 29, 44, 60, 75].filter((t) => up === 0 || Math.abs(t) <= 45).map((t): Plane => {
    const e = (up * Math.PI) / 180, q = (t * Math.PI) / 180, nx = Math.cos(e) * Math.cos(q), ny = Math.cos(e) * Math.sin(q), nz = Math.sin(e);
    return [head * nx, ny, nz, nx * (L - a) + nz * 0.3 + Math.hypot(a * nx, (half + 0.03) * ny, 0.92 * nz)];
  }));
  const part = (role: string, w: number, lo: number, hi: number): Primitive => loft(role, -L, L, slab(w, lo, hi), cuts);
  const out: Primitive[] = [
    ...[-1, 1].map((s) => loft("stWoodD", -L + 0.14, L - 0.14, slab(0.065, -0.14, 0.04, s * 0.228))),
    part("stWoodD", half - 0.02, 0.02, 0.1), part("stWood", half, 0.1, 0.4), part("stOrange", half + 0.014, 0.4, 0.46), part("glassN", half - 0.008, 0.46, 0.84),
    part("stPlank", half + 0.003, 0.84, 0.92), part("stOrange", half + 0.022, 0.92, 0.985),
    part("stOrangeD", half + 0.012, 0.08, 0.12),
    ...roofTiles(-L, L, half + 0.005, 0.975, 0.21, cuts),
    box("stOrange", CAR.length - (head ? 0.66 : 0.02), 0.07, 0.04, -head * 0.22, 0, 1.19),
  ];
  const flip = head || 1;
  // the frames of the ends without a nose
  for (const e of head ? [-head] : [-1, 1]) {
    const x = e * (L + 0.004);
    for (const s of [-1, 1]) out.push(box("stWoodB", 0.03, 0.06, 0.86, x, s * (half - 0.02), 0.1));
    for (let i = 0; i < 8; i++) { const p = (k: number): Vec3 => [x, Math.cos((k / 8) * Math.PI) * half, 0.985 + Math.sin((k / 8) * Math.PI) * 0.215]; out.push(rod(p(i), p(i + 1), 0.026, 0.026, "stOrange", 4)); }
  }
  for (const s of [-1, 1]) {
    // the plank seams of the low wall and the rivets of its band
    for (let k = -0.6; k <= 0.6; k += 0.1) if (!head || k * flip < 0.24) out.push(box("stWoodD", 0.008, 0.008, 0.28, k, s * half, 0.12));
    // the posts of the windows
    for (const k of head ? [-0.63, -0.43, 0.2] : [-0.645, -0.45, -0.1, 0.1, 0.45, 0.645]) {
      out.push(box("stWoodB", 0.045, 0.024, 0.39, k * flip, s * (half - 0.002), 0.46), box("stOchre", 0.02, 0.012, 0.02, k * flip, s * (half + 0.014), 0.42));
      out.push(box("stPlank", 0.09, 0.03, 0.022, k * flip, s * half, 0.46));
    }
    for (const k of head ? [-0.53] : [-0.545, 0, 0.545]) out.push(box("lit", 0.1, 0.012, 0.2, k * flip, s * (half - 0.006), 0.52), box("stWoodD", 0.012, 0.016, 0.2, k * flip, s * (half - 0.004), 0.52));
    // the tall doors, a person's height
    for (const k of head ? [-0.12] : [-0.28, 0.28]) {
      const x = k * flip, w = 0.27;
      out.push(box("stOrange", w + 0.05, 0.016, 0.82, x, s * half, 0.1), box("stWoodB", w, 0.022, 0.79, x, s * (half + 0.004), 0.1));
      out.push(box("lit", 0.085, 0.012, 0.3, x - 0.062, s * (half + 0.012), 0.52), box("lit", 0.085, 0.012, 0.3, x + 0.062, s * (half + 0.012), 0.52), box("stWoodD", 0.012, 0.028, 0.79, x, s * (half + 0.008), 0.1), ball("stOchre", x + 0.03, s * (half + 0.024), 0.45, 0.018));
      // the striped awning over the door
      const n = 3, sw = (w + 0.06) / n;
      for (let i = 0; i < n; i++) {
        const cx = x - (w + 0.06) / 2 + sw * (i + 0.5), role = i % 2 ? "stWhite" : "stRed";
        out.push(loft(role, cx - sw / 2, cx + sw / 2, s > 0 ? [[half, 0.93], [half + 0.11, 0.85], [half + 0.11, 0.875], [half, 0.955]] : [[-half - 0.11, 0.85], [-half, 0.93], [-half, 0.955], [-half - 0.11, 0.875]]), box(role, sw, 0.012, 0.04, cx, s * (half + 0.108), 0.815));
      }
    }
  }
  if (head) out.push(...[-0.14, 0.14].flatMap((d) => lamp(head * (L - 0.035), d, 0.2)), ball("stOchre", head * (L - 0.03), 0, 0.43, 0.035));
  return out;
}

// ---------- the goods cars ----------

/** A timber container `len` long about x on the flat floor at z: plank walls, iron corners, crossed braces. */
function container(x: number, len: number, z: number, wood: [string, string]): Primitive[] {
  const half = CAR.half - 0.035, h = 0.58, n = Math.round(len / 0.085), w = len / n;
  const out: Primitive[] = [box("stWoodD", len - 0.03, 2 * half - 0.03, h, x, 0, z)];
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) out.push(box(wood[i % 2], w - 0.008, 0.02, h - 0.08, x - len / 2 + w * (i + 0.5), s * (half - 0.01), z + 0.04));
  for (const e of [-1, 1]) {
    // the two ends: their doors and the bars that lock them
    for (let i = 0; i < 6; i++) out.push(box(wood[i % 2], 0.02, (2 * half) / 6 - 0.008, h - 0.08, x + e * (len / 2 - 0.01), -half + (2 * half * (i + 0.5)) / 6, z + 0.04));
    out.push(...[-0.1, 0.1].map((y) => box("iron", 0.012, 0.018, h - 0.06, x + e * (len / 2 + 0.004), y, z + 0.03)), ...[-0.14, 0.06].map((y) => box("stOchre", 0.018, 0.09, 0.018, x + e * (len / 2 + 0.008), y + 0.04, z + h * 0.45)));
    for (const s of [-1, 1]) out.push(box("iron", 0.055, 0.055, h + 0.03, x + e * (len / 2 - 0.022), s * (half - 0.022), z), box("stOchre", 0.066, 0.066, 0.035, x + e * (len / 2 - 0.022), s * (half - 0.022), z + h));
  }
  const bays = len > 0.8 ? 2 : 1, bw = (len - 0.1) / bays;
  for (const s of [-1, 1]) {
    for (const zz of [z, z + h - 0.045]) out.push(box("stOrange", len - 0.04, 0.034, 0.045, x, s * (half - 0.004), zz));
    for (let b = 0; b < bays; b++) {
      const a = x - len / 2 + 0.05 + bw * b, y = s * (half + 0.008);
      out.push(rod([a + 0.02, y, z + 0.06], [a + bw - 0.02, y, z + h - 0.06], 0.02, 0.02, "stWood", 4), rod([a + bw - 0.02, y, z + 0.06], [a + 0.02, y, z + h - 0.06], 0.02, 0.02, "stWood", 4));
      if (b) out.push(box("stWoodB", 0.045, 0.034, h - 0.04, a, s * (half - 0.002), z + 0.02));
    }
    // the merchant's plate
    out.push(box("stStone", 0.11, 0.014, 0.075, x, s * (half + 0.022), z + h * 0.5 - 0.038), box("stRed", 0.06, 0.016, 0.03, x, s * (half + 0.024), z + h * 0.5 - 0.015));
  }
  // the flat lid, its slats and the straps that hold it down
  out.push(box("stPlankB", len - 0.02, 2 * half - 0.02, 0.03, x, 0, z + h));
  for (let i = -2; i <= 2; i++) out.push(box("stWoodB", len - 0.08, 0.02, 0.014, x, i * 0.1, z + h + 0.03));
  for (const k of [-0.28, 0.28]) out.push(box("iron", 0.03, 2 * half + 0.035, 0.018, x + k * len, 0, z + h + 0.04), ...[-1, 1].map((s) => box("iron", 0.03, 0.012, h, x + k * len, s * (half + 0.016), z)));
  return out;
}

/** A flat car around the origin, like `car`, and its closed containers: `count` 2 small ones, or 1 long. */
export function freight(count: 1 | 2): Primitive[] {
  const L = CAR.length / 2, half = CAR.half;
  const out: Primitive[] = [
    ...[-1, 1].map((s) => loft("stWoodD", -L + 0.14, L - 0.14, slab(0.065, -0.14, 0.04, s * 0.228))),
    box("stWoodD", CAR.length, 2 * half - 0.04, 0.08, 0, 0, 0.02), box("stWood", CAR.length, 2 * half, 0.06, 0, 0, 0.1), box("stOrange", CAR.length + 0.01, 2 * half + 0.012, 0.018, 0, 0, 0.145),
    ...[-1, 1].flatMap((e) => [-1, 1].flatMap((s) => [box("iron", 0.05, 0.05, 0.1, e * (L - 0.025), s * (half - 0.025), 0.16), ball("stOchre", e * (L - 0.025), s * (half - 0.025), 0.27, 0.03)])),
  ];
  if (count === 2) out.push(...container(-0.315, 0.57, 0.163, ["stPlank", "stPlankB"]), ...container(0.315, 0.57, 0.163, ["stWood", "stWoodB"]));
  else out.push(...container(0, 1.18, 0.163, ["stPlank", "stPlankB"]));
  return out;
}
