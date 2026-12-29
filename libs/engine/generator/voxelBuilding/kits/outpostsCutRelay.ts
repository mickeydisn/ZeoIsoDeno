/**
 * The hidden station of the woods (age 6) as cut shapes: three buildings of timber and green steel on stone footings.
 * The station, the wire works and the crystal house. Each stands on its cells tile by tile (cutKit.ts): a house alone,
 * the ends, rows, bends and Ts of its body, a wing end and two different annexes. Every body is one footprint (the
 * middle square and an arm to each open side), its walls at x or y = ±H; the pitched roof has the same eaves and ridge
 * at every edge of a tile, mitred where the ways meet; the annexes bear roofs of their own. Every tile is closed up to its
 * roof on its cut sides too, by walls hidden once the tiles stand together. What rises over the roof of an annex stays
 * inside its middle tile (x and y within 0.5), so that the tile alone bears it whole. Fronts to -y. Pure.
 */
import { box, cyl, moved, type Primitive, Q, type Rng, rock, rod, sheet, turned, type Vec3 } from "./homesTools.ts";
import { crates, dish, domeOf, lampAt, lattice, pipe } from "./outpostsLate.ts";
import type { CutBuilding, CutJoined, CutParts } from "./cutKit.ts";

type P = Primitive[];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const face = (role: string, pts: Vec3[], thick = 0.035): P => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const ring = (role: string, r: number, x: number, y: number, z: number, h = 0.05, sides = 16): Primitive => cyl(role, r, h, x, y, z, sides);
const dot = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, () => 0.5, 0, 1);
const beacon = (x: number, y: number, z: number, h: number): P => [rod([x, y, z], [x, y, z + h], 0.022, 0.01, "rsteel", 5), dot("rred", x, y, z + h + 0.02, 0.05)];
const moss = (x: number, y: number, z: number, rng: Rng, k = 1): Primitive => rock(rng() < 0.5 ? "rmoss" : "rmossB", x, y, z, 0.13 * k, 0.11 * k, 0.05 * k, rng, 0.3, 1);
const fir = (x: number, y: number, s: number): P => [cyl("fsoot", 0.07 * s, 0.4 * s, x, y, 0, 7), ...range(4).map((i) => cyl(i % 2 ? "rfirB" : "rfir", (0.4 - i * 0.07) * s, 0.6 * s, x, y, (0.28 + i * 0.32) * s, 8, 0.01))];
/** A crystal: a six-sided prism and its point. */
const crystal = (x: number, y: number, z: number, h: number, r: number, role = "rglow"): P => [cyl(role, r, h * 0.7, x, y, z, 6), cyl("rglass", r, h * 0.3, x, y, z + h * 0.7, 6, 0.01)];
/** A drum of wire lying along x. */
const drum = (x: number, y: number, z: number, r: number): P => [rod([x - 0.17, y, z + r], [x - 0.12, y, z + r], r, r, "rwoodC", 12), rod([x + 0.12, y, z + r], [x + 0.17, y, z + r], r, r, "rwoodC", 12), rod([x - 0.12, y, z + r], [x + 0.12, y, z + r], r * 0.7, r * 0.7, "rcopper", 12), rod([x - 0.19, y, z + r], [x + 0.19, y, z + r], r * 0.16, r * 0.16, "fsoot", 6)];
/** A wheel in the plane x = const. */
const wheel = (x: number, y: number, z: number, r: number): P => {
  const at = (i: number, k = 1, dx = 0): Vec3 => [x + dx, y + Math.cos(i / 12 * Math.PI * 2) * r * k, z + Math.sin(i / 12 * Math.PI * 2) * r * k];
  return [...range(12).flatMap((i) => [-0.1, 0.1].flatMap((dx) => [rod(at(i, 1, dx), at(i + 1, 1, dx), 0.045, 0.045, "rwoodB", 5), rod([x + dx, y, z], at(i, 1, dx), 0.022, 0.022, "rwoodC", 4)])), ...range(12).flatMap((i) => face("rwood", [at(i, 0.88, -0.11), at(i, 0.88, 0.11), at(i, 1.14, 0.11), at(i, 1.14, -0.11)], 0.03)), rod([x - 0.2, y, z], [x + 0.2, y, z], 0.09, 0.09, "rsteelB", 8)];
};

// ---------- the three shells ----------

/** Sides as quarter turns from the wall seen along -y (the front). */
const N = 0, E = 1, S = 2, W = 3;
const H = 1.13, T = 0.16, F = -H - T / 2;
/** Half width of a pitched roof, eaves included, and how far its ridge rises. */
const RW = 1.3, RISE = 0.66;

interface Shell {
  kind: "station" | "wire" | "gem";
  h: number;
  wall: string;
  seam: string;
  post: string;
  /** The two courses of the roof. */
  roof: [string, string];
  ridge: string;
}
const STATION: Shell = { kind: "station", h: 0.98, wall: "rwood", seam: "rwoodB", post: "rsteelB", roof: ["rmossB", "rmoss"], ridge: "rwoodB" };
const WIRE: Shell = { kind: "wire", h: 1.05, wall: "rpanel", seam: "rpanelC", post: "rpanelB", roof: ["rtin", "rtinB"], ridge: "rcopper" };
const GEM: Shell = { kind: "gem", h: 0.9, wall: "rwoodC", seam: "rwoodB", post: "rwoodB", roof: ["rglass", "rglassB"], ridge: "rsteel" };

/** `win`: the windows; `door`; `tech`: what each building hangs on its walls; `plain`; `stub`. */
type Look = "win" | "door" | "tech" | "plain" | "stub";

/** A length of wall on side `s`, from `u0` to `u1` in world terms (x on the north and south, y on the east and west). */
function wall(st: Shell, s: number, u0: number, u1: number, look: Look): P {
  const [a, b] = s === S || s === W ? [-u1, -u0] : [u0, u1], mid = (a + b) / 2, len = b - a, h = st.h;
  const out: P = [box(st.wall, len, T, h, mid, -H, 0), box(st.post, len, T + 0.06, 0.07, mid, -H, h - 0.04)];
  if (look !== "door") out.push(box("rbase", len, T + 0.07, 0.17, mid, -H, 0), ...range(Math.max(1, Math.round(len / 0.3))).map((i, _, all) => box("rbaseB", 0.02, 0.012, 0.17, a + (i + 0.6) * len / all.length, F - 0.038, 0)));
  if (st.kind === "station") {
    // boards laid flat
    for (const z of [0.3, 0.45, 0.6, 0.75]) out.push(box(st.seam, len, 0.012, 0.018, mid, F - 0.004, z));
  } else if (st.kind === "wire") {
    // ribbed sheets
    const n = Math.max(1, Math.round(len / 0.2));
    for (let i = 0; i < n; i++) out.push(box(st.seam, 0.055, 0.02, h - 0.24, a + (i + 0.5) * len / n, F - 0.006, 0.17));
  } else {
    // a timber frame and its braces
    const n = Math.max(1, Math.round(len / 0.5)), w = len / n;
    for (let i = 0; i <= n; i++) out.push(box(st.seam, 0.06, 0.025, h - 0.2, Math.min(b - 0.03, Math.max(a + 0.03, a + i * w)), F - 0.008, 0.17));
    out.push(box(st.seam, len, 0.02, 0.04, mid, F - 0.008, 0.45));
    if (look !== "door") for (let i = 0; i < n; i++) out.push(rod([a + i * w, F - 0.012, 0.18], [a + (i + 1) * w, F - 0.012, 0.45], 0.018, 0.018, st.seam, 4));
  }
  const w = Math.min(0.72, len - 0.14);
  if (look === "win") {
    if (st.kind === "station") {
      out.push(box("rsteelB", w, 0.035, 0.36, mid, F - 0.008, 0.4), box("rglow", w - 0.09, 0.03, 0.26, mid, F - 0.022, 0.45), ...[-0.17, 0, 0.17].map((x) => box("rsteelB", 0.03, 0.03, 0.3, mid + x * w / 0.72, F - 0.032, 0.43)), box("rwoodC", w + 0.1, 0.11, 0.035, mid, F - 0.04, 0.37), ...[-1, 1].map((k) => box("rpanel", 0.09, 0.03, 0.34, mid + k * (w / 2 + 0.06), F - 0.012, 0.41)));
    } else if (st.kind === "wire") {
      for (const x of [-0.21, 0.21]) out.push(rod([mid + x, F + 0.02, 0.6], [mid + x, F - 0.03, 0.6], 0.17, 0.17, "rsteel", 14), rod([mid + x, F - 0.03, 0.6], [mid + x, F - 0.042, 0.6], 0.12, 0.12, "rglow", 14), box("rsteelB", 0.24, 0.015, 0.022, mid + x, F - 0.05, 0.59), box("rsteelB", 0.022, 0.015, 0.24, mid + x, F - 0.05, 0.48));
    } else {
      // tall lights, pointed
      for (const x of [-0.24, 0, 0.24]) {
        const c = mid + x * Math.min(1, len);
        out.push(box("rwoodB", 0.18, 0.035, 0.44, c, F - 0.01, 0.28), box("rglow", 0.11, 0.03, 0.36, c, F - 0.022, 0.32), ...face("rwoodB", [[c - 0.09, F - 0.02, 0.72], [c + 0.09, F - 0.02, 0.72], [c, F - 0.02, 0.83]]), box("rwoodB", 0.13, 0.02, 0.02, c, F - 0.036, 0.52));
      }
    }
  } else if (look === "tech") {
    if (st.kind === "station") {
      // the cabinet of the lines and its insulators
      out.push(box("rpanelB", 0.46, 0.09, 0.44, mid, F - 0.02, 0.28), box("rsteel", 0.02, 0.02, 0.38, mid, F - 0.07, 0.31), ...[-0.14, 0.14].flatMap((x) => [dot("rglow", mid + x, F - 0.07, 0.62, 0.028), ...pipe([[mid + x, F - 0.06, 0.72], [mid + x, F - 0.06, h + 0.04]], 0.02, "fsoot"), cyl("rwhite", 0.035, 0.08, mid + x, F - 0.06, h + 0.02, 8)]));
    } else if (st.kind === "wire") {
      // a reel of wire on its bracket, the cable running up
      out.push(rod([mid, F, 0.55], [mid, F - 0.14, 0.55], 0.05, 0.05, "rsteelB", 8), rod([mid, F - 0.04, 0.55], [mid, F - 0.06, 0.55], 0.27, 0.27, "rwoodC", 14), rod([mid, F - 0.06, 0.55], [mid, F - 0.13, 0.55], 0.2, 0.2, "rcopper", 14), rod([mid, F - 0.13, 0.55], [mid, F - 0.15, 0.55], 0.25, 0.25, "rwoodC", 14), ...pipe([[mid + 0.2, F - 0.09, 0.62], [mid + 0.34, F - 0.06, 0.8], [mid + 0.34, F - 0.06, h + 0.02]], 0.022, "rcopper"));
    } else {
      // a shelf of rough crystals in the dry
      out.push(box("rwoodB", w, 0.18, 0.04, mid, F - 0.08, 0.34), ...[-0.22, 0, 0.22].flatMap((x, i) => crystal(mid + x, F - 0.09, 0.38, 0.2 + (i % 2) * 0.12, 0.055)), box("rmossB", w + 0.08, 0.22, 0.04, mid, F - 0.08, 0.76), ...[-1, 1].map((k) => rod([mid + k * w / 2, F, 0.6], [mid + k * w / 2, F - 0.17, 0.77], 0.018, 0.018, "rwoodB", 4)));
    }
  } else if (look === "plain") {
    if (st.kind === "station") {
      // the winter's logs
      for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - row; i++) { const x = mid - 0.35 + i * 0.14 + row * 0.07, z = 0.08 + row * 0.12; out.push(rod([x, F, z], [x, F - 0.17, z], 0.066, 0.066, "rwoodB", 8), rod([x, F - 0.17, z], [x, F - 0.18, z], 0.05, 0.05, "rwoodC", 8)); }
      out.push(box("rsteelB", 0.3, 0.035, 0.22, mid, F - 0.008, 0.55), box("rglow", 0.22, 0.03, 0.14, mid, F - 0.022, 0.59));
    } else if (st.kind === "wire") {
      out.push(box("rsteelB", 0.46, 0.04, 0.32, mid, F - 0.01, 0.4), ...range(4).map((i) => box("fsoot", 0.4, 0.02, 0.028, mid, F - 0.035, 0.45 + i * 0.065)), ...pipe([[mid - 0.38, F - 0.07, 0], [mid - 0.38, F - 0.07, h - 0.1]], 0.04, "rsteel"));
    } else {
      out.push(rod([mid, F + 0.02, 0.62], [mid, F - 0.02, 0.62], 0.17, 0.17, "rwoodB", 6), rod([mid, F - 0.02, 0.62], [mid, F - 0.032, 0.62], 0.12, 0.12, "rglow", 6));
    }
  }
  if (look === "door") {
    const wide = st.kind === "wire" ? 0.62 : 0.44, tall = 0.66;
    out.push(box(st.post, wide + 0.14, 0.07, tall + 0.07, mid, F, 0), box(st.kind === "wire" ? "rsteel" : "rwoodB", wide, 0.05, tall, mid, F - 0.025, 0), box("rbase", wide + 0.24, 0.26, 0.05, mid, F - 0.12, 0));
    out.push(...(st.kind === "wire" ? range(6).map((i) => box("rsteelB", wide, 0.012, 0.022, mid, F - 0.055, 0.1 + i * 0.1)) : [box("rwoodC", 0.02, 0.02, tall - 0.05, mid, F - 0.055, 0), box("rglow", 0.12, 0.02, 0.1, mid, F - 0.056, 0.46), dot("brass", mid + 0.1, F - 0.07, 0.3, 0.025)]));
    // a little hood on two brackets, a lamp under it
    const z = tall + 0.13;
    out.push(...face(st.roof[0], [[mid - wide / 2 - 0.16, F, z + 0.12], [mid + wide / 2 + 0.16, F, z + 0.12], [mid + wide / 2 + 0.16, F - 0.28, z], [mid - wide / 2 - 0.16, F - 0.28, z]], 0.045), ...[-1, 1].map((k) => rod([mid + k * (wide / 2 + 0.1), F, z - 0.18], [mid + k * (wide / 2 + 0.1), F - 0.22, z], 0.018, 0.018, st.post, 4)), dot("moltenB", mid, F - 0.14, z - 0.04, 0.035));
  }
  return turned(out, s * Q);
}

/** Where the walls turn. */
const post = (st: Shell, x: number, y: number): P => [
  box("rbase", 0.34, 0.34, 0.2, x, y, 0), box(st.post, 0.22, 0.22, st.h + 0.06, x, y, 0), box(st.kind === "wire" ? "rcopper" : "rsteel", 0.25, 0.25, 0.05, x, y, st.h - 0.22), box(st.kind === "gem" ? "rsteel" : "rpanelB", 0.29, 0.29, 0.07, x, y, st.h + 0.04),
];

const eaveZ = (st: Shell, x: number) => st.h + RISE * (1 - Math.abs(x) / RW);
/**
 * One arm of the roof, from the middle out to -y up to `len`: two slopes of courses along the ridge. At the middle each
 * slope is cut by what stands on its side: a valley with an arm there, straight with the arm opposite, else a hip.
 */
function arm(st: Shell, len: number, valley: (k: number) => boolean, through: boolean, from = 0): P {
  const out: P = [], n = 6;
  for (const k of [-1, 1]) {
    const end = (x: number) => from ? -from : valley(k) ? -x : through ? 0 : x;
    for (let i = 0; i < n; i++) {
      const x0 = i * RW / n, x1 = (i + 1) * RW / n, z0 = eaveZ(st, x0), z1 = eaveZ(st, x1) + 0.035;
      out.push(...face(st.roof[i % 2], [[k * x0, -len, z0], [k * x1, -len, z1], [k * x1, end(x1), z1], [k * x0, end(x0), z0]], 0.03));
    }
    // the eave board
    out.push(rod([k * RW, -len, st.h + 0.02], [k * RW, end(RW), st.h + 0.02], 0.03, 0.03, st.ridge, 4));
    // the rafters or the ribs showing
    for (let y = -len + 0.25; y < -0.15; y += st.kind === "station" ? 9 : 0.34) if (from ? y < -from : y < end(RW) - 0.05) out.push(rod([0, y, eaveZ(st, 0) + 0.035], [k * RW, y, eaveZ(st, RW) + 0.05], 0.018, 0.018, st.kind === "gem" ? "rsteel" : "rtinB", 4));
  }
  out.push(rod([0, -len, st.h + RISE + 0.035], [0, from ? -from : 0, st.h + RISE + 0.035], 0.055, 0.055, st.ridge, 6));
  return out;
}
/** The triangle that closes a roof across its arm, at y = `y`. */
function gable(st: Shell, y: number, eye = true): P {
  const z = st.h, zh = eaveZ(st, H), top = z + RISE;
  const out = face(st.kind === "gem" ? "rglass" : st.wall, [[-H, y, z], [H, y, z], [H, y, zh], [0, y, top], [-H, y, zh]], 0.06);
  for (const k of [-1, 1]) out.push(rod([k * RW, y - 0.04, z + 0.02], [0, y - 0.04, top + 0.04], 0.038, 0.038, st.ridge, 4));
  if (eye) out.push(rod([0, y - 0.02, z + 0.24], [0, y - 0.07, z + 0.24], 0.17, 0.17, st.kind === "wire" ? "rsteel" : "rwoodB", st.kind === "gem" ? 6 : 14), rod([0, y - 0.07, z + 0.24], [0, y - 0.082, z + 0.24], 0.12, 0.12, "rglow", st.kind === "gem" ? 6 : 14));
  else out.push(box(st.seam, H * 1.6, 0.02, 0.035, 0, y - 0.04, z + 0.14));
  return out;
}

/** How high the roof is at (x, y), inside the footprint. */
type Roof = (x: number, y: number) => number;

/** The pitched roof of a body whose arms go to `arms`, of which `ends` stop at a gable: read as `arm` draws it. */
function pitched(st: Shell, open: readonly number[]): Roof {
  const ends = open.length === 0 ? [E, W] : open.length === 1 ? [(open[0] + 2) % 4] : [], arms = [...open, ...ends];
  return (x, y) => {
    let best = st.h;
    for (const s of arms) {
      const [u, v] = [[x, y], [y, -x], [-x, -y], [-y, x]][s], a = Math.abs(u);
      const end = arms.includes((s + (u > 0 ? 1 : 3)) % 4) ? -a : arms.includes((s + 2) % 4) ? 0 : a;
      if (v >= -(ends.includes(s) ? H + 0.14 : 1.5) && v <= end + 1e-6) best = Math.max(best, eaveZ(st, a));
    }
    return best;
  };
}

/** A wall on a cut side, from a to b, its face turned to `out`: boards to the roof, a beam, the footing, its posts. */
function inner(st: Shell, roof: Roof, axis: "x" | "y", c: number, a: number, b: number, out: number): P {
  const P = (u: number, z: number, d = 0): Vec3 => axis === "x" ? [c + d * out, u, z] : [u, c + d * out, z];
  const top = (u: number) => axis === "x" ? roof(c, u) - 0.05 : roof(u, c) - 0.05;
  const marks = [a, -0.55, -0.45, 0, 0.45, 0.55, b].filter((u) => u >= a && u <= b).sort((p, q) => p - q);
  const us = marks.slice(1).flatMap((q, i) => { const p = marks[i], n = Math.ceil((q - p) / 0.25 - 1e-6); return range(n).map((j) => p + (q - p) * j / n); }).concat(b);
  const list: P = [], bar = (u: number, v: number, z0: number, z1: number, d: number, role: string) => list.push(...face(role, [P(u, z0, d), P(v, z0, d), P(v, z1, d), P(u, z1, d)], 0.012));
  for (let i = 0; i + 1 < us.length; i++) {
    const u = us[i], v = us[i + 1];
    list.push(...face(st.wall, [P(u, 0), P(v, 0), P(v, top(v)), P(u, top(u))], 0.035));
    bar(u, v, 0, 0.17, 0.03, "rbase");
    bar(u, v, st.h - 0.06, st.h + 0.02, 0.028, st.post);
    if (st.kind === "station") for (const z of [0.3, 0.45, 0.6, 0.75]) bar(u, v, z, z + 0.018, 0.022, st.seam);
    else if (st.kind === "gem") bar(u, v, 0.45, 0.49, 0.022, st.seam);
    list.push(rod(P(u, top(u)), P(v, top(v)), 0.02, 0.02, st.seam, 4));
  }
  if (st.kind !== "station") for (let u = a + 0.11; u < b - 0.05; u += st.kind === "wire" ? 0.2 : 0.5) bar(u - 0.025, u + 0.025, 0.17, st.h - 0.06, 0.024, st.seam);
  // a lit pane in the middle of each tile it spans
  for (const u of [-1, 0, 1].map((k) => k * 0.8).filter((u) => u - 0.2 > a && u + 0.2 < b)) { bar(u - 0.19, u + 0.19, 0.38, 0.76, 0.032, st.post); bar(u - 0.14, u + 0.14, 0.43, 0.71, 0.04, "rglow"); bar(u - 0.012, u + 0.012, 0.43, 0.71, 0.046, st.post); }
  for (const u of [a, -0.55, -0.45, 0.45, 0.55, b].filter((u) => u >= a && u <= b)) { const p = P(u, 0, 0); list.push(box(st.post, 0.09, 0.09, top(u) - 0.02, p[0], p[1], 0)); }
  return list;
}

/** The walls that close each tile of a body on its cut sides, inside its footprint. */
function cuts(st: Shell, open: readonly number[], roof: Roof): P {
  const has = (s: number) => open.includes(s), I = H - T / 2 - 0.02;
  return (["x", "y"] as const).flatMap((axis) => {
    const [lo, hi] = axis === "x" ? [N, S] : [W, E], [near, far] = axis === "x" ? [W, E] : [N, S];
    const a = has(lo) ? -1.49 : -I, b = has(hi) ? 1.49 : I;
    return [[-0.55, 1], [-0.45, -1], [0.45, 1], [0.55, -1], ...has(near) ? [[-1.45, -1]] : [], ...has(far) ? [[1.45, 1]] : []].flatMap(([c, out]) => inner(st, roof, axis, c, a, b, out));
  });
}

/**
 * The body of a building on the sides `open` (NESW at turn 0; north is the front, -y): walls all round its footprint, one
 * length per tile with the look `looks` gives it, the posts where they turn, and its pitched roof. `own`: the roof is left
 * to the caller, who says how high it is.
 */
function body(st: Shell, open: readonly number[], looks: (side: number, tile: -1 | 0 | 1) => Look, own?: Roof): P {
  const has = (s: number) => open.includes(s), out: P = [];
  const slab = (x0: number, x1: number, y0: number, y1: number): P => [box("rwoodB", x1 - x0, y1 - y0, 0.04, (x0 + x1) / 2, (y0 + y1) / 2, st.h - 0.03), box("fsoot", x1 - x0, y1 - y0, 0.01, (x0 + x1) / 2, (y0 + y1) / 2, 0)];
  out.push(...slab(-H, H, -H, H));
  if (has(N)) out.push(...slab(-H, H, -1.5, -H));
  if (has(S)) out.push(...slab(-H, H, H, 1.5));
  if (has(W)) out.push(...slab(-1.5, -H, -H, H));
  if (has(E)) out.push(...slab(H, 1.5, -H, H));
  for (const s of [N, E, S, W]) {
    // the sides met at the low and at the high end of this one
    const [lo, hi] = s === N || s === S ? [W, E] : [N, S];
    if (!has(s)) {
      const from = has(lo) ? -1.5 : -H, to = has(hi) ? 1.5 : H;
      out.push(...wall(st, s, from, -0.5, has(lo) ? looks(s, -1) : "stub"), ...wall(st, s, -0.5, 0.5, looks(s, 0)), ...wall(st, s, 0.5, to, has(hi) ? looks(s, 1) : "stub"));
    } else {
      // the inner angles: a short return beside each other way that goes on
      if (has(lo)) out.push(...wall(st, s, -1.5, -H, "stub"));
      if (has(hi)) out.push(...wall(st, s, H, 1.5, "stub"));
    }
  }
  for (const [x, y, a, b] of [[-H, -H, N, W], [H, -H, N, E], [H, H, S, E], [-H, H, S, W]]) if (has(a) === has(b)) out.push(...post(st, x, y));
  out.push(...cuts(st, open, own ?? pitched(st, open)));
  if (own) return out;
  // a house alone or an end of a row: the roof runs on past the middle to its gables
  const ends = open.length === 0 ? [E, W] : open.length === 1 ? [(open[0] + 2) % 4] : [];
  const arms = [...open, ...ends];
  for (const s of arms) {
    const short = ends.includes(s);
    out.push(...turned([...arm(st, short ? H + 0.14 : 1.5, (k) => arms.includes((s + (k > 0 ? 1 : 3)) % 4), arms.includes((s + 2) % 4)), ...short ? gable(st, -H) : []], s * Q));
  }
  return out;
}

// ---------- the body: a house alone, its ends, rows, bends and Ts ----------

/** What the roof of a row bears on its two flanks, one tile long about y = 0. */
function onRow(st: Shell, at: number, rng: Rng): P {
  const z = (x: number) => eaveZ(st, x) + 0.03, r = st.h + RISE;
  const mosses = (): P => st.kind === "station" ? range(5).map(() => { const x = (rng() - 0.5) * 2.2; return moss(x, (rng() - 0.5) * 0.6, z(x), rng); }) : [];
  if (st.kind === "station") {
    if (at === 0) return [...mosses(), box("rwoodC", 0.42, 0.46, 0.42, -0.78, 0, z(0.9)), box("rsteelB", 0.03, 0.34, 0.24, -1.0, 0, z(0.9) + 0.12), box("rglow", 0.03, 0.26, 0.16, -1.015, 0, z(0.9) + 0.16), ...[-1, 1].flatMap((k) => face("rmoss", [[-1.07, k * 0.31, z(0.9) + 0.4], [-0.53, k * 0.31, z(0.9) + 0.4], [-0.53, 0, z(0.9) + 0.62], [-1.07, 0, z(0.9) + 0.62]], 0.04))];
    if (at === 1) return [...mosses(), rod([0.82, 0, z(0.82) - 0.05], [0.82, 0, r + 0.2], 0.04, 0.035, "rsteelB", 6), ...dish([0.82, -0.04, r + 0.26], 0.3, -0.5, -1)];
    return [...mosses(), box("rbase", 0.28, 0.3, 0.6, 0.78, 0, z(0.7)), box("rbaseB", 0.34, 0.36, 0.07, 0.78, 0, z(0.7) + 0.6), ...range(3).map((i) => rock(i % 2 ? "steam" : "steamB", 0.78 + i * 0.1, i * 0.04, z(0.7) + 0.8 + i * 0.18, 0.09 + i * 0.03, 0.09 + i * 0.03, 0.07 + i * 0.025, rng, 0.2, 1)), ...beacon(0, 0, r, 0.5)];
  }
  if (st.kind === "wire") {
    const insulators = (x: number): P => [box("rwoodB", 0.08, 0.7, 0.06, x, 0, z(x) + 0.14), ...[-0.26, 0.26].flatMap((y) => [rod([x, y, z(x)], [x, y, z(x) + 0.18], 0.025, 0.025, "rsteelB", 5), cyl("rwhite", 0.05, 0.1, x, y, z(x) + 0.2, 8), dot("rglow", x, y, z(x) + 0.32, 0.035)])];
    if (at === 0) return [...insulators(-0.65), box("rsteelB", 0.38, 0.5, 0.24, 0.62, 0, z(0.75)), ...range(4).map((i) => box("fsoot", 0.4, 0.06, 0.03, 0.62, -0.18 + i * 0.12, z(0.75) + 0.24))];
    if (at === 1) return [...pipe([[-0.78, 0, z(0.78) - 0.05], [-0.78, 0, r + 0.42]], 0.11, "rsteelB"), cyl("fsoot", 0.17, 0.08, -0.78, 0, r + 0.42, 10), ring("rcopper", 0.135, -0.78, 0, r + 0.1, 0.07, 10), ...pipe([[-0.64, 0, z(0.64) + 0.1], [0.35, 0, r + 0.2], [0.9, 0, z(0.9) + 0.05]], 0.04, "rcopper")];
    return [...insulators(0.65), ...drum(-0.8, 0, r - 0.1, 0.17), box("rwoodB", 0.5, 0.4, 0.05, -0.8, 0, r - 0.14), ...[-0.98, -0.63].map((x) => rod([x, 0, z(x) - 0.04], [x, 0, r - 0.12], 0.025, 0.025, "rwoodB", 4))];
  }
  // the glass house: its lantern, the points of the crystals on its ridge
  if (at === 0) return [box("rwoodB", 0.42, 0.6, 0.18, 0, 0, r - 0.06), box("rglow", 0.34, 0.52, 0.12, 0, 0, r + 0.12), ...[-1, 1].flatMap((k) => face("rmossB", [[k * 0.3, -0.36, r + 0.22], [0, -0.36, r + 0.4], [0, 0.36, r + 0.4], [k * 0.3, 0.36, r + 0.22]], 0.04))];
  if (at === 1) return [...[-0.25, 0.02, 0.28].flatMap((y, i) => [cyl("rsteel", 0.09, 0.06, 0, y, r + 0.02, 8), ...crystal(0, y, r + 0.08, i === 1 ? 0.52 : 0.32, 0.065)])];
  return [-0.76, 0.76].flatMap((x) => [...face("rwoodB", [[x - 0.2, -0.27, z(x - 0.2) + 0.05], [x + 0.2, -0.27, z(x + 0.2) + 0.05], [x + 0.2, 0.27, z(x + 0.2) + 0.05], [x - 0.2, 0.27, z(x - 0.2) + 0.05]], 0.04), ...face("rpanel", [[x - 0.14, -0.2, z(x - 0.14) + 0.085], [x + 0.14, -0.2, z(x + 0.14) + 0.085], [x + 0.14, 0.2, z(x + 0.14) + 0.085], [x - 0.14, 0.2, z(x - 0.14) + 0.085]], 0.02)]);
}

/** The looks of the three rows: west, then east. */
const ROWS: Record<Shell["kind"], readonly (readonly [Look, Look])[]> = {
  station: [["win", "plain"], ["door", "win"], ["tech", "win"]],
  wire: [["win", "tech"], ["door", "plain"], ["tech", "win"]],
  gem: [["win", "tech"], ["door", "win"], ["plain", "win"]],
};
const partsOf = (st: Shell): CutParts => ({
  Lone: (rng) => [...body(st, [], (s) => s === N ? "door" : s === W ? "win" : "tech"),
    ...(st.kind === "station" ? [box("rsteelB", 0.34, 0.34, 0.2, 0, 0, st.h + RISE), ...beacon(0, 0, st.h + RISE + 0.2, 0.7), ...dish([0.55, -0.45, st.h + RISE + 0.1], 0.3, -0.4, -1), rod([0.55, -0.45, eaveZ(st, 0.45)], [0.55, -0.45, st.h + RISE + 0.1], 0.035, 0.035, "rsteelB", 6), moss(-0.6, 0.4, eaveZ(st, 0.4), rng), moss(-0.2, -0.7, eaveZ(st, 0.7), rng)]
      : st.kind === "wire" ? [...pipe([[0.5, 0.45, eaveZ(st, 0.45) - 0.05], [0.5, 0.45, st.h + RISE + 0.5]], 0.11, "rsteelB"), cyl("fsoot", 0.17, 0.08, 0.5, 0.45, st.h + RISE + 0.5, 10), ...crates(-0.85, -1.36, "rpanelC", "rsteel", rng, 2)]
      : [cyl("rwoodB", 0.34, 0.16, 0, 0, st.h + RISE - 0.06, 6), ...crystal(0, 0, st.h + RISE + 0.1, 0.62, 0.14), ...crystal(0.18, 0.05, st.h + RISE + 0.08, 0.3, 0.07), ...crystal(-0.17, -0.08, st.h + RISE + 0.08, 0.36, 0.07)])],
  // the gable row: its door to the front
  End: () => [...body(st, [S], (s) => s === N ? "door" : "win"), ...(st.kind === "station" ? [...beacon(0, -H, st.h + RISE, 0.55), ...fir(-1.05, -1.36, 0.42)] : st.kind === "wire" ? [...drum(-0.84, -1.34, 0, 0.14), ...lampAt(0.9, -1.38, 0.5, "rsteelB", "rglow")] : [cyl("rwoodB", 0.09, 0.07, 0, -H, st.h + RISE, 6), ...crystal(0, -H, st.h + RISE + 0.06, 0.34, 0.07), ...crystal(-0.95, -1.38, 0, 0.34, 0.08), ...crystal(-0.82, -1.34, 0, 0.2, 0.06)])],
  Line: (rng, at) => [...body(st, [N, S], (s) => ROWS[st.kind][at][s === W ? 0 : 1]), ...onRow(st, at, rng)],
  // open east and south: the door on the front, windows on the west
  Turn: (rng) => [...body(st, [E, S], (s, t) => t === 0 ? (s === N ? "door" : "win") : "tech"), moss(-0.45, -0.45, eaveZ(st, 0.45), rng, 1.3), dot(st.ridge, 0, 0, st.h + RISE + 0.08, 0.12), ...beacon(0, 0, st.h + RISE + 0.1, 0.4)],
  // open north, east and south
  Fork: () => [...body(st, [N, E, S], (_, t) => t === 0 ? "door" : "win"), box("rsteelB", 0.34, 0.34, 0.16, 0, 0, st.h + RISE - 0.02), cyl("rglow", 0.11, 0.18, 0, 0, st.h + RISE + 0.14, 8), cyl("rpanelB", 0.22, 0.14, 0, 0, st.h + RISE + 0.32, 8, 0.02)],
});

/** A rail round part of a deck. */
const rail = (x0: number, x1: number, y0: number, y1: number, z: number): P => {
  const c: [number, number][] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return c.flatMap(([x, y], i) => {
    const [u, v] = c[(i + 1) % 4], n = Math.max(1, Math.round(Math.hypot(u - x, v - y) / 0.32));
    return [rod([x, y, z + 0.24], [u, v, z + 0.24], 0.018, 0.018, "rwoodC", 4), ...range(n).map((j) => rod([x + (u - x) * j / n, y + (v - y) * j / n, z], [x + (u - x) * j / n, y + (v - y) * j / n, z + 0.25], 0.018, 0.018, "rwoodB", 4))];
  });
};

// ---------- the station: the dynamo vault, the watch tower, the great mast ----------

/** The end of a wing: the vault of the dynamo is its roof, mossy boards on ribs of steel, its round window in the gable. */
function dynamo(rng: Rng): P {
  const z = STATION.h, R = 0.8, y0 = -H - 0.1, y1 = 1.5;
  const roof: Roof = (x) => z + R * Math.sqrt(Math.max(0, 1 - (x / RW) ** 2));
  const out: P = [...body(STATION, [S], (s, t) => s === N ? (t ? "tech" : "door") : t === 0 ? "win" : "plain", roof)];
  const p = (j: number, y: number): Vec3 => { const a = j / 10 * Math.PI; return [-Math.cos(a) * RW, y, z + 0.02 + Math.sin(a) * R]; };
  const ribs = [y0, -0.5, 0.17, 0.84, y1];
  for (let j = 0; j < 10; j++) {
    for (let i = 0; i < 4; i++) out.push(...face((i + j) % 3 === 0 ? "rmoss" : "rmossB", [p(j, ribs[i]), p(j + 1, ribs[i]), p(j + 1, ribs[i + 1]), p(j, ribs[i + 1])], 0.05));
    for (const y of ribs) out.push(rod(p(j, y), p(j + 1, y), 0.04, 0.04, "rsteelB", 5));
    for (const y of [-H, y1 - 0.02]) out.push(...face("rwood", [p(j, y), p(j + 1, y), [0, y, z]], 0.05));
  }
  for (const j of [0, 3, 7, 10]) out.push(rod(p(j, y0), p(j, y1), 0.032, 0.032, j % 10 ? "rsteelB" : "rwoodB", 5));
  const g = -H - 0.04;
  out.push(rod([0, g, z + 0.4], [0, g - 0.06, z + 0.4], 0.33, 0.33, "rsteel", 16), rod([0, g - 0.06, z + 0.4], [0, g - 0.075, z + 0.4], 0.26, 0.26, "rglow", 16), ...range(4).map((k) => { const a = k * Math.PI / 4, c = Math.cos(a) * 0.27, s = Math.sin(a) * 0.27; return rod([-c, g - 0.085, z + 0.4 - s], [c, g - 0.085, z + 0.4 + s], 0.018, 0.018, "rsteelB", 4); }), dot("brass", 0, g - 0.09, z + 0.4, 0.06));
  for (let i = 0; i < 9; i++) { const j = 1 + rng() * 8, y = y0 + 0.2 + rng() * 2.2, a = p(j, y); out.push(moss(a[0], a[1], a[2] + 0.03, rng)); }
  // the vents of the dynamo on the crown, the aerials and the copper main down the flank
  out.push(...[-0.2, 0.85].flatMap((y) => [box("rpanelB", 0.36, 0.34, 0.16, 0, y, z + R - 0.02), box("rsteel", 0.44, 0.42, 0.05, 0, y, z + R + 0.14)]), ...[-1, 1].flatMap((k) => beacon(k * 0.92, 0.9, z + 0.4, 0.95)), ...pipe([[-0.7, -H - 0.14, z + 0.62], [-1.3, -0.9, z + 0.14], [-1.3, -0.9, 0]], 0.06, "rcopper"), ...fir(-1.05, -1.36, 0.42), ...lampAt(0.9, -1.38, 0.5, "rsteelB", "rglow"));
  return out;
}
/** A square roof of mossy boards from half width `a` at z0 to `b` at z1 about (x, y), its hips of timber. */
const hip = (x: number, y: number, a: number, b: number, z0: number, z1: number, roles: [string, string], rib: string): P => {
  const c: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  return c.flatMap(([i, j], k) => { const [m, n] = c[(k + 1) % 4], q: Vec3 = [x + i * b, y + j * b, z1]; return [...face(roles[k % 2], [[x + i * a, y + j * a, z0], [x + m * a, y + n * a, z0], [x + m * b, y + n * b, z1], q], 0.05), rod([x + i * a, y + j * a, z0 + 0.02], q, 0.028, 0.028, rib, 4)]; });
};
/** The bend: the watch tower of timber over the meeting of the roofs, its glazed room under a mossy cap. */
function watch(rng: Rng): P {
  const z = STATION.h, top = 2.75, out: P = [...body(STATION, [E, S], (s, t) => t === 0 ? (s === N ? "door" : "win") : "tech")];
  // the guard room at the foot of the tower, under its own mossy skirt
  out.push(box("rwood", 0.76, 0.76, 0.86, 0, 0, z), ...[1.2, 1.4, 1.6, 1.76].map((v) => box("rwoodB", 0.78, 0.78, 0.02, 0, 0, v)), box("rsteelB", 0.34, 0.04, 0.24, 0, -0.385, z + 0.56), box("rglow", 0.26, 0.02, 0.17, 0, -0.41, z + 0.6), box("rsteelB", 0.04, 0.34, 0.24, -0.385, 0, z + 0.56), box("rglow", 0.02, 0.26, 0.17, -0.41, 0, z + 0.6), ...hip(0, 0, 0.46, 0.3, z + 0.84, z + 1.08, ["rmoss", "rmossB"], "rwoodB"));
  const legs: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) {
    const [a, b] = legs[i], [d, e] = legs[(i + 1) % 4];
    out.push(rod([a * 0.33, b * 0.33, z + 0.9], [a * 0.29, b * 0.29, top], 0.055, 0.048, "rwoodB", 6), rod([a * 0.33, b * 0.33, z + 1.1], [d * 0.29, e * 0.29, top - 0.05], 0.028, 0.028, "rwoodC", 4), rod([d * 0.33, e * 0.33, z + 1.1], [a * 0.29, b * 0.29, top - 0.05], 0.028, 0.028, "rwoodC", 4));
  }
  out.push(box("rwoodB", 0.96, 0.96, 0.09, 0, 0, top), ...rail(-0.46, 0.46, -0.46, 0.46, top + 0.09), box("rpanelB", 0.68, 0.68, 0.14, 0, 0, top + 0.09), box("rglow", 0.62, 0.62, 0.34, 0, 0, top + 0.23), ...legs.map(([a, b]) => box("rsteelB", 0.08, 0.08, 0.38, a * 0.31, b * 0.31, top + 0.23)), box("rsteelB", 0.04, 0.65, 0.34, 0, 0, top + 0.23), box("rsteelB", 0.65, 0.04, 0.34, 0, 0, top + 0.23), box("rwood", 0.78, 0.78, 0.08, 0, 0, top + 0.57));
  const apex: Vec3 = [0, 0, top + 1.18];
  for (let i = 0; i < 4; i++) { const [a, b] = legs[i], [d, e] = legs[(i + 1) % 4]; out.push(...face(i % 2 ? "rmoss" : "rmossB", [[a * 0.46, b * 0.46, top + 0.63], [d * 0.46, e * 0.46, top + 0.63], apex], 0.05), rod([a * 0.46, b * 0.46, top + 0.65], apex, 0.026, 0.026, "rwoodB", 4)); }
  out.push(...beacon(0, 0, top + 1.18, 0.55), ...dish([0.34, -0.18, top + 0.34], 0.15, 0.8, -0.6), moss(-0.18, -0.2, top + 0.84, rng), ...fir(-1.3, -1.3, 0.45));
  return out;
}
/** The T: the great mast on a timber stage over the meeting of the ways, its dishes. */
function mast(rng: Rng): P {
  const z = STATION.h, p = z + RISE + 0.16, out: P = [...body(STATION, [N, E, S], (_, t) => t === 0 ? "door" : "win")];
  for (const [x, y] of [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]]) out.push(rod([x, y, z], [x, y, p], 0.06, 0.06, "rwoodB", 6), rod([x, y, eaveZ(STATION, 0.4)], [x * 0.5, y * 0.5, p], 0.03, 0.03, "rwoodC", 4));
  out.push(box("rwoodB", 0.5, 0.5, p - z, 0, 0, z), box("rwoodB", 0.98, 0.98, 0.08, 0, 0, p), box("rwoodC", 0.9, 0.9, 0.02, 0, 0, p + 0.08), ...rail(-0.47, 0.47, -0.47, 0.47, p + 0.1));
  out.push(...lattice(0, 0, p + 0.1, 4.2, 0.46, 0.08, "rsteel", 8, 0.034), ...[2.7, 3.5].map((v, i) => ring("rsteelB", 0.34 - i * 0.12, 0, 0, v, 0.05, 8)), ...dish([-0.12, -0.18, 2.8], 0.3, -0.6, -1), ...dish([0.22, -0.06, 3.45], 0.23, 1, -0.4), ...beacon(0, 0, 4.2, 0.55),
    rod([-0.34, 0, 4.05], [0.34, 0, 4.05], 0.015, 0.015, "rsteelB", 4), ...[-0.34, 0.34].map((x) => box("rwhite", 0.06, 0.06, 0.24, x, 0, 3.94)), box("rpanel", 0.3, 0.24, 0.32, 0.26, 0.3, p + 0.1), box("rglow", 0.2, 0.02, 0.07, 0.26, 0.17, p + 0.25), moss(-0.32, 0.32, p + 0.13, rng, 1.2),
    ...[[-0.46, -0.46], [0.46, -0.46]].map(([x, y]) => rod([x, y, p + 0.1], [0, 0, 3.1], 0.007, 0.007, "fsoot", 4)));
  return out;
}

// ---------- the wire works: the drum store, the water wheel, the great coil ----------

/** The end of a wing: the drum store under a saw-tooth roof of metal, its lights to the front, the hoist and the drums. */
function drums(rng: Rng): P {
  const z = WIRE.h, lo = z + 0.1, hi = z + 0.8, teeth: [number, number][] = [[-H - 0.1, 0.12], [0.12, 1.5]];
  const roof: Roof = (_, y) => { const [a, b] = teeth[y < 0.12 ? 0 : 1]; return hi + (lo - hi) * Math.max(0, Math.min(1, (y - a) / (b - a))); };
  const out: P = [...body(WIRE, [S], (s, t) => s === N ? (t ? "tech" : "door") : t === 0 ? "win" : "plain", roof)];
  for (const [a, b] of teeth) {
    for (let i = 0; i < 10; i++) { const x = -RW + i * RW / 5; out.push(...face(i % 2 ? "rtin" : "rtinB", [[x, a - 0.08, hi + 0.04], [x + RW / 5, a - 0.08, hi + 0.04], [x + RW / 5, b, lo], [x, b, lo]], 0.045)); }
    // the glazed riser and the two cheeks
    out.push(box("rpanel", 2 * H + 0.16, 0.07, hi - z, 0, a + 0.02, z), ...range(5).flatMap((i) => [box("rsteelB", 0.38, 0.03, 0.4, -0.88 + i * 0.44, a - 0.02, z + 0.22), box("rglow", 0.3, 0.02, 0.3, -0.88 + i * 0.44, a - 0.04, z + 0.27)]), rod([-RW, a - 0.08, hi + 0.06], [RW, a - 0.08, hi + 0.06], 0.045, 0.045, "rcopper", 6), rod([-RW, b, lo], [RW, b, lo], 0.035, 0.035, "rsteelB", 5));
    for (const k of [-1, 1]) out.push(...face("rpanel", [[k * H, a, z], [k * H, b, z], [k * H, b, lo - 0.03], [k * H, a, hi]], 0.06), rod([k * RW, a - 0.08, hi + 0.05], [k * RW, b, lo + 0.01], 0.03, 0.03, "rcopper", 4));
  }
  // the hoist out of the front gable, a drum on its hook
  out.push(box("rsteelB", 0.1, 0.55, 0.1, 0.62, -H - 0.3, hi + 0.06), rod([0.62, -H - 0.1, z + 0.3], [0.62, -H - 0.45, hi + 0.08], 0.03, 0.03, "rsteelB", 5), rod([0.62, -H - 0.52, hi + 0.08], [0.62, -H - 0.52, 0.85], 0.009, 0.009, "fsoot", 4), ...drum(0.62, -H - 0.3, 0.45, 0.2));
  out.push(...drum(-0.86, -1.34, 0, 0.15), ...drum(-1.33, -0.6, 0, 0.17), ...drum(-1.33, -0.15, 0, 0.17), ...drum(-1.33, -0.38, 0.29, 0.15), ...crates(-1.36, 0.4, "rpanelC", "rsteel", rng, 2), ...lampAt(0.92, -1.36, 0.5, "rsteelB", "rglow"));
  return out;
}
/** The bend: the water wheel in its flume against the outer wall, the tank over the roof that feeds it. */
function waterWheel(rng: Rng): P {
  const z = WIRE.h, out: P = [...body(WIRE, [E, S], (s, t) => t === 0 ? (s === N ? "door" : "win") : "tech")];
  // the channel outside the west wall and the wheel in it
  out.push(box("rbase", 0.3, 0.98, 0.12, -1.34, 0, 0), box("rglassB", 0.24, 0.94, 0.02, -1.34, 0, 0.12), ...wheel(-1.34, 0, 0.6, 0.42), box("rsteelB", 0.12, 0.3, 0.3, -1.18, 0, 0.45));
  // the tank on its timber legs over the meeting of the roofs, the chute down to the wheel
  for (const [x, y] of [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]]) out.push(rod([x, y, z], [x, y, z + 1.1], 0.05, 0.05, "rwoodB", 6));
  out.push(cyl("rwoodC", 0.45, 0.72, 0, 0, z + 1.1, 14), ...[1.18, 1.65].map((v) => ring("rsteelB", 0.47, 0, 0, z + v, 0.07, 14)), cyl("rmossB", 0.49, 0.36, 0, 0, z + 1.82, 14, 0.04));
  out.push(...pipe([[-0.4, 0, z + 1.2], [-1.34, -0.2, z + 0.35], [-1.34, -0.2, 1.05]], 0.08, "rsteelB"), ...pipe([[0.3, -0.3, z + 1.15], [0.42, -0.42, z + 0.8], [0.42, -0.42, z + 0.3]], 0.06, "rcopper"));
  // the louvred cupola of the pump room on the front slope
  out.push(box("rpanelB", 0.62, 0.44, 0.62, 0, -0.8, z), ...[0.28, 0.38, 0.48].map((v) => box("fsoot", 0.5, 0.02, 0.05, 0, -1.03, z + v)), ...[0.28, 0.38, 0.48].map((v) => box("fsoot", 0.02, 0.34, 0.05, -0.32, -0.8, z + v)), ...hip(0, -0.8, 0.4, 0.06, z + 0.62, z + 0.98, ["rtin", "rtinB"], "rcopper"), dot("rglow", 0, -0.8, z + 1.02, 0.06), ...range(5).map((i) => moss(-1.34 + (rng() - 0.5) * 0.2, 0.5 + rng() * 0.3, 0.05 + i * 0.01, rng)));
  return out;
}
/** The T: the great coil on its insulators, risen through the roof: the copper turns and the bright ball. */
function coil(): P {
  const z = WIRE.h, d = RISE + 0.1, shell = body(WIRE, [N, E, S], (_, t) => t === 0 ? "door" : "win"), out: P = [cyl("rpanelB", 0.3, 0.38, 0, 0, z + d, 8), cyl("rbase", 0.49, 0.18, 0, 0, z + d, 8), cyl("rpanelB", 0.42, 0.2, 0, 0, z + d + 0.18, 8), cyl("rpanel", 0.47, d, 0, 0, z, 8), cyl("rpanel", 0.3, d, 0, 0, z, 8)];
  out.push(...range(8).map((i) => { const a = (i + 0.5) / 8 * Math.PI * 2; return dot("rglow", Math.cos(a) * 0.42, Math.sin(a) * 0.42, z + 0.29, 0.045); }), cyl("rwhite", 0.24, 1.75, 0, 0, z + 0.38, 12, 0.18), ...range(11).map((i) => ring("rcopper", 0.34 - i * 0.008, 0, 0, z + 0.48 + i * 0.14, 0.075, 14)));
  const top = z + 2.13;
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, b = (i + 1) / 16 * Math.PI * 2; out.push(rod([Math.cos(a) * 0.4, Math.sin(a) * 0.4, top], [Math.cos(b) * 0.4, Math.sin(b) * 0.4, top], 0.085, 0.085, "rsteel", 6)); }
  out.push(rod([-0.4, 0, top], [0.4, 0, top], 0.025, 0.025, "rsteelB", 4), rod([0, -0.4, top], [0, 0.4, top], 0.025, 0.025, "rsteelB", 4), dot("rsteel", 0, 0, top + 0.18, 0.24), dot("rglow", 0, 0, top + 0.52, 0.09), rod([0, 0, top + 0.3], [0, 0, top + 0.46], 0.02, 0.02, "rsteel", 5));
  // four insulator posts and their lines to the ball
  for (const [x, y] of [[-0.31, -0.31], [0.31, -0.31], [0.31, 0.31], [-0.31, 0.31]]) out.push(rod([x, y, z], [x, y, z + 0.9], 0.04, 0.035, "rwoodB", 6), ...[0.6, 0.72, 0.84].map((v) => ring("rwhite", 0.065, x, y, z + v, 0.05, 8)), rod([x, y, z + 0.92], [0, 0, top + 0.18], 0.008, 0.008, "rcopper", 4));
  return [...shell, ...moved(out, 0, 0, d)];
}

// ---------- the crystal house: the growing vault, the great dish, the heart ----------

/** The end of a wing: a mansard of glass, and on its flat the six-sided house where the great crystals grow. */
function prisms(rng: Rng): P {
  const z = GEM.h, up = z + 0.62, f = 0.66, y0 = -RW, y1 = 1.5;
  const roof: Roof = (x, y) => z + (up - z) * Math.max(0, Math.min(1, (RW - Math.abs(x)) / (RW - f), (y - y0) / (RW - f)));
  const out: P = [...body(GEM, [S], (s, t) => s === N ? (t ? "tech" : "door") : t === 0 ? "win" : "plain", roof)];
  for (const k of [-1, 1]) {
    out.push(...face(k < 0 ? "rglass" : "rglassB", [[k * RW, y0, z], [k * f, -f, up], [k * f, y1, up], [k * RW, y1, z]], 0.045), rod([k * RW, y0, z + 0.02], [k * f, -f, up + 0.02], 0.045, 0.045, "rwoodB", 6), rod([k * f, -f, up + 0.02], [k * f, y1, up + 0.02], 0.045, 0.045, "rwoodB", 6), rod([k * RW, y0, z + 0.02], [k * RW, y1, z + 0.02], 0.03, 0.03, "rsteel", 4));
    for (const y of [-0.3, 0.35, 1.0, y1]) out.push(rod([k * RW, y, z + 0.03], [k * f, y, up + 0.03], 0.024, 0.024, "rsteel", 4));
  }
  out.push(...face("rglassB", [[-RW, y0, z], [RW, y0, z], [f, -f, up], [-f, -f, up]], 0.045), rod([-RW, y0, z + 0.02], [RW, y0, z + 0.02], 0.03, 0.03, "rsteel", 4), ...[-0.5, 0, 0.5].map((x) => rod([x * 1.7, y0, z + 0.03], [x, -f, up + 0.03], 0.022, 0.022, "rsteel", 4)), box("rwoodB", 2 * f, f + y1, 0.04, 0, (y1 - f) / 2, up - 0.02),
    ...face("rglass", [[-RW, y1 - 0.02, z], [RW, y1 - 0.02, z], [f, y1 - 0.02, up], [-f, y1 - 0.02, up]], 0.05));
  const c = -0.04;
  out.push(cyl("rbase", 0.49, 0.12, 0, c, up, 6), cyl("rsoil", 0.43, 0.03, 0, c, up + 0.12, 6));
  for (const [x, y, h, r] of [[0, 0, 1.1, 0.17], [-0.21, -0.13, 0.62, 0.11], [0.21, -0.14, 0.75, 0.11], [0.14, 0.2, 0.5, 0.085], [-0.18, 0.19, 0.7, 0.09]]) out.push(...crystal(x, y, up + 0.12, h, r));
  const at = (i: number, r: number, v: number): Vec3 => { const a = i / 6 * Math.PI * 2; return [Math.cos(a) * r, c + Math.sin(a) * r, v]; };
  const eave = up + 0.82, apex: Vec3 = [0, c, up + 1.5];
  for (let i = 0; i < 6; i++) {
    out.push(rod(at(i, 0.46, up + 0.1), at(i, 0.46, eave), 0.045, 0.045, "rwoodB", 6), rod(at(i, 0.46, eave), at(i + 1, 0.46, eave), 0.04, 0.04, "rwoodB", 6), rod(at(i, 0.46, eave), apex, 0.034, 0.034, "rwoodB", 6));
    // the glass stays at the back only
    if (i < 3) out.push(...face(i % 2 ? "rglass" : "rglassB", [at(i, 0.46, eave), at(i + 1, 0.46, eave), apex], 0.012));
  }
  out.push(dot("brass", 0, c, up + 1.52, 0.07), ...crystal(-0.98, -1.38, 0, 0.36, 0.09), ...crystal(-0.84, -1.34, 0, 0.22, 0.06), ...[0.55, 1.1].map((y) => moss(0, y, up + 0.03, rng, 1.3)), ...lampAt(0.92, -1.38, 0.5, "rsteelB", "rglow"));
  return out;
}
/** The bend: the great dish on its pylon, out of a domed turret of glass at the outer corner. */
function greatDish(rng: Rng): P {
  const z = GEM.h, out: P = [...body(GEM, [E, S], (s, t) => t === 0 ? (s === N ? "door" : "win") : "tech")];
  out.push(cyl("rwoodC", 0.46, 0.8, 0, 0, z, 8), ...range(8).map((i) => { const a = (i + 0.5) / 8 * Math.PI * 2; return box("rglow", 0.11, 0.11, 0.26, Math.cos(a) * 0.4, Math.sin(a) * 0.4, z + 0.45); }), ring("rwoodB", 0.49, 0, 0, z + 0.78, 0.08, 8), cyl("rglassB", 0.49, 0.34, 0, 0, z + 0.86, 8, 0.28), ...lattice(0, 0, z + 1.1, z + 1.75, 0.27, 0.18, "rsteel", 2, 0.045), box("rpanelB", 0.56, 0.56, 0.18, 0, 0, z + 1.75), cyl("rsteelB", 0.13, 0.34, 0, 0, z + 1.93, 10));
  out.push(...[-1, 1].map((k) => box("rsteelB", 0.11, 0.2, 0.46, k * 0.22, 0, z + 2.22)), rod([-0.3, 0, z + 2.57], [0.3, 0, z + 2.57], 0.055, 0.055, "rsteel", 8), ...dish([0, -0.02, z + 2.72], 0.5, -0.45, -1), ring("rglow", 0.2, 0, 0, z + 1.82, 0.05, 12));
  // the dormer of the receivers on the front slope, crystals by the door
  out.push(box("rwoodC", 0.5, 0.42, 0.62, 0, -0.8, z), box("rglow", 0.24, 0.02, 0.18, 0, -1.02, z + 0.3), ...hip(0, -0.8, 0.3, 0.05, z + 0.62, z + 0.92, ["rglass", "rglassB"], "rwoodB"), ...crystal(-1.36, 0.1, 0, 0.5, 0.1), ...crystal(-1.34, 0.34, 0, 0.3, 0.07), moss(0.2, 0.3, eaveZ(GEM, 0.3), rng, 1.2));
  return out;
}
/** The T: the heart, a great crystal risen through the roof in two rings of brass under its dome of stone. */
function heart(): P {
  const z = GEM.h, d = RISE + 0.05, shell = body(GEM, [N, E, S], (_, t) => t === 0 ? "door" : "win"), out: P = [cyl("rwoodC", 0.3, d + 0.56, 0, 0, z - d, 8), cyl("rwoodC", 0.47, d, 0, 0, z - d, 8), cyl("rbase", 0.49, 0.2, 0, 0, z, 8), cyl("rbaseB", 0.43, 0.18, 0, 0, z + 0.2, 8), cyl("rpanel", 0.36, 0.18, 0, 0, z + 0.38, 8)];
  out.push(cyl("rglow", 0.01, 0.45, 0, 0, z + 0.68, 6, 0.3), cyl("rglow", 0.3, 0.75, 0, 0, z + 1.13, 6), cyl("rglass", 0.3, 0.45, 0, 0, z + 1.88, 6, 0.01));
  for (const v of [z + 1.25, z + 1.75]) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, b = (i + 1) / 16 * Math.PI * 2; out.push(rod([Math.cos(a) * 0.45, Math.sin(a) * 0.45, v], [Math.cos(b) * 0.45, Math.sin(b) * 0.45, v], 0.032, 0.032, "brass", 5)); }
  for (const [x, y] of [[-0.34, -0.34], [0.34, -0.34], [0.34, 0.34], [-0.34, 0.34]]) out.push(rod([x, y, z + 0.1], [x * 0.95, y * 0.95, z + 1.2], 0.07, 0.055, "rwoodB", 6), rod([x * 0.95, y * 0.95, z + 1.2], [x * 0.5, y * 0.5, z + 1.75], 0.055, 0.035, "rwoodB", 6), ...crystal(x * 0.95, y * 0.95, z + 1.25, 0.34, 0.06));
  out.push(...domeOf(0, 0, z + 0.56, 0.3));
  return [...shell, ...moved(out, 0, 0, d)];
}

export const RELAY_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    rlystation: { kind: "rhall", head: "rdynamo", bend: "rwatch", fork: "rmast", name: "La station relais", looks: ["à la lucarne", "à la parabole", "à la cheminée"] },
    rlywire: { kind: "rwire", head: "rdrums", bend: "rwheel", fork: "rcoil", name: "La tréfilerie", looks: ["aux isolateurs", "à la cheminée", "à la bobine"] },
    rlycrystal: { kind: "rgem", head: "rprism", bend: "rdisc", fork: "rheart", name: "La maison des cristaux", looks: ["au lanterneau", "aux pointes", "aux trappes"] },
  },
  names: {
    rhall: "Station relais", rdynamo: "Voûte de la dynamo", rwatch: "Tour de guet", rmast: "Grand mât radio",
    rwire: "Tréfilerie", rdrums: "Parc à tourets", rwheel: "Roue à eau", rcoil: "Grande bobine",
    rgem: "Maison des cristaux", rprism: "Serre aux grands cristaux", rdisc: "Grande parabole", rheart: "Cœur de cristal",
  },
  own: { rhall: partsOf(STATION), rwire: partsOf(WIRE), rgem: partsOf(GEM) },
  joined: {
    rdynamo: { Head: dynamo }, rwatch: { Turn: watch }, rmast: { Fork: mast },
    rdrums: { Head: drums }, rwheel: { Turn: waterWheel }, rcoil: { Fork: coil },
    rprism: { Head: prisms }, rdisc: { Turn: greatDish }, rheart: { Fork: heart },
  },
};
