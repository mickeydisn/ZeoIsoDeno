/**
 * The foundry folk of the hills (age 5) as cut shapes: three buildings of brick, soot and iron under pitched roofs. The
 * foundry, the tube mill and the pit head. Each stands on its cells tile by tile (cutKit.ts): a house alone, the ends,
 * rows, bends and Ts of its body, a wing end and two different annexes. Every body is one footprint (the middle square
 * and an arm to each open side), its walls at x or y = ±H up to the roof; the roof is one surface whose height only
 * follows the distance to the ridges, so that eaves and ridge are the same at every edge of a tile. Every tile is closed up
 * to the roof on its cut sides too, by walls hidden once the tiles stand together. Fronts to -y. Pure.
 */
import { box, cyl, moved, type Primitive, Q, type Rng, rock, rod, sheet, turned, type Vec3 } from "./homesTools.ts";
import { crates, lampAt, lattice, pipe } from "./outpostsLate.ts";
import type { CutBuilding, CutJoined, CutParts } from "./cutKit.ts";

type P = Primitive[];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const face = (role: string, pts: Vec3[], thick = 0.035): P => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const ring = (role: string, r: number, x: number, y: number, z: number, h = 0.05, sides = 14): Primitive => cyl(role, r, h, x, y, z, sides);
const puffs = (x: number, y: number, z: number, rng: Rng, k = 1): P => range(4).map((i) => {
  const s = (0.09 + i * 0.04) * k;
  return rock(i % 2 ? "steam" : "steamB", x + i * 0.11 * k, y + i * 0.04 * k, z + 0.1 + i * 0.19 * k, s, s, s * 0.8, rng, 0.18, 1);
});
/** A round chimney from z, its iron bands, its soot mouth. */
const chimney = (x: number, y: number, z: number, h: number, r: number, rng?: Rng, role = "fbrickC"): P => [
  box("fsoot", r * 2.4, r * 2.4, 0.1, x, y, z), cyl(role, r, h, x, y, z, 12, r * 0.72), ring("firon", r * 0.93, x, y, z + h * 0.45, 0.05, 12), ring("fsoot", r * 0.9, x, y, z + h - 0.08, 0.12, 12), cyl("coal", r * 0.55, 0.02, x, y, z + h + 0.04, 10),
  ...(rng ? puffs(x, y, z + h, rng, r / 0.16) : []),
];
/** A square brick stack. */
const flue = (x: number, y: number, z: number, h: number, w = 0.2): P => [box("fbrickB", w, w, h, x, y, z), box("fsoot", w + 0.07, w + 0.07, 0.07, x, y, z + h), box("coal", w - 0.07, w - 0.07, 0.02, x, y, z + h + 0.07)];

/** A pyramid roof on a square of side w, closed. */
function spire(role: string, x: number, y: number, z: number, w: number, rise: number, finial = true): P {
  const a = w / 2, c: Vec3[] = [[x - a, y - a, z], [x + a, y - a, z], [x + a, y + a, z], [x - a, y + a, z]], top: Vec3 = [x, y, z + rise];
  return [...range(4).flatMap((i) => [...face(role, [c[i], c[(i + 1) % 4], top]), rod(c[i], top, 0.022, 0.022, "firon", 4)]), box("fsoot", w, w, 0.04, x, y, z - 0.03), ...(finial ? [rod(top, [x, y, z + rise + 0.18], 0.018, 0.008, "firon", 4)] : [])];
}
/** A small gabled roof over w by d, its ridge along y (`alongX`: along x), its two gables walled. */
function cap2(role: string, wallRole: string, x: number, y: number, z: number, w: number, d: number, rise: number, alongX = false): P {
  const p = (u: number, v: number, h: number): Vec3 => alongX ? [x + v, y + u, z + h] : [x + u, y + v, z + h];
  const a = (alongX ? d : w) / 2, b = (alongX ? w : d) / 2, o = 0.06;
  return [
    ...[-1, 1].flatMap((k) => face(role, [p(k * (a + o), -b - o, -0.02), p(0, -b - o, rise), p(0, b + o, rise), p(k * (a + o), b + o, -0.02)])),
    ...[-1, 1].flatMap((k) => face(wallRole, [p(-a, k * b, -0.01), p(a, k * b, -0.01), p(0, k * b, rise - 0.035)], 0.04)),
    rod(p(0, -b - o, rise + 0.01), p(0, b + o, rise + 0.01), 0.025, 0.025, "firon", 4),
    ...[-1, 1].flatMap((k) => [-1, 1].map((m) => rod(p(k * (a + o), m * (b + o), -0.01), p(0, m * (b + o), rise), 0.018, 0.018, "fsoot", 4))),
  ];
}

// ---------- the three shells ----------

/** Sides as quarter turns from the wall seen along -y (the front). */
const N = 0, E = 1, S = 2, W = 3;
const H = 1.13, T = 0.16, F = -H - T / 2;
/** The half width of the roof, and the outer face of the walls, where the roof meets their top. */
const EAVE = 1.33, FACE = H + 0.06;

interface Shell {
  kind: "cast" | "mill" | "pit";
  h: number;
  /** How far the roof rises from the wall to the ridge (over EAVE). */
  rise: number;
  wall: string;
  course: string;
  band: string;
  roof: string;
  roofB: string;
  lath: string;
  post: string;
}
const CAST: Shell = { kind: "cast", h: 0.95, rise: 0.78, wall: "fbrick", course: "fbrickB", band: "fbrickC", roof: "froof", roofB: "froofB", lath: "fsoot", post: "fbrickB" };
const MILL: Shell = { kind: "mill", h: 1.02, rise: 0.62, wall: "fbrickB", course: "fbrick", band: "firon", roof: "frust", roofB: "fbrickC", lath: "fsoot", post: "firon" };
const PIT: Shell = { kind: "pit", h: 0.88, rise: 0.92, wall: "fbrickC", course: "fbrick", band: "fsoot", roof: "cinder", roofB: "firon", lath: "coal", post: "cinderB" };

const DIRS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** The distance to the ridges: the middle point, and a ray to each side of `ridged`. */
const dist = (ridged: readonly number[], x: number, y: number): number => ridged.reduce((d, s) => {
  const [a, b] = DIRS[s];
  return x * a + y * b >= -1e-9 ? Math.min(d, Math.abs(a ? y : x)) : d;
}, Math.max(Math.abs(x), Math.abs(y)));
const roofZ = (st: Shell, ridged: readonly number[], x: number, y: number): number => st.h + st.rise * (FACE - dist(ridged, x, y)) / EAVE;
const ridgeZ = (st: Shell) => st.h + st.rise * FACE / EAVE;

/** The one roof over a body: its slopes, the courses of its tiles, its hips and valleys, its ridges and rakes. */
function roof(st: Shell, open: readonly number[], ridged: readonly number[]): P {
  const out: P = [], z = (x: number, y: number): Vec3 => [x, y, roofZ(st, ridged, x, y)];
  const tri = (a: Vec3, b: Vec3, c: Vec3) => {
    const steep = (i: 0 | 1) => Math.abs((b[2] - a[2]) * (c[1 - i] - a[1 - i]) - (c[2] - a[2]) * (b[1 - i] - a[1 - i]));
    out.push(...face(steep(1) > steep(0) ? st.roof : st.roofB, [a, b, c], 0.045));
    // the courses: where the slope crosses a level
    for (const d of [0.34, 0.68, 1.02]) {
      const level = st.h + st.rise * (FACE - d) / EAVE, cuts: Vec3[] = [];
      for (const [p, q] of [[a, b], [b, c], [c, a]]) if ((p[2] - level) * (q[2] - level) < -1e-9) { const t = (level - p[2]) / (q[2] - p[2]); cuts.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, level + 0.006]); }
      if (cuts.length === 2) out.push(rod(cuts[0], cuts[1], 0.012, 0.012, st.lath, 4));
    }
  };
  const quad = (x0: number, x1: number, y0: number, y1: number) => { tri(z(x0, y0), z(x1, y0), z(x1, y1)); tri(z(x0, y0), z(x1, y1), z(x0, y1)); };
  // the middle, each quarter cut on its diagonal
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const o = z(0, 0), c = z(sx * EAVE, sy * EAVE), a = z(sx * EAVE, 0), b = z(0, sy * EAVE);
    tri(o, a, c);
    tri(o, c, b);
    const mid = z(sx * EAVE / 2, sy * EAVE / 2);
    if (Math.abs(mid[2] - (o[2] + c[2]) / 2) < 1e-6 && Math.abs(roofZ(st, ridged, sx * 0.8, sy * 0.4) - roofZ(st, ridged, sx * 0.4, sy * 0.8)) < 1e-6) {
      // a hip or a valley when the two halves do not lie in one plane
      const flat = Math.abs(roofZ(st, ridged, sx * 0.8, sy * 0.4) - (o[2] - st.rise * 0.8 / EAVE)) > 1e-6 || Math.abs(roofZ(st, ridged, sx * 0.4, sy * 0.8) - (o[2] - st.rise * 0.8 / EAVE)) > 1e-6;
      if (flat || !ridged.length) out.push(rod([0, 0, o[2] + 0.012], [c[0], c[1], c[2] + 0.012], 0.022, 0.022, "firon", 4));
    }
  }
  for (const s of open) {
    const [a, b] = DIRS[s];
    for (const k of [-1, 1]) {
      const u = k * EAVE / 2;
      if (a) quad(Math.min(a * EAVE, a * 1.5), Math.max(a * EAVE, a * 1.5), u - EAVE / 2, u + EAVE / 2);
      else quad(u - EAVE / 2, u + EAVE / 2, Math.min(b * EAVE, b * 1.5), Math.max(b * EAVE, b * 1.5));
    }
  }
  for (const s of ridged) {
    const [a, b] = DIRS[s], far = open.includes(s) ? 1.5 : EAVE, top = ridgeZ(st);
    out.push(rod([0, 0, top + 0.015], [a * far, b * far, top + 0.015], 0.038, 0.038, "firon", 6));
    // the rake boards of a gable
    if (!open.includes(s)) for (const k of [-1, 1]) out.push(rod([a * EAVE + b * k * EAVE, b * EAVE + a * k * EAVE, roofZ(st, ridged, a * EAVE + b * k * EAVE, b * EAVE + a * k * EAVE) + 0.01], [a * EAVE, b * EAVE, top + 0.01], 0.03, 0.03, "fsoot", 4));
  }
  return out;
}

/** `glass`: the tall windows; `door`; `tech`: what each building hangs on its walls; `plain`; `stub`. */
type Look = "glass" | "door" | "tech" | "plain" | "stub";

/** What `make` draws on a wall, set on the two outer faces (at -`face`, north and west) of a block at the corner (c, c). */
const onFaces = (make: (x: number) => P, c: number, face: number): P => [...moved(make(c), 0, face - F, 0), ...turned(moved(make(-c), 0, face - F, 0), 3 * Q)];
/** An arched window, lit by the fires. */
const arch = (x: number, z: number, w: number, h: number, bars = true): P => [
  box("fsoot", w + 0.09, 0.05, h, x, F, z), rod([x, F + 0.025, z + h], [x, F - 0.025, z + h], w / 2 + 0.045, w / 2 + 0.045, "fbrickC", 14),
  box("moltenB", w, 0.02, h - 0.04, x, F - 0.03, z + 0.03), rod([x, F - 0.02, z + h], [x, F - 0.038, z + h], w / 2, w / 2, "molten", 14),
  ...(bars ? [box("firon", 0.024, 0.02, h + w / 2 - 0.02, x, F - 0.042, z + 0.02), box("firon", w, 0.02, 0.022, x, F - 0.042, z + h * 0.52), box("firon", w, 0.02, 0.022, x, F - 0.042, z + h)] : []),
  box("fironB", w + 0.14, 0.09, 0.035, x, F - 0.02, z - 0.02),
];
/** A length of wall on side `s`, from `u0` to `u1` in world terms (x on the north and south, y on the east and west). */
function wall(st: Shell, s: number, u0: number, u1: number, look: Look): P {
  const [a, b] = s === S || s === W ? [-u1, -u0] : [u0, u1], mid = (a + b) / 2, len = b - a, h = st.h;
  const out: P = [box(st.wall, len, T, h, mid, -H, 0), box("fsoot", len, T + 0.03, 0.07, mid, -H, h - 0.11)];
  if (look !== "door") out.push(box("fsoot", len, T + 0.06, 0.16, mid, -H, 0), box(st.band, len, 0.025, 0.05, mid, F - 0.008, 0.17));
  // the courses of the brick, and a few bricks of another firing
  for (const z of [0.29, 0.41, 0.53, 0.65, 0.77]) out.push(box(st.course, len, 0.012, 0.016, mid, F - 0.002, z));
  for (let i = 0; i < len * 5; i++) out.push(box(i % 2 ? st.course : st.band, 0.1, 0.016, 0.1, a + 0.07 + ((i * 0.618) % 1) * (len - 0.14), F - 0.004, 0.3 + 0.12 * (i % 4)));
  if (look === "stub") return turned(out, s * Q);
  // half a buttress at each end: two lengths side by side make one
  for (const x of [a + 0.045, b - 0.045]) out.push(box(st.post, 0.09, 0.09, h - 0.16, x, F - 0.02, 0.1), box("fsoot", 0.09, 0.12, 0.07, x, F - 0.035, 0.1), box("fsoot", 0.09, 0.11, 0.05, x, F - 0.025, h - 0.11));
  if (st.kind === "cast") {
    if (look === "glass") out.push(...arch(mid - 0.2, 0.28, 0.22, 0.36), ...arch(mid + 0.2, 0.28, 0.22, 0.36));
    else if (look === "tech") out.push(...pipe([[mid - 0.27, F - 0.07, 0.12], [mid - 0.27, F - 0.07, 0.68], [mid + 0.27, F - 0.07, 0.68], [mid + 0.27, F - 0.07, 0.2]], 0.055, "fironB"), ring("frust", 0.075, mid - 0.27, F - 0.07, 0.38, 0.07, 10), rod([mid, F - 0.07, 0.68], [mid, F - 0.14, 0.68], 0.02, 0.02, "firon", 5), ring("brass", 0.07, mid, F - 0.15, 0.665, 0.025, 10), box("fsoot", 0.3, 0.03, 0.2, mid, F - 0.01, 0.26), box("molten", 0.22, 0.02, 0.06, mid, F - 0.028, 0.31));
    else if (look === "plain") out.push(...arch(mid, 0.3, 0.34, 0.32), ...[-0.34, 0.34].map((x) => box("frust", 0.05, 0.03, 0.4, mid + x, F - 0.02, 0.24)));
  } else if (st.kind === "mill") {
    if (look === "glass") {
      out.push(box("firon", len - 0.18, 0.04, 0.4, mid, F, 0.38), box("moltenB", len - 0.25, 0.03, 0.32, mid, F - 0.012, 0.42), box("firon", len - 0.2, 0.02, 0.025, mid, F - 0.03, 0.57), box("fsoot", len - 0.14, 0.11, 0.04, mid, F - 0.03, 0.8), box("fsoot", len - 0.14, 0.09, 0.035, mid, F - 0.02, 0.345));
      for (let i = 1; i < 6; i++) out.push(box("firon", 0.022, 0.02, 0.34, mid - (len - 0.25) / 2 + i * (len - 0.25) / 6, F - 0.032, 0.41));
    } else if (look === "tech") {
      // tubes on their rack
      for (const x of [-0.3, 0.3]) out.push(box("firon", 0.05, 0.2, 0.6, mid + x, F - 0.09, 0));
      for (const [y, z, role] of [[-0.07, 0.2, "fironB"], [-0.15, 0.2, "frust"], [-0.11, 0.29, "fironB"], [-0.07, 0.43, "brass"], [-0.15, 0.43, "fironB"], [-0.11, 0.52, "frust"]] as const) out.push(rod([mid - 0.36, F + y, z], [mid + 0.36, F + y, z], 0.042, 0.042, role, 8), rod([mid - 0.362, F + y, z], [mid - 0.37, F + y, z], 0.025, 0.025, "coal", 8));
    } else if (look === "plain") {
      out.push(...arch(mid, 0.32, 0.26, 0.3), ...[-1, 1].map((k) => rod([mid + k * 0.4, F - 0.02, 0.2], [mid + k * 0.19, F - 0.02, h - 0.13], 0.018, 0.018, "firon", 4)));
    }
  } else {
    // iron ties across the brick
    if (look === "plain" || look === "tech") out.push(rod([a + 0.1, F - 0.018, 0.2], [b - 0.1, F - 0.018, h - 0.13], 0.02, 0.02, "firon", 4), rod([a + 0.1, F - 0.018, h - 0.13], [b - 0.1, F - 0.018, 0.2], 0.02, 0.02, "firon", 4));
    if (look === "plain") out.push(cyl("brass", 0.035, 0.035, mid, F - 0.03, 0.5, 8));
    else if (look === "tech") {
      out.push(box("firon", 0.46, 0.2, 0.24, mid, F - 0.1, 0), box("fsoot", 0.5, 0.24, 0.04, mid, F - 0.1, 0.24), ...range(6).map((i) => rock("coal", mid - 0.15 + (i % 3) * 0.15, F - 0.12 + Math.floor(i / 3) * 0.06, 0.29, 0.085, 0.07, 0.055, () => 0.5, 0, 0)));
    } else if (look === "glass") {
      for (const x of [-0.23, 0.23]) out.push(box("fsoot", 0.28, 0.05, 0.34, mid + x, F, 0.34), box("moltenB", 0.2, 0.02, 0.26, mid + x, F - 0.03, 0.38), box("firon", 0.022, 0.02, 0.27, mid + x, F - 0.042, 0.375), box("firon", 0.2, 0.02, 0.022, mid + x, F - 0.042, 0.5), box("fironB", 0.34, 0.1, 0.05, mid + x, F - 0.02, 0.68), box("fironB", 0.32, 0.09, 0.035, mid + x, F - 0.02, 0.32));
    }
  }
  if (look === "door") {
    const wide = st.kind === "mill" ? 0.62 : 0.46, tall = st.kind === "cast" ? 0.52 : 0.6;
    if (st.kind === "cast") out.push(rod([mid, F + 0.02, tall], [mid, F - 0.035, tall], wide / 2 + 0.09, wide / 2 + 0.09, "fbrickC", 16), rod([mid, F - 0.02, tall], [mid, F - 0.05, tall], wide / 2, wide / 2, "moltenB", 16));
    else out.push(box("fironB", wide + 0.2, 0.1, 0.09, mid, F - 0.02, tall + 0.04));
    out.push(box("fsoot", wide + 0.12, 0.06, tall, mid, F, 0), box("frust", wide, 0.05, tall, mid, F - 0.02, 0), box("coal", 0.022, 0.02, tall, mid, F - 0.048, 0));
    for (const z of [0.1, tall - 0.12]) out.push(box("firon", wide - 0.04, 0.02, 0.04, mid, F - 0.048, z));
    for (const x of [-0.06, 0.06]) out.push(cyl("brass", 0.022, 0.03, mid + x, F - 0.055, 0.3, 8));
    out.push(box("cinder", wide + 0.22, 0.22, 0.035, mid, F - 0.1, 0), ...[-1, 1].flatMap((k) => [box("fsoot", 0.06, 0.06, 0.09, mid + k * (wide / 2 + 0.17), F - 0.03, 0.5), box("moltenB", 0.05, 0.05, 0.06, mid + k * (wide / 2 + 0.17), F - 0.06, 0.515)]));
  }
  return turned(out, s * Q);
}

/** The wall of a side, above its top, wherever the roof rises over it: the gables. */
function gable(st: Shell, ridged: readonly number[], s: number, lo: number, hi: number): P {
  const [c, k] = [[1, 0], [0, 1], [-1, 0], [0, -1]][s];
  // u runs along the wall seen along -y, then turned to its side
  const z = (u: number) => roofZ(st, ridged, u * c + H * k, u * k - H * c) - 0.02;
  const out: P = [], us = [...new Set([lo, -H, -0.6, 0, 0.6, H, hi].filter((u) => u >= lo && u <= hi))].sort((a, b) => a - b);
  for (let i = 0; i + 1 < us.length; i++) {
    const u = us[i], v = us[i + 1], zu = z(u), zv = z(v), base = st.h - 0.04;
    if (Math.max(zu, zv) < st.h + 0.06) continue;
    out.push(...face(st.wall, [[u, -H - 0.04, base], [v, -H - 0.04, base], ...(zv - base > 0.02 ? [[v, -H - 0.04, zv] as Vec3] : []), ...(zu - base > 0.02 ? [[u, -H - 0.04, zu] as Vec3] : [])], 0.09));
  }
  const top = z(0);
  if (top > st.h + 0.4) {
    // a bull's eye in the gable, its brick ring
    const zc = st.h + (top - st.h) * 0.4, r = st.kind === "mill" ? 0.13 : 0.16, y = -H - 0.09;
    out.push(rod([0, y + 0.06, zc], [0, y - 0.01, zc], r + 0.05, r + 0.05, st.band, 16), rod([0, y, zc], [0, y - 0.025, zc], r, r, "moltenB", 16), box("firon", r * 2, 0.02, 0.022, 0, y - 0.03, zc - 0.011), box("firon", 0.022, 0.02, r * 2, 0, y - 0.03, zc - r));
    out.push(box(st.course, H * 1.3, 0.02, 0.018, 0, -H - 0.05, st.h + 0.07));
  }
  return turned(out, s * Q);
}

/** Where the walls turn. */
const post = (st: Shell, x: number, y: number): P => [box("fsoot", 0.3, 0.3, 0.18, x, y, 0), box(st.post, 0.24, 0.24, st.h + 0.02, x, y, 0), box("fsoot", 0.28, 0.28, 0.05, x, y, st.h - 0.13), ...(st.kind === "cast" ? [] : [box("fironB", 0.27, 0.27, 0.04, x, y, 0.5)])];

/** A wall on a cut side, along `axis` = c from a to b, its face turned to `out`: brick to the roof, its footing, its piers. */
function inner(st: Shell, ridged: readonly number[], axis: "x" | "y", c: number, a: number, b: number, out: number): P {
  const at = (u: number, z: number, d = 0): Vec3 => axis === "x" ? [c + d * out, u, z] : [u, c + d * out, z];
  const top = (u: number) => (axis === "x" ? roofZ(st, ridged, c, u) : roofZ(st, ridged, u, c)) - 0.05;
  const marks = [a, -0.55, -0.45, 0, 0.45, 0.55, b].filter((u) => u >= a && u <= b).sort((p, q) => p - q);
  const us = marks.slice(1).flatMap((q, i) => { const p = marks[i], n = Math.ceil((q - p) / 0.25 - 1e-6); return range(n).map((j) => p + (q - p) * j / n); }).concat(b);
  const list: P = [], bar = (u: number, v: number, z0: number, z1: number, d: number, role: string) => list.push(...face(role, [at(u, z0, d), at(v, z0, d), at(v, z1, d), at(u, z1, d)], 0.012));
  for (let i = 0; i + 1 < us.length; i++) {
    const u = us[i], v = us[i + 1];
    list.push(...face(st.wall, [at(u, 0), at(v, 0), at(v, top(v)), at(u, top(u))], 0.035));
    bar(u, v, 0, 0.16, 0.03, "fsoot");
    bar(u, v, 0.17, 0.22, 0.026, st.band);
    for (const z of [0.29, 0.41, 0.53, 0.65, 0.77]) bar(u, v, z, z + 0.016, 0.022, st.course);
    bar(u, v, st.h - 0.11, st.h - 0.04, 0.028, "fsoot");
    list.push(rod(at(u, top(u)), at(v, top(v)), 0.02, 0.02, "fsoot", 4));
  }
  // a lit window in the middle of each tile it spans
  for (const u of [-0.8, 0, 0.8].filter((u) => u - 0.2 > a && u + 0.2 < b)) { bar(u - 0.19, u + 0.19, 0.34, 0.76, 0.032, "fsoot"); bar(u - 0.13, u + 0.13, 0.4, 0.7, 0.04, "moltenB"); bar(u - 0.012, u + 0.012, 0.4, 0.7, 0.046, "firon"); bar(u - 0.13, u + 0.13, 0.54, 0.562, 0.046, "firon"); }
  for (const u of [a, -0.55, -0.45, 0.45, 0.55, b].filter((u) => u >= a && u <= b)) { const p = at(u, 0); list.push(box(st.post, 0.09, 0.09, top(u) - 0.02, p[0], p[1], 0)); }
  return list;
}
/** The walls that close each tile of a body on its cut sides, inside its footprint: hidden once the tiles stand together. */
function cuts(st: Shell, open: readonly number[], ridged: readonly number[]): P {
  const has = (s: number) => open.includes(s), I = H - T / 2 - 0.02;
  return (["x", "y"] as const).flatMap((axis) => {
    const [lo, hi] = axis === "x" ? [N, S] : [W, E], [near, far] = axis === "x" ? [W, E] : [N, S];
    const a = has(lo) ? -1.49 : -I, b = has(hi) ? 1.49 : I;
    return [[-0.55, 1], [-0.45, -1], [0.45, 1], [0.55, -1], ...has(near) ? [[-1.45, -1]] : [], ...has(far) ? [[1.45, 1]] : []].flatMap(([c, out]) => inner(st, ridged, axis, c, a, b, out));
  });
}

/**
 * The body of a building on the sides `open` (NESW at turn 0; north is the front, -y): walls all round its footprint, one
 * length per tile with the look `looks` gives it, the posts where they turn, the gables and the roof. `gabled`: the
 * closed sides that the ridge reaches. `dressed`: what runs on the ridges too.
 */
function body(st: Shell, open: readonly number[], looks: (side: number, tile: -1 | 0 | 1) => Look, gabled: readonly number[] = [], dressed = true): P {
  const has = (s: number) => open.includes(s), out: P = [], ridged = [...open, ...gabled.filter((s) => !has(s))];
  const floor = (x0: number, x1: number, y0: number, y1: number) => out.push(box("coal", x1 - x0, y1 - y0, 0.012, (x0 + x1) / 2, (y0 + y1) / 2, 0));
  floor(-H, H, -H, H);
  if (has(N)) floor(-H, H, -1.5, -H);
  if (has(S)) floor(-H, H, H, 1.5);
  if (has(W)) floor(-1.5, -H, -H, H);
  if (has(E)) floor(H, 1.5, -H, H);
  for (const s of [N, E, S, W]) {
    // the sides met at the low and at the high end of this one
    const [lo, hi] = s === N || s === S ? [W, E] : [N, S];
    if (!has(s)) {
      const from = has(lo) ? -1.5 : -H, to = has(hi) ? 1.5 : H;
      out.push(...wall(st, s, from, -0.5, has(lo) ? looks(s, -1) : "stub"), ...wall(st, s, -0.5, 0.5, looks(s, 0)), ...wall(st, s, 0.5, to, has(hi) ? looks(s, 1) : "stub"));
      // the gable is drawn in the terms of the wall turned to its side
      const flip = s === S || s === W;
      out.push(...gable(st, ridged, s, flip ? -(has(hi) ? 1.5 : H) : from, flip ? (has(lo) ? 1.5 : H) : to));
    } else {
      // the inner angles: a short return beside each other way that goes on
      if (has(lo)) out.push(...wall(st, s, -1.5, -H, "stub"));
      if (has(hi)) out.push(...wall(st, s, H, 1.5, "stub"));
    }
  }
  for (const [x, y, a, b] of [[-H, -H, N, W], [H, -H, N, E], [H, H, S, E], [-H, H, S, W]]) if (has(a) === has(b)) out.push(...post(st, x, y));
  out.push(...cuts(st, open, ridged), ...roof(st, open, ridged));
  if (dressed) {
    const through = open.length === 2 && (open[0] + 2) % 4 === open[1];
    for (const s of open) out.push(...turned(crest(st, -1.5, through ? 0 : -0.38), s * Q));
  }
  return out;
}

// ---------- what runs on a ridge, and the knots ----------

/** Along -y from y = `from` to `to`: the lantern of the foundry, the main of the mill, the vents of the pit. */
function crest(st: Shell, from: number, to: number): P {
  const len = to - from, y = (from + to) / 2, z = ridgeZ(st), n = Math.max(1, Math.round(len / 0.38));
  const ribs = range(n).map((i) => from + (i + 0.5) * len / n);
  if (st.kind === "cast") {
    return [box("fsoot", 0.34, len, 0.28, 0, y, z - 0.14), ...ribs.flatMap((v) => [-1, 1].map((k) => box("moltenB", 0.02, 0.2, 0.08, k * 0.175, v, z + 0.02))),
      ...[-1, 1].flatMap((k) => face(k < 0 ? "froofB" : "froof", [[k * 0.27, from, z + 0.13], [0, from, z + 0.28], [0, to, z + 0.28], [k * 0.27, to, z + 0.13]])), ...face("fsoot", [[-0.17, to, z + 0.13], [0.17, to, z + 0.13], [0, to, z + 0.26]]), rod([0, from, z + 0.29], [0, to, z + 0.29], 0.022, 0.022, "firon", 5)];
  }
  if (st.kind === "mill") return [rod([0, from, z + 0.14], [0, to, z + 0.14], 0.1, 0.1, "fironB", 10), ...ribs.flatMap((v) => [rod([0, v - 0.025, z + 0.14], [0, v + 0.025, z + 0.14], 0.122, 0.122, "fsoot", 10), box("firon", 0.14, 0.05, 0.1, 0, v, z)])];
  return ribs.flatMap((v) => [box("firon", 0.18, 0.18, 0.18, 0, v, z - 0.06), ...spire("froof", 0, v, z + 0.12, 0.26, 0.13, false)]);
}
/** The knot where the ridges of a bend or of a T meet: a little tower with its own pointed roof. */
const hub = (st: Shell): P => {
  const z = ridgeZ(st);
  return [box(st.kind === "mill" ? "fbrick" : st.wall, 0.52, 0.52, 0.56, 0, 0, z - 0.3), box("fsoot", 0.58, 0.58, 0.05, 0, 0, z + 0.24), ...[0, 1, 2, 3].flatMap((q) => turned([box("moltenB", 0.18, 0.02, 0.14, 0, -0.267, z + 0.06), box("firon", 0.022, 0.02, 0.14, 0, -0.278, z + 0.06)], q * Q)),
    ...spire(st.roof === "frust" ? "frust" : "froof", 0, 0, z + 0.3, 0.66, st.kind === "pit" ? 0.56 : 0.4)];
};

// ---------- the body: a house alone, its ends, rows, bends and Ts ----------

/** A dormer standing out of a slope, its window to the side `k` (-1 west, 1 east). */
const dormer = (st: Shell, k: number, y: number): P => {
  const x = k * 0.76, z = st.h - 0.05, top = st.h + st.rise * (FACE - 0.55) / EAVE - 0.02;
  return [box(st.wall, 0.46, 0.34, top - z, x, y, z), box("fsoot", 0.02, 0.24, 0.17, x + k * 0.235, y, top - 0.22), box("moltenB", 0.02, 0.18, 0.12, x + k * 0.247, y, top - 0.19), ...cap2(st.roofB === "firon" ? "froofB" : st.roofB, st.wall, x, y, top, 0.46, 0.34, 0.17, true)];
};
/** What the roof of a row bears on its two flanks, one tile long about y = 0. */
function onRow(st: Shell, at: number, rng: Rng): P {
  const z = st.h;
  if (st.kind === "cast") {
    if (at === 0) return [...flue(-0.74, 0.16, z, 0.82), ...flue(-0.74, -0.18, z, 0.62, 0.16), ...dormer(st, 1, 0)];
    if (at === 1) return [...dormer(st, -1, -0.22), ...dormer(st, -1, 0.22), ...chimney(0.76, 0, z, 1.0, 0.14, rng)];
    return [...chimney(-0.76, -0.18, z, 0.82, 0.11), ...chimney(-0.76, 0.18, z, 0.95, 0.11), ...dormer(st, 1, 0)];
  }
  if (st.kind === "mill") {
    if (at === 0) return [-0.72, 0.72].flatMap((x) => [box("fsoot", 0.3, 0.3, 0.36, x, 0, z), ...cap2("firon", "fsoot", x, 0, z + 0.36, 0.3, 0.3, 0.18)]).concat(pipe([[-0.72, 0, z + 0.44], [-0.1, 0, ridgeZ(st) + 0.14]], 0.05, "frust"));
    if (at === 1) return [...pipe([[0.8, -0.3, z], [0.8, -0.3, z + 0.62], [0.8, 0.3, z + 0.62], [0.8, 0.3, z]], 0.075, "fironB"), ring("frust", 0.1, 0.8, -0.3, z + 0.4, 0.08, 10), ...dormer(st, -1, 0)];
    return [...chimney(-0.74, 0, z, 1.05, 0.15, rng, "frust"), ...dormer(st, 1, -0.2), ...dormer(st, 1, 0.22)];
  }
  if (at === 0) return [...dormer(st, -1, 0), ...dormer(st, 1, 0)];
  if (at === 1) return [...flue(-0.72, -0.12, z, 0.78, 0.24), ...pipe([[0.74, 0.2, z + 0.1], [0.74, 0.2, z + 0.7], [0.92, 0.2, z + 0.7]], 0.07, "firon")];
  return [...chimney(0.74, 0.1, z, 0.85, 0.13, rng, "cinder"), ...dormer(st, -1, -0.1)];
}

/** The looks of the three rows: west, then east. */
const ROWS: Record<Shell["kind"], readonly (readonly [Look, Look])[]> = {
  cast: [["glass", "tech"], ["door", "glass"], ["plain", "glass"]],
  mill: [["glass", "tech"], ["door", "glass"], ["tech", "plain"]],
  pit: [["glass", "tech"], ["door", "plain"], ["plain", "glass"]],
};
const partsOf = (st: Shell): CutParts => ({
  Lone: (rng) => [
    ...body(st, [], (s) => s === N ? "door" : s === W ? "glass" : s === E ? "tech" : "plain", [N, S], false),
    ...(st.kind === "cast" ? [...chimney(0.68, 0.55, st.h, 1.35, 0.17, rng), ...dormer(st, -1, 0)] : st.kind === "mill" ? [...chimney(-0.72, 0.5, st.h, 1.2, 0.15, rng, "frust"), ...crest(st, -0.55, 0.55)] : [...flue(0.7, 0.55, st.h, 1.05, 0.26), ...crest(st, -0.55, 0.55)]),
  ],
  // the gable end: its door and bull's eye to the front, the ridge running to it
  End: () => [...body(st, [S], (s) => s === N ? "door" : "glass", [N], false), ...turned(crest(st, -0.9, 0.55), 2 * Q), ...lampAt(-0.9, -1.38, 0.55, "firon", "moltenB")],
  Line: (rng, at) => [...body(st, [N, S], (s) => ROWS[st.kind][at][s === W ? 0 : 1]), ...onRow(st, at, rng)],
  // open east and south: the door on the front
  Turn: () => [...body(st, [E, S], (s, t) => t === 0 ? (s === N ? "door" : "glass") : "tech"), ...hub(st)],
  // open north, east and south
  Fork: () => [...body(st, [N, E, S], (_, t) => t === 0 ? "door" : "glass"), ...hub(st)],
});

/** The back and the sides of the end of a wing, its gable to the front. */
const wing = (st: Shell, front: Look = "door"): P => body(st, [S], (s, t) => s === N ? (t ? "plain" : front) : t === 0 ? "glass" : "tech", [N], false);

// ---------- the foundry: the casting bay, the blast furnace, the great chimney ----------

/** The end of a wing: the great door open on the pour, the ladle on its gantry, the ingots. */
function casting(rng: Rng): P {
  const z = CAST.h, out: P = [...wing(CAST, "plain"), ...turned(crest(CAST, -0.5, 0.55), 2 * Q), ...chimney(-0.78, -0.3, z, 1.25, 0.15, rng), ...chimney(0.78, -0.3, z, 1.25, 0.15, rng)];
  // the mouth of the hall, its brick arch
  out.push(rod([0, F, 0.5], [0, F - 0.11, 0.5], 0.5, 0.5, "fbrickC", 18), box("fbrickC", 1.0, 0.11, 0.5, 0, F - 0.055, 0), rod([0, F - 0.09, 0.5], [0, F - 0.125, 0.5], 0.38, 0.38, "molten", 18), box("molten", 0.76, 0.035, 0.5, 0, F - 0.108, 0), box("moltenB", 0.46, 0.02, 0.38, 0, F - 0.13, 0), box("fsoot", 0.06, 0.04, 0.82, -0.2, F - 0.14, 0), box("fsoot", 0.06, 0.04, 0.82, 0.2, F - 0.14, 0));
  // the ladle before it, on its beam
  out.push(...[-0.72, 0.72].map((x) => box("firon", 0.08, 0.08, 1.05, x, -1.42, 0)), box("fironB", 1.56, 0.09, 0.09, 0, -1.42, 1.05), rod([0, -1.42, 1.05], [0, -1.42, 0.52], 0.012, 0.012, "coal", 4), cyl("fsoot", 0.14, 0.26, 0, -1.42, 0.28, 10, 0.2), cyl("moltenB", 0.17, 0.02, 0, -1.42, 0.535, 10), box("molten", 0.5, 0.16, 0.015, 0, -1.4, 0.014));
  out.push(...range(5).map((i) => box(i % 2 ? "fironB" : "firon", 0.3, 0.1, 0.075, 0.98, -1.44 + (i % 3) * 0.11, Math.floor(i / 3) * 0.075)), ...crates(-1.15, -1.4, "frust", "firon", rng, 2));
  return out;
}
/** The bend: the blast furnace over the meeting of the ridges, its catwalk, the gas brought down, the tapping at the outer
 * corner. All that rises above the roof keeps within the middle tile, all that stands at the corner within its own. */
function furnace(rng: Rng): P {
  const c = -1.0, base = ridgeZ(CAST) + 0.12, out: P = [...body(CAST, [E, S], (s, t) => t === 0 ? (s === N ? "door" : "glass") : "tech")];
  out.push(box("fbrickB", 0.96, 0.96, 0.62, c, c, 0), box("fsoot", 0.98, 0.98, 0.1, c, c, 0.62), box("fsoot", 0.98, 0.98, 0.14, c, c, 0));
  out.push(...onFaces(tap, c, -1.48));
  // the brick hearth, its fire doors, then the iron shaft swelling and closing
  out.push(box("fbrickB", 0.9, 0.9, base, 0, 0, 0), box("fsoot", 0.96, 0.96, 0.09, 0, 0, base), ...[0, 1, 2, 3].flatMap((q) => turned([box("fsoot", 0.34, 0.03, 0.36, 0, -0.455, base - 0.48), box("molten", 0.24, 0.02, 0.28, 0, -0.472, base - 0.44), box("moltenB", 0.12, 0.02, 0.14, 0, -0.482, base - 0.44)], q * Q)));
  out.push(cyl("frust", 0.38, 0.8, 0, 0, base + 0.09, 16, 0.46), cyl("firon", 0.46, 1.0, 0, 0, base + 0.89, 16, 0.25));
  for (const [z, r] of [[0.3, 0.42], [0.89, 0.465], [1.3, 0.385], [1.7, 0.3]]) out.push(ring("fsoot", r, 0, 0, base + z, 0.07, 16));
  out.push(ring("molten", 0.47, 0, 0, base + 0.7, 0.12, 16), ring("fironB", 0.47, 0, 0, base + 1.89, 0.05, 16));
  const g = base + 1.89;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, b = a + Math.PI / 6, p = (q: number, v: number): Vec3 => [Math.cos(q) * 0.45, Math.sin(q) * 0.45, v]; out.push(rod(p(a, g + 0.03), p(a, g + 0.23), 0.016, 0.016, "firon", 4), rod(p(a, g + 0.22), p(b, g + 0.22), 0.018, 0.018, "brass", 4)); }
  out.push(cyl("firon", 0.23, 0.36, 0, 0, g + 0.05, 12, 0.17), ...[-0.15, 0.15].flatMap((x) => [-0.15, 0.15].map((y) => rod([x, y, g + 0.4], [x, y, g + 0.62], 0.028, 0.028, "firon", 4))), cyl("molten", 0.13, 0.02, 0, 0, g + 0.43, 10), ...spire("froofB", 0, 0, g + 0.62, 0.5, 0.32));
  // the gas main down the front, the hot blast up the side
  out.push(...pipe([[0.12, -0.12, g + 0.3], [0.12, -0.4, g + 0.3], [0.3, -0.4, g - 0.2], [0.34, -0.4, base + 0.1]], 0.065, "fironB"), ...pipe([[-0.4, 0.14, base + 0.1], [-0.4, 0.14, base + 1.3], [-0.2, 0.1, base + 1.55]], 0.055, "frust"), ...puffs(-0.12, 0, g + 1.0, rng, 1.05));
  return out;
}
/** A tapping mouth in the hearth of the furnace, on the face seen along -y, its middle at x. */
const tap = (x: number): P => [box("fsoot", 0.4, 0.06, 0.36, x, F, 0), box("molten", 0.28, 0.02, 0.26, x, F - 0.035, 0), box("moltenB", 0.13, 0.02, 0.12, x, F - 0.048, 0), box("molten", 0.13, 0.14, 0.016, x, F - 0.08, 0.014)];
/** The T: the great chimney over the meeting of the ways, square at its foot, ringed with iron; all within the middle tile. */
function greatStack(rng: Rng): P {
  const z = CAST.h, out: P = [...body(CAST, [N, E, S], (_, t) => t === 0 ? "door" : "glass")];
  out.push(box("fbrick", 0.84, 0.84, 1.5, 0, 0, z), box("fsoot", 0.96, 0.96, 0.09, 0, 0, z + 1.5), ...[0, 1, 2, 3].flatMap((q) => turned([box("fsoot", 0.3, 0.03, 0.4, 0, -0.425, z + 0.98), box("moltenB", 0.22, 0.02, 0.33, 0, -0.445, z + 1.01), box("firon", 0.024, 0.02, 0.33, 0, -0.458, z + 1.01), box("fbrickB", 0.1, 0.1, 1.5, 0.41, -0.41, z)], q * Q)));
  for (const q of [0, 1, 2, 3]) out.push(...turned(spire("froof", 0.35, -0.35, z + 1.59, 0.24, 0.28), q * Q));
  out.push(cyl("fbrickC", 0.34, 2.1, 0, 0, z + 1.55, 14, 0.22), ...[1.95, 2.5, 3.05].map((v) => ring("firon", 0.34 - (v - 1.55) * 0.057 + 0.015, 0, 0, z + v, 0.08)), ring("molten", 0.245, 0, 0, z + 3.38, 0.07), ring("fsoot", 0.3, 0, 0, z + 3.5, 0.22), cyl("coal", 0.18, 0.02, 0, 0, z + 3.72, 12), ...puffs(-0.12, 0, z + 3.72, rng, 1.1));
  // the two iron flues climbing its flanks
  out.push(...pipe([[-0.44, 0.14, z + 0.3], [-0.44, 0.14, z + 2.0], [-0.27, 0.08, z + 2.25]], 0.035, "fironB"), ...pipe([[0.14, -0.44, z + 0.3], [0.14, -0.44, z + 1.75], [0.08, -0.29, z + 1.95]], 0.035, "frust"));
  return out;
}

// ---------- the tube mill: the rolling bay, the boiler house, the water tower ----------

/** The end of a wing: the rolls under their shelter at the front, the tubes hot from them, the stock. */
function rolling(): P {
  const z = MILL.h, out: P = [...wing(MILL, "door"), ...turned(crest(MILL, -0.5, 0.55), 2 * Q)];
  // the travelling crane along the front, over the stock
  for (const x of [-1.05, 1.05]) out.push(...[-1.46, -1.26].map((y) => rod([x, y, 0], [x, -1.36, 1.55], 0.045, 0.04, "firon", 4)));
  out.push(box("brass", 2.2, 0.1, 0.1, 0, -1.36, 1.52), box("fsoot", 0.2, 0.16, 0.12, 0.55, -1.36, 1.4), rod([0.55, -1.36, 1.4], [0.55, -1.36, 0.62], 0.01, 0.01, "coal", 4), rod([0.32, -1.36, 0.58], [0.82, -1.36, 0.58], 0.075, 0.075, "fironB", 10));
  for (const [x, v] of [[-0.82, 0.075], [-0.66, 0.075], [-0.5, 0.075], [-0.74, 0.21], [-0.58, 0.21], [-0.66, 0.345]] as const) out.push(rod([x, -1.5, v], [x, -1.24, v], 0.072, 0.072, "frust", 10), rod([x, -1.5, v], [x, -1.508, v], 0.045, 0.045, "coal", 10));
  out.push(box("fsoot", 0.6, 0.22, 0.14, 0.55, -1.36, 0), rod([0.3, -1.36, 0.2], [0.8, -1.36, 0.2], 0.07, 0.07, "molten", 10), rod([0.38, -1.36, 0.2], [0.62, -1.36, 0.2], 0.075, 0.075, "moltenB", 10));
  out.push(...[-0.76, 0.76].flatMap((x) => chimney(x, -0.4, z, 0.95, 0.12, undefined, "frust")));
  return out;
}
/** The bend: the boiler house, two boilers one over the other on a brick tower, the tall stack behind them; all above the
 * roof within the middle tile. */
function boilers(rng: Rng): P {
  const z = MILL.h, c = -1.0, base = ridgeZ(MILL) + 0.3, out: P = [...body(MILL, [E, S], (s, t) => t === 0 ? (s === N ? "door" : "glass") : "tech")];
  out.push(box("fbrick", 0.96, 0.96, z, c, c, 0), box("fsoot", 0.98, 0.98, 0.07, c, c, z), box("fsoot", 0.98, 0.98, 0.16, c, c, 0));
  out.push(...onFaces((x) => arch(x, 0.3, 0.4, 0.42), c, -1.48));
  out.push(box("fbrick", 0.92, 0.92, base, 0, 0, 0), box("fsoot", 0.97, 0.97, 0.08, 0, 0, base), ...[0, 1, 2, 3].flatMap((q) => turned([box("fsoot", 0.32, 0.03, 0.34, 0, -0.465, base - 0.46), box("moltenB", 0.24, 0.02, 0.27, 0, -0.482, base - 0.43), box("firon", 0.022, 0.02, 0.27, 0, -0.49, base - 0.43)], q * Q)));
  for (const [y, v] of [[-0.19, base + 0.36], [-0.19, base + 0.94]]) {
    out.push(rod([-0.42, y, v], [0.42, y, v], 0.26, 0.26, "frust", 14), ...[-0.3, 0, 0.3].map((x) => rod([x - 0.025, y, v], [x + 0.025, y, v], 0.28, 0.28, "fsoot", 14)), ...[-1, 1].map((k) => rod([k * 0.42, y, v], [k * 0.47, y, v], 0.15, 0.15, "brass", 12)));
    out.push(...[-0.24, 0.24].map((x) => box("firon", 0.1, 0.36, 0.14, x, y, v - 0.34)));
  }
  out.push(cyl("firon", 0.08, 0.2, -0.12, -0.19, base + 1.18, 8), rock("brass", -0.12, -0.19, base + 1.42, 0.1, 0.1, 0.09, () => 0.5, 0, 1), ...pipe([[0.18, -0.19, base + 1.18], [0.18, -0.19, base + 1.45], [0.18, 0.22, base + 1.45]], 0.055, "fironB"));
  out.push(...chimney(0.06, 0.27, base, 2.5, 0.17, undefined, "fbrickC"), ...puffs(-0.15, 0.27, base + 2.5, rng, 1.05));
  return out;
}
/** The T: the water tower, an iron tank hooped on its brick shaft and legs under a pointed roof; all within the middle tile. */
function waterTower(): P {
  const z = MILL.h, t = z + 1.9, out: P = [...body(MILL, [N, E, S], (_, t) => t === 0 ? "door" : "glass")];
  out.push(box("fbrick", 0.86, 0.86, z + 0.5, 0, 0, 0), box("fsoot", 0.96, 0.96, 0.08, 0, 0, z + 0.5), ...[0, 1, 2, 3].flatMap((q) => turned([rod([-0.4, -0.4, z + 0.55], [-0.33, -0.33, t], 0.05, 0.05, "firon", 5), rod([-0.39, -0.39, z + 0.6], [0.34, -0.34, t - 0.1], 0.022, 0.022, "firon", 4), rod([0.39, -0.39, z + 0.6], [-0.34, -0.34, t - 0.1], 0.022, 0.022, "firon", 4)], q * Q)));
  out.push(cyl("fsoot", 0.47, 0.09, 0, 0, t, 16), cyl("frust", 0.43, 1.15, 0, 0, t + 0.09, 16), ...[0.14, 0.62, 1.14].map((v) => ring("firon", 0.445, 0, 0, t + v, 0.07, 16)), ...[0.45, 0.93].map((v) => ring("fbrickC", 0.435, 0, 0, t + v, 0.05, 16)), cyl("froof", 0.485, 0.6, 0, 0, t + 1.24, 16, 0.02), rod([0, 0, t + 1.8], [0, 0, t + 2.2], 0.025, 0.012, "brass", 5), box("moltenB", 0.14, 0.03, 0.2, 0, -0.435, t + 0.68), box("brass", 0.2, 0.04, 0.035, 0, -0.44, t + 0.64));
  out.push(...pipe([[0.16, -0.16, t], [0.16, -0.16, z + 0.62], [0.4, -0.4, z + 0.62]], 0.07, "fironB"), ...pipe([[-0.14, -0.44, z + 0.55], [-0.14, -0.44, t - 0.04]], 0.04, "brass"));
  return out;
}

// ---------- the pit head: the ore hopper, the headframe, the coke ovens ----------

/** The end of a wing: the hopper raised on the front under its own roof, the belt that feeds it, the wagon beneath. */
function hopper(rng: Rng): P {
  const z = PIT.h, out: P = [...wing(PIT, "door"), ...turned(crest(PIT, -0.45, 0.55), 2 * Q), ...chimney(-0.76, -0.2, z, 0.9, 0.12, rng, "cinder")];
  out.push(box("fbrickB", 0.9, 0.42, 0.55, 0, -1.3, z + 0.35), box("fsoot", 0.98, 0.48, 0.07, 0, -1.3, z + 0.35), ...cap2("froof", "fbrickB", 0, -1.3, z + 0.9, 0.9, 0.42, 0.34), box("moltenB", 0.2, 0.02, 0.18, 0, -1.52, z + 0.55));
  for (const x of [-0.42, 0.42]) out.push(box("firon", 0.08, 0.08, z + 0.36, x, -1.46, 0), box("firon", 0.08, 0.08, z + 0.36, x, -1.18, 0));
  out.push(...face("firon", [[-0.36, -1.48, z + 0.36], [0.36, -1.48, z + 0.36], [0.13, -1.38, z - 0.06], [-0.13, -1.38, z - 0.06]], 0.06), box("fsoot", 0.2, 0.18, 0.1, 0, -1.34, z - 0.14));
  out.push(box("frust", 0.52, 0.3, 0.24, 0, -1.36, 0.12), box("fsoot", 0.56, 0.34, 0.035, 0, -1.36, 0.34), ...range(6).map((i) => rock("coal", -0.18 + (i % 3) * 0.18, -1.42 + Math.floor(i / 3) * 0.12, 0.4, 0.09, 0.08, 0.06, rng, 0.3, 0)));
  for (const x of [-0.18, 0.18]) for (const y of [-1.52, -1.2]) out.push(rod([x, y - 0.02, 0.09], [x, y + 0.02, 0.09], 0.09, 0.09, "coal", 10));
  out.push(...face("fsoot", [[1.46, -1.45, 0.06], [1.46, -1.2, 0.06], [0.45, -1.2, z + 0.7], [0.45, -1.45, z + 0.7]], 0.05), ...range(5).map((i) => rock("coal", 1.36 - i * 0.2, -1.32, 0.18 + i * 0.3, 0.08, 0.08, 0.06, rng, 0.35, 0)), rod([1.0, -1.32, 0], [1.0, -1.32, 0.66], 0.035, 0.035, "firon", 4));
  return out;
}
/** The bend: the headframe over the meeting of the ridges, its two wheels under a little roof, the shaft house at the outer
 * corner; all above the roof within the middle tile. */
function headframe(): P {
  const c = -1.0, z = PIT.h, base = ridgeZ(PIT) + 0.1, top = base + 1.55, out: P = [...body(PIT, [E, S], (s, t) => t === 0 ? (s === N ? "door" : "glass") : "tech")];
  out.push(box("fbrick", 0.96, 0.96, z + 0.1, c, c, 0), box("fsoot", 0.98, 0.98, 0.16, c, c, 0), box("fsoot", 0.98, 0.98, 0.08, c, c, z + 0.1));
  out.push(...onFaces((x) => arch(x, 0.2, 0.46, 0.4), c, -1.48));
  out.push(box("fbrick", 0.9, 0.9, base, 0, 0, 0), box("fsoot", 0.97, 0.97, 0.09, 0, 0, base), ...[0, 1, 2, 3].flatMap((q) => turned([box("fsoot", 0.34, 0.03, 0.34, 0, -0.455, base - 0.46), box("moltenB", 0.26, 0.02, 0.27, 0, -0.472, base - 0.43), box("firon", 0.022, 0.02, 0.27, 0, -0.485, base - 0.43)], q * Q)));
  out.push(...lattice(0, 0, base + 0.09, top, 0.42, 0.3, "frust", 4, 0.042), box("firon", 0.86, 0.86, 0.09, 0, 0, top), box("coal", 0.3, 0.3, 0.02, 0, 0, base + 0.09));
  for (const y of [-0.17, 0.17]) {
    const at = (i: number): Vec3 => [Math.cos(i / 14 * Math.PI * 2) * 0.36, y, top + 0.47 + Math.sin(i / 14 * Math.PI * 2) * 0.36];
    for (let i = 0; i < 14; i++) out.push(rod(at(i), at(i + 1), 0.042, 0.042, "fsoot", 5));
    for (let i = 0; i < 7; i++) out.push(rod(at(i), at(i + 7), 0.018, 0.018, "brass", 4));
    out.push(rod([0, y, top + 0.09], [0, y, top + 0.47], 0.04, 0.04, "firon", 5), rod([0.36, y, top + 0.47], [0.22, y, base + 0.1], 0.012, 0.012, "coal", 4));
  }
  for (const [x, y] of [[-0.41, -0.41], [0.41, -0.41], [0.41, 0.41], [-0.41, 0.41]]) out.push(rod([x, y, top], [x, y, top + 0.95], 0.035, 0.035, "firon", 4));
  out.push(...spire("froof", 0, 0, top + 0.95, 0.94, 0.55));
  return out;
}
/** The T: the coke tower over the meeting of the ways, gabled, its ovens' glow and its two stacks; all within the middle tile. */
function coke(rng: Rng): P {
  const z = PIT.h, h = 2.1, out: P = [...body(PIT, [N, E, S], (_, t) => t === 0 ? "door" : "glass")];
  out.push(box("cinder", 0.88, 0.88, h, 0, 0, z), ...[0.82, 1.46, h].map((v) => box("fsoot", 0.96, 0.96, 0.08, 0, 0, z + v)), ...cap2("froof", "cinder", 0, 0, z + h + 0.08, 0.8, 0.78, 0.5, true));
  for (const q of [0, 1, 2, 3]) for (const v of [0.94, 1.58]) out.push(...turned([-0.21, 0.21].flatMap((x) => [box("fsoot", 0.26, 0.03, 0.4, x, -0.445, z + v), box("molten", 0.18, 0.02, 0.32, x, -0.465, z + v + 0.03), box("moltenB", 0.09, 0.02, 0.16, x, -0.476, z + v + 0.03), box("firon", 0.022, 0.02, 0.32, x, -0.486, z + v + 0.03)]), q * Q));
  for (const q of [0, 1, 2, 3]) out.push(...turned([box("firon", 0.08, 0.08, h, -0.43, -0.43, z)], q * Q));
  out.push(...chimney(-0.24, 0.2, z + h + 0.1, 1.45, 0.15, undefined, "fbrick"), ...chimney(0.24, -0.2, z + h + 0.1, 1.05, 0.13, undefined, "fbrick"), ...puffs(-0.33, 0.2, z + h + 1.55, rng, 0.9), ...puffs(0.12, -0.2, z + h + 1.15, rng, 0.75));
  return out;
}

export const FOUNDRY_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    fdryhall: { kind: "fdhall", head: "fdcast", bend: "fdfurnace", fork: "fdstack", name: "La fonderie", looks: ["aux cheminées carrées", "à la grande cheminée", "aux cheminées jumelles"] },
    fdrymill: { kind: "fdmill", head: "fdroll", bend: "fdboiler", fork: "fdtank", name: "Le laminoir à tubes", looks: ["aux aérations", "à la conduite", "à la cheminée"] },
    fdrypit: { kind: "fdpit", head: "fdhopper", bend: "fdshaft", fork: "fdcoke", name: "Le carreau de la mine", looks: ["aux lucarnes", "à la souche", "à la cheminée"] },
  },
  names: {
    fdhall: "Fonderie", fdcast: "Halle de coulée", fdfurnace: "Haut-fourneau", fdstack: "Grande cheminée",
    fdmill: "Laminoir à tubes", fdroll: "Parc à tubes", fdboiler: "Chaufferie", fdtank: "Château d’eau",
    fdpit: "Carreau de la mine", fdhopper: "Trémie à minerai", fdshaft: "Chevalement", fdcoke: "Tour à coke",
  },
  own: { fdhall: partsOf(CAST), fdmill: partsOf(MILL), fdpit: partsOf(PIT) },
  joined: {
    fdcast: { Head: casting }, fdfurnace: { Turn: furnace }, fdstack: { Fork: greatStack },
    fdroll: { Head: rolling }, fdboiler: { Turn: boilers }, fdtank: { Fork: waterTower },
    fdhopper: { Head: hopper }, fdshaft: { Turn: headframe }, fdcoke: { Fork: coke },
  },
};
