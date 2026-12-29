/**
 * The hidden lab of the desert (age 7) as cut shapes: three buildings of white panels, ribbon glazing and orange bands.
 * The laboratory, the alloy works and the chip house. Each stands on its cells tile by tile (cutKit.ts): a house alone,
 * the ends, rows, bends and Ts of its body, a wing end and two different annexes. Every body is one footprint (the
 * middle square and an arm to each open side), its walls at x or y = ±H, its roof and its ridge the same height at every
 * edge of a tile. Fronts to -y. Pure.
 */
import { box, cyl, type Primitive, Q, type Rng, rock, rod, sheet, turned, type Vec3 } from "./homesTools.ts";
import { crates, dish, domeOf, lampAt, lattice, pipe, silo, vent } from "./outpostsLate.ts";
import type { CutBuilding, CutJoined, CutParts } from "./cutKit.ts";

type P = Primitive[];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const face = (role: string, pts: Vec3[], thick = 0.035): P => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const ring = (role: string, r: number, x: number, y: number, z: number, h = 0.05, sides = 16): Primitive => cyl(role, r, h, x, y, z, sides);
const beacon = (x: number, y: number, z: number, h: number): P => [rod([x, y, z], [x, y, z + h], 0.025, 0.01, "lmetalB", 5), rock("lorange", x, y, z + h + 0.02, 0.055, 0.055, 0.055, () => 0.5, 0, 1)];
/** A panel of cells tipped to the front. */
const panel = (x: number, y: number, z: number, w: number, d: number): P => {
  const p = (u: number, v: number): Vec3 => [x + u * w / 2, y - d / 2 + v * d, z + 0.08 + v * 0.22];
  return [...face("lsolar", [p(-1, 0), p(1, 0), p(1, 1), p(-1, 1)]), ...[-0.33, 0.33].map((u) => rod(p(u, 0), p(u, 1), 0.012, 0.012, "lsolarB", 4)), rod(p(-1, 0.5), p(1, 0.5), 0.012, 0.012, "lsolarB", 4), rod([x, y + d / 4, z], [x, y + d / 4, z + 0.22], 0.03, 0.03, "lmetalB", 5)];
};
/** A round fan in its square housing. */
const fan = (x: number, y: number, z: number, r = 0.17): P => [box("lmetal", r * 2.3, r * 2.3, 0.1, x, y, z), cyl("ldark", r, 0.02, x, y, z + 0.1, 12), box("lmetalB", r * 1.9, 0.035, 0.015, x, y, z + 0.12, 0.5), box("lmetalB", r * 1.9, 0.035, 0.015, x, y, z + 0.12, 2.07), cyl("lwallC", r * 0.25, 0.03, x, y, z + 0.12, 8)];

// ---------- the three shells ----------

/** Sides as quarter turns from the wall seen along -y (the front). */
const N = 0, E = 1, S = 2, W = 3;
const H = 1.13, T = 0.16, F = -H - T / 2;

interface Shell {
  kind: "hall" | "works" | "chip";
  h: number;
  wall: string;
  base: string;
  band: string;
  roof: string;
  coping: string;
  post: string;
}
const HALL: Shell = { kind: "hall", h: 1.05, wall: "lwall", base: "lmetalB", band: "lorange", roof: "lwallB", coping: "lwallC", post: "lwallC" };
const WORKS: Shell = { kind: "works", h: 1.15, wall: "lmetal", base: "ldark", band: "lorange", roof: "lmetalB", coping: "lwallB", post: "lmetalB" };
const CHIP: Shell = { kind: "chip", h: 0.95, wall: "lwallC", base: "lmetalB", band: "lglassB", roof: "lwall", coping: "lwallB", post: "lwall" };

/** `glass`: the ribbon or the slots; `door`; `tech`: what each building hangs on its walls; `plain`; `stub`. */
type Look = "glass" | "door" | "tech" | "plain" | "stub";

/** A length of wall on side `s`, from `u0` to `u1` in world terms (x on the north and south, y on the east and west). */
function wall(st: Shell, s: number, u0: number, u1: number, look: Look): P {
  const [a, b] = s === S || s === W ? [-u1, -u0] : [u0, u1], mid = (a + b) / 2, len = b - a, h = st.h;
  const out: P = [box(st.wall, len, T, h, mid, -H, 0), box(st.coping, len, T + 0.08, 0.1, mid, -H, h - 0.02)];
  if (look !== "door") out.push(box(st.base, len, T + 0.05, 0.14, mid, -H, 0));
  // the panel joints
  const joints = Math.max(1, Math.round(len / 0.34));
  for (let i = 1; i < joints; i++) out.push(box(st.kind === "works" ? "lmetalB" : "lwallB", 0.022, 0.012, h - 0.16, a + i * len / joints, F - 0.004, 0.14));
  if (st.kind === "hall") {
    if (look !== "door") out.push(box(st.band, len, 0.02, 0.055, mid, F - 0.008, 0.27));
    if (look === "glass") {
      out.push(box("ldark", len - 0.1, 0.035, 0.32, mid, F, 0.5), box("lglass", len - 0.17, 0.03, 0.23, mid, F - 0.012, 0.545), ...[-0.2, 0.2].map((t) => box("ldark", 0.035, 0.03, 0.27, mid + t * len, F - 0.022, 0.52)), box("lwallC", len - 0.06, 0.09, 0.035, mid, F - 0.02, 0.83));
    } else if (look === "tech") {
      out.push(box("lmetalB", 0.5, 0.06, 0.36, mid, F, 0.44), ...[0.5, 0.59, 0.68].map((z) => box("ldark", 0.42, 0.02, 0.035, mid, F - 0.035, z)), box("lgreen", 0.07, 0.02, 0.05, mid + 0.17, F - 0.035, 0.74));
    } else if (look === "plain") {
      for (const x of [-0.22, 0.22]) out.push(rod([mid + x, F + 0.02, 0.66], [mid + x, F - 0.015, 0.66], 0.13, 0.13, "ldark", 12), rod([mid + x, F - 0.015, 0.66], [mid + x, F - 0.025, 0.66], 0.095, 0.095, "lglass", 12));
    }
  } else if (st.kind === "works") {
    if (look !== "door") out.push(box(st.band, len, 0.02, 0.07, mid, F - 0.008, h - 0.2));
    if (look === "glass") {
      // tall slots, the heat behind them
      for (const x of [-0.26, 0, 0.26]) out.push(box("ldark", 0.17, 0.035, 0.56, mid + x * Math.min(1, len), F, 0.27), box(x ? "moltenB" : "molten", 0.085, 0.03, 0.46, mid + x * Math.min(1, len), F - 0.012, 0.32), box("ldark", 0.11, 0.03, 0.025, mid + x * Math.min(1, len), F - 0.022, 0.54));
    } else if (look === "tech") {
      out.push(...pipe([[mid - 0.28, F - 0.08, 0.14], [mid - 0.28, F - 0.08, 0.72], [mid + 0.28, F - 0.08, 0.72], [mid + 0.28, F - 0.08, h + 0.02]], 0.06, "lwallB"), ...[-0.28, 0.28].map((x) => ring("lorange", 0.078, mid + x, F - 0.08, 0.36, 0.08, 10)), rod([mid, F - 0.02, 0.4], [mid, F - 0.08, 0.4], 0.09, 0.09, "lwallC", 10), box("ldark", 0.02, 0.02, 0.09, mid + 0.02, F - 0.09, 0.39));
    } else if (look === "plain") {
      out.push(...[-0.24, 0.24].map((x) => box("lmetalB", 0.13, 0.11, h - 0.02, mid + x, F - 0.02, 0)), box("lwallB", 0.26, 0.03, 0.24, mid, F - 0.01, 0.46), ...[0.51, 0.58, 0.65].map((z) => box("ldark", 0.2, 0.02, 0.025, mid, F - 0.03, z)));
    }
  } else {
    if (look !== "door") out.push(box(st.band, len, 0.02, 0.05, mid, F - 0.008, 0.17), box(st.band, len, 0.02, 0.03, mid, F - 0.008, h - 0.14));
    if (look === "glass") {
      // a broad pane onto the racks
      out.push(box("lmetalB", len - 0.12, 0.035, 0.5, mid, F, 0.27), box("ldark", len - 0.2, 0.03, 0.42, mid, F - 0.012, 0.31));
      for (const x of [-0.25, 0, 0.25]) out.push(box("lmetal", 0.16, 0.02, 0.34, mid + x * Math.min(1, len), F - 0.022, 0.32), ...[0.38, 0.47, 0.56].map((z, i) => box((i + (x > 0 ? 1 : 0)) % 2 ? "lgreen" : "lglass", 0.11, 0.015, 0.028, mid + x * Math.min(1, len), F - 0.034, z)));
    } else if (look === "tech") {
      for (const x of [-0.19, 0.19]) out.push(box("lmetalB", 0.3, 0.09, 0.3, mid + x, F - 0.02, 0.34), rod([mid + x, F - 0.05, 0.49], [mid + x, F - 0.075, 0.49], 0.11, 0.11, "ldark", 12), box("lmetal", 0.19, 0.012, 0.025, mid + x, F - 0.082, 0.478));
      out.push(...pipe([[mid - 0.19, F - 0.06, 0.34], [mid - 0.19, F - 0.06, 0.1], [mid + 0.19, F - 0.06, 0.1], [mid + 0.19, F - 0.06, 0.34]], 0.028, "lglassB"));
    } else if (look === "plain") {
      out.push(box("ldark", 0.44, 0.03, 0.14, mid, F, 0.52), box("lglass", 0.38, 0.025, 0.08, mid, F - 0.012, 0.55));
    }
  }
  if (look === "door") {
    const wide = st.kind === "works" ? 0.7 : 0.46, tall = st.kind === "works" ? 0.72 : 0.64;
    out.push(box(st.kind === "chip" ? "lmetalB" : "ldark", wide + 0.14, 0.07, tall + 0.08, mid, F, 0), box("lmetal", wide, 0.05, tall, mid, F - 0.025, 0), box("lslab", wide + 0.24, 0.24, 0.035, mid, F - 0.11, 0));
    if (st.kind === "works") {
      // a roller door between two striped jambs
      out.push(...range(7).map((i) => box("lmetalB", wide, 0.012, 0.022, mid, F - 0.055, 0.08 + i * 0.09)), ...[-1, 1].flatMap((k) => range(5).map((i) => box(i % 2 ? "lorange" : "ldark", 0.08, 0.1, 0.15, mid + k * (wide / 2 + 0.07), F - 0.02, i * 0.15))), box("moltenB", 0.12, 0.04, 0.06, mid, F - 0.05, tall + 0.12));
    } else {
      // two leaves of glass under a canopy
      out.push(box("lglassB", wide - 0.1, 0.02, tall - 0.12, mid, F - 0.055, 0.05), box("ldark", 0.022, 0.025, tall, mid, F - 0.062, 0), box("lgreen", 0.2, 0.03, 0.045, mid, F - 0.06, tall + 0.03));
      out.push(box(st.kind === "hall" ? "lorange" : "lglass", wide + 0.26, 0.26, 0.05, mid, F - 0.11, tall + 0.11), ...[-1, 1].map((k) => box("lwallC", 0.07, 0.07, 0.2, mid + k * (wide / 2 + 0.09), F - 0.04, 0.34)));
    }
  }
  return turned(out, s * Q);
}

/** Where the walls turn. */
const post = (st: Shell, x: number, y: number): P => st.kind === "works"
  ? [box(st.base, 0.32, 0.32, 0.16, x, y, 0), box(st.post, 0.26, 0.26, st.h + 0.14, x, y, 0), box("lorange", 0.3, 0.3, 0.08, x, y, st.h + 0.14)]
  : [cyl(st.base, 0.17, 0.14, x, y, 0, 10), cyl(st.post, 0.14, st.h + 0.14, x, y, 0, 10), cyl(st.kind === "hall" ? "lorange" : "lglassB", 0.148, 0.06, x, y, st.h - 0.16, 10), cyl("lmetalB", 0.16, 0.05, x, y, st.h + 0.14, 10)];

/** The ridge along -y from y = `from` to `to` (turned to each open side): a skylight, a glowing monitor, a duct. */
function ridge(st: Shell, from: number, to: number): P {
  const len = to - from, y = (from + to) / 2, z = st.h;
  const ribs = range(Math.max(1, Math.round(len / 0.34))).map((i, _, all) => from + (i + 0.5) * len / all.length);
  if (st.kind === "hall") {
    return [box("lwallC", 0.56, len, 0.09, 0, y, z), ...[-1, 1].flatMap((k) => face(k < 0 ? "lglass" : "lglassB", [[k * 0.23, from, z + 0.09], [0, from, z + 0.27], [0, to, z + 0.27], [k * 0.23, to, z + 0.09]])), rod([0, from, z + 0.28], [0, to, z + 0.28], 0.025, 0.025, "lwallC", 4),
      ...ribs.flatMap((v) => [-1, 1].map((k) => rod([k * 0.25, v, z + 0.1], [0, v, z + 0.29], 0.018, 0.018, "lwallC", 4)))];
  }
  if (st.kind === "works") {
    return [box("lmetal", 0.52, len, 0.24, 0, y, z), box("ldark", 0.66, len, 0.05, 0, y, z + 0.24), box("lwallB", 0.3, len, 0.05, 0, y, z + 0.29),
      ...ribs.flatMap((v) => [-1, 1].map((k) => box("moltenB", 0.02, 0.2, 0.09, k * 0.265, v, z + 0.09)))];
  }
  return [box("lsolar", 0.4, len, 0.1, 0, y, z), box("lglass", 0.07, len, 0.025, 0, y, z + 0.1), ...[-0.28, 0.28].map((x) => rod([x, from, z + 0.09], [x, to, z + 0.09], 0.035, 0.035, "lmetal", 6)), ...ribs.map((v) => box("lwallC", 0.66, 0.06, 0.14, 0, v, z))];
}
/** The knot where the ridges of a bend, of a T or of a house alone meet. */
const hub = (st: Shell): P => st.kind === "hall"
  ? [box("lwallC", 0.68, 0.68, 0.12, 0, 0, st.h), cyl("lglassB", 0.28, 0.14, 0, 0, st.h + 0.12, 12), ...domeOf(0, 0, st.h + 0.26, 0.29), ...beacon(0, 0, st.h + 0.54, 0.3)]
  : st.kind === "works"
  ? [box("lmetal", 0.74, 0.74, 0.34, 0, 0, st.h), box("ldark", 0.84, 0.84, 0.06, 0, 0, st.h + 0.34), cyl("lmetalB", 0.2, 0.4, 0, 0, st.h + 0.4, 10), ring("lorange", 0.215, 0, 0, st.h + 0.64, 0.07, 10), cyl("ldark", 0.15, 0.04, 0, 0, st.h + 0.8, 10)]
  : [box("lwallC", 0.72, 0.72, 0.16, 0, 0, st.h), ...fan(0, 0, st.h + 0.16, 0.26)];

/**
 * A wall on a cut side, at x or y = c, from a to b, its face turned to `dir`: the white panels, the footing, the band,
 * the coping and a lit window to each tile. Hidden once the tiles stand together.
 */
function inner(st: Shell, axis: "x" | "y", c: number, a: number, b: number, dir: number): P {
  const at = (u: number, z: number, d = 0): Vec3 => axis === "x" ? [c + d * dir, u, z] : [u, c + d * dir, z];
  const marks = [a, -0.55, -0.45, 0, 0.45, 0.55, b].filter((u) => u >= a && u <= b).sort((p, q) => p - q);
  const us = marks.slice(1).flatMap((q, i) => { const p = marks[i], n = Math.ceil((q - p) / 0.25 - 1e-6); return range(n).map((j) => p + (q - p) * j / n); }).concat(b);
  const out: P = [], h = st.h, bar = (u: number, v: number, z0: number, z1: number, d: number, role: string) => out.push(...face(role, [at(u, z0, d), at(v, z0, d), at(v, z1, d), at(u, z1, d)], 0.012));
  const band = st.kind === "hall" ? 0.27 : st.kind === "works" ? h - 0.2 : 0.17;
  for (let i = 0; i + 1 < us.length; i++) {
    const u = us[i], v = us[i + 1];
    out.push(...face(st.wall, [at(u, 0), at(v, 0), at(v, h - 0.02), at(u, h - 0.02)], 0.035));
    bar(u, v, 0, 0.14, 0.03, st.base);
    bar(u, v, band, band + 0.055, 0.028, st.band);
    bar(u, v, h - 0.04, h + 0.08, 0.032, st.coping);
  }
  for (let u = a + 0.17; u < b - 0.05; u += 0.34) bar(u - 0.011, u + 0.011, 0.14, h - 0.04, 0.022, st.kind === "works" ? "lmetalB" : "lwallB");
  // a lit window in the middle of each tile it spans
  for (const u of [-0.8, 0, 0.8].filter((u) => u - 0.2 > a && u + 0.2 < b)) {
    bar(u - 0.2, u + 0.2, 0.42, 0.78, 0.034, "ldark");
    bar(u - 0.15, u + 0.15, 0.47, 0.73, 0.042, st.kind === "works" ? "moltenB" : "lglass");
    bar(u - 0.013, u + 0.013, 0.47, 0.73, 0.05, "ldark");
  }
  for (const u of [a, -0.55, -0.45, 0.45, 0.55, b].filter((u) => u >= a && u <= b)) { const p = at(u, 0); out.push(box(st.post, 0.09, 0.09, h, p[0], p[1], 0)); }
  return out;
}

/** The walls that close each tile of a body on its cut sides, inside its footprint. */
function cuts(st: Shell, open: readonly number[]): P {
  const has = (s: number) => open.includes(s), I = H - T / 2 - 0.02;
  return (["x", "y"] as const).flatMap((axis) => {
    const [lo, hi] = axis === "x" ? [N, S] : [W, E], [near, far] = axis === "x" ? [W, E] : [N, S];
    const a = has(lo) ? -1.49 : -I, b = has(hi) ? 1.49 : I;
    return [[-0.55, 1], [-0.45, -1], [0.45, 1], [0.55, -1], ...has(near) ? [[-1.45, -1]] : [], ...has(far) ? [[1.45, 1]] : []].flatMap(([c, dir]) => inner(st, axis, c, a, b, dir));
  });
}

/**
 * The body of a building on the sides `open` (NESW at turn 0; north is the front, -y): walls all round its footprint, one
 * length per tile with the look `looks` gives it, the posts where they turn, the roof. `ridged`: its ridge too.
 */
function body(st: Shell, open: readonly number[], looks: (side: number, tile: -1 | 0 | 1) => Look, ridged = true): P {
  const has = (s: number) => open.includes(s), out: P = [];
  const slab = (x0: number, x1: number, y0: number, y1: number): P => [box(st.roof, x1 - x0, y1 - y0, 0.04, (x0 + x1) / 2, (y0 + y1) / 2, st.h - 0.02), box("ldark", x1 - x0, y1 - y0, 0.01, (x0 + x1) / 2, (y0 + y1) / 2, 0)];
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
  out.push(...cuts(st, open));
  if (ridged) {
    const through = open.length === 2 && (open[0] + 2) % 4 === open[1];
    for (const s of open) out.push(...turned(ridge(st, -1.5, through ? 0 : -0.34), s * Q));
  }
  return out;
}

// ---------- the body: a house alone, its ends, rows, bends and Ts ----------

/** What the roof of a row bears on its two flanks, one tile long about y = 0. */
function onRow(st: Shell, at: number, rng: Rng): P {
  const z = st.h + 0.02;
  if (st.kind === "hall") {
    if (at === 0) return [...panel(-0.72, 0, z, 0.66, 0.62), ...panel(0.72, 0, z, 0.66, 0.62)];
    if (at === 1) return [...vent(-0.72, 0, z), ...pipe([[-0.72, 0.16, z + 0.09], [-0.3, 0.16, z + 0.09]], 0.05, "lmetal"), ...domeOf(0.74, 0, z, 0.26), ring("lmetalB", 0.3, 0.74, 0, z, 0.06)];
    return [...silo(-0.72, 0, z, 0.36, 0.22), box("lmetalB", 0.56, 0.74, 0.05, 0.74, 0, z), ...crates(0.6, -0.14, "lwall", "lorange", rng, 2), ...beacon(0.86, 0.24, z, 0.5)];
  }
  if (st.kind === "works") {
    const stack = (x: number, y: number, h: number): P => [box("ldark", 0.34, 0.34, 0.08, x, y, z), cyl("lwallB", 0.13, h, x, y, z, 10, 0.1), ring("lorange", 0.125, x, y, z + h * 0.66, 0.08, 10), cyl("ldark", 0.08, 0.02, x, y, z + h, 10)];
    if (at === 0) return [...stack(-0.72, 0, 0.7), ...vent(0.72, 0, z)];
    if (at === 1) return [...pipe([[-0.82, -0.36, z + 0.1], [-0.82, 0.36, z + 0.1]], 0.085, "lwallC"), ...pipe([[-0.56, -0.36, z + 0.08], [-0.56, 0.36, z + 0.08]], 0.05, "lorange"), ...[0.5, 0.82].flatMap((x) => fan(x, 0, z, 0.13))];
    return [box("ldark", 0.66, 0.72, 0.08, -0.72, 0, z), ...range(9).map((i) => box(i % 3 ? "lmetal" : "lwallB", 0.16, 0.2, 0.09, -0.9 + (i % 3) * 0.18, -0.22 + Math.floor(i / 3) * 0.22, z + 0.08, rng() * 0.2)), ...stack(0.72, 0.15, 0.5), ...stack(0.72, -0.24, 0.34)];
  }
  if (at === 0) return [...fan(-0.82, -0.2, z), ...fan(-0.82, 0.22, z), ...fan(0.82, -0.2, z), ...fan(0.82, 0.22, z)];
  if (at === 1) return [-0.74, 0.74].flatMap((x) => [box("lmetalB", 0.6, 0.72, 0.06, x, 0, z), box("lglass", 0.48, 0.6, 0.05, x, 0, z + 0.04), box("lwallC", 0.035, 0.66, 0.03, x, 0, z + 0.09), box("lwallC", 0.54, 0.035, 0.03, x, 0, z + 0.09)]);
  return [box("lmetalB", 0.56, 0.62, 0.22, -0.74, 0, z), ...[-0.2, 0, 0.2].map((y) => box("lgreen", 0.58, 0.05, 0.04, -0.74, y, z + 0.1)), ...dish([0.74, 0, z + 0.4], 0.24, -0.3, -1, "lwallC", "lmetalB"), rod([0.74, 0, z], [0.74, 0, z + 0.4], 0.035, 0.03, "lmetalB", 6)];
}

/** The looks of the three rows: west, then east. */
const ROWS: Record<Shell["kind"], readonly (readonly [Look, Look])[]> = {
  hall: [["glass", "glass"], ["door", "plain"], ["tech", "glass"]],
  works: [["glass", "plain"], ["door", "tech"], ["plain", "glass"]],
  chip: [["glass", "tech"], ["door", "glass"], ["plain", "glass"]],
};
const partsOf = (st: Shell): CutParts => ({
  Lone: (rng) => [...body(st, [], (s) => s === N ? "door" : s === W ? "glass" : "tech", false), ...hub(st), ...(st.kind === "hall" ? [...vent(-0.6, 0.55, st.h + 0.02), ...panel(0.66, 0.6, st.h + 0.02, 0.6, 0.5)] : st.kind === "works" ? [...silo(0.62, 0.6, st.h, 0.4, 0.22), ...crates(-0.75, 0.6, "lwallB", "lorange", rng)] : [...fan(-0.68, 0.66, st.h + 0.02), ...fan(0.68, 0.66, st.h + 0.02), ...beacon(-0.75, -0.7, st.h, 0.6)])],
  // the gable row: its door to the front, a raised head over it, the ridge stopping behind
  End: () => [...body(st, [S], (s) => s === N ? "door" : "glass", false), ...ridge(st, -0.76, 0.5 + 0.05),
    ...(st.kind === "hall"
      ? [box("lwall", 0.82, 0.3, 0.3, 0, -H + 0.08, st.h), box("lorange", 0.86, 0.34, 0.06, 0, -H + 0.08, st.h + 0.3), rod([0, F - 0.02, st.h + 0.16], [0, F + 0.04, st.h + 0.16], 0.13, 0.13, "lglass", 14), ...beacon(0, -H + 0.08, st.h + 0.36, 0.42), ...lampAt(-0.9, -1.38, 0.5, "lmetalB", "lglass")]
      : st.kind === "works"
      ? [box("lmetalB", 1.1, 0.34, 0.26, 0, -H + 0.1, st.h), ...range(6).map((i) => box(i % 2 ? "lorange" : "ldark", 0.15, 0.02, 0.14, -0.4 + i * 0.16, F - 0.015, st.h + 0.06)), ...fan(0, -H + 0.1, st.h + 0.26, 0.13)]
      : [box("lwall", 0.9, 0.3, 0.2, 0, -H + 0.08, st.h), box("ldark", 0.7, 0.02, 0.1, 0, F - 0.005, st.h + 0.05), ...[-0.22, 0, 0.22].map((x, i) => box(i === 1 ? "lgreen" : "lglass", 0.14, 0.02, 0.05, x, F - 0.018, st.h + 0.075)), ...beacon(0.34, -H + 0.08, st.h + 0.2, 0.45)])],
  Line: (rng, at) => [...body(st, [N, S], (s) => ROWS[st.kind][at][s === W ? 0 : 1]), ...onRow(st, at, rng)],
  // open east and south: the door on the front, glass on the west
  Turn: () => [...body(st, [E, S], (s, t) => t === 0 ? (s === N ? "door" : "glass") : "tech"), ...hub(st)],
  // open north, east and south
  Fork: () => [...body(st, [N, E, S], (_, t) => t === 0 ? "door" : "glass"), ...hub(st)],
});

/** The back and the sides of the end of a wing, what stands on it left to each. */
const wing = (st: Shell, front: Look = "door"): P => body(st, [S], (s, t) => s === N ? (t ? "tech" : front) : t === 0 ? "glass" : "plain", false);

// ---------- the laboratory: the rotunda under its dome, the control tower, the great mast ----------

/** The end of a wing: a drum banded with glass and the white dome with its slit. */
function rotunda(): P {
  const z = HALL.h, out: P = [...wing(HALL), ...ridge(HALL, 0.6, 1.5 + 0.05), cyl("lwall", 1.06, 0.46, 0, -0.04, z, 24), ring("lmetalB", 1.09, 0, -0.04, z, 0.08, 24), ring("lglass", 1.075, 0, -0.04, z + 0.14, 0.2, 24), ring("lorange", 1.08, 0, -0.04, z + 0.38, 0.05, 24), ring("lwallC", 1.14, 0, -0.04, z + 0.46, 0.08, 24), ...domeOf(0, -0.04, z + 0.54, 1.02)];
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + 0.3; out.push(box("lwallB", 0.08, 0.08, 0.46, Math.cos(a) * 1.07, -0.04 + Math.sin(a) * 1.07, z, a)); }
  out.push(...beacon(0, -0.04, z + 1.52, 0.55), ...lampAt(-0.9, -1.38, 0.5, "lmetalB", "lglass"), ...lampAt(0.9, -1.38, 0.5, "lmetalB", "lglass"));
  return out;
}
/** The bend: the control tower at the outer corner, its glazed head over all. */
function control(): P {
  const c = -0.55, z = HALL.h, top = 2.35, out: P = [...body(HALL, [E, S], (s, t) => t === 0 ? (s === N ? "door" : "glass") : "tech"), ...hub(HALL)];
  out.push(cyl("lmetalB", 0.62, 0.16, c, c, z, 16), cyl("lwall", 0.46, top - z, c, c, z, 16), ...[1.5, 1.95].map((v) => ring("lmetalB", 0.475, c, c, v, 0.04)), ...[1.22, 1.66, 2.1].map((v) => box("lglass", 0.09, 0.03, 0.18, c, c - 0.455, v)),
    ring("lorange", 0.48, c, c, top - 0.08, 0.08), cyl("lwallC", 0.48, 0.14, c, c, top, 16, 0.72), cyl("lglass", 0.72, 0.38, c, c, top + 0.14, 16, 0.82), cyl("lwallC", 0.92, 0.11, c, c, top + 0.52, 16), cyl("lwallB", 0.6, 0.18, c, c, top + 0.63, 16, 0.3));
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; out.push(rod([c + Math.cos(a) * 0.73, c + Math.sin(a) * 0.73, top + 0.14], [c + Math.cos(a) * 0.83, c + Math.sin(a) * 0.83, top + 0.52], 0.022, 0.022, "ldark", 4)); }
  out.push(...beacon(c, c, top + 0.81, 0.9), ...dish([c + 0.4, c + 0.3, top + 0.92], 0.2, 0.5, -1, "lwallC", "lmetalB"), rod([c + 0.3, c + 0.2, top + 0.63], [c + 0.4, c + 0.3, top + 0.92], 0.025, 0.025, "lmetalB", 5));
  return out;
}
/** The T: the mast over the meeting of the ways, its two dishes, on a deck of its own. */
function mast(): P {
  const z = HALL.h, out: P = [...body(HALL, [N, E, S], (_, t) => t === 0 ? "door" : "glass"), cyl("lwallC", 1.0, 0.16, 0, 0, z, 8), ring("lorange", 0.86, 0, 0, z + 0.16, 0.03, 8), cyl("lslab", 0.74, 0.02, 0, 0, z + 0.19, 8)];
  out.push(...lattice(0, 0, z + 0.2, 3.5, 0.42, 0.09, "lwallC", 7, 0.032), cyl("lmetalB", 0.3, 0.07, 0, 0, 2.62, 12), ring("lglass", 0.31, 0, 0, 2.67, 0.05, 12), ...dish([-0.3, -0.28, 2.0], 0.5, -0.6, -1, "lwallC", "lmetalB"), ...dish([0.3, -0.1, 2.95], 0.3, 1, -0.4, "lwallC", "lmetalB"),
    ...beacon(0, 0, 3.5, 0.55), ...[[-0.72, 0.5], [0.72, 0.5]].flatMap(([x, y]) => [...fan(x, y, z + 0.16, 0.13)]));
  return out;
}

// ---------- the alloy works: the casting bay, the ore silos, the arc furnace ----------

/** The end of a wing: the furnace of induction under its gantry, the ingots before it. */
function casting(rng: Rng): P {
  const z = WORKS.h, out: P = [...wing(WORKS), ...ridge(WORKS, 0.72, 1.5 + 0.05), box("lmetalB", 1.9, 1.7, 0.1, 0, -0.12, z)];
  // the crucible, the metal bright in it
  out.push(cyl("ldark", 0.62, 0.3, -0.18, -0.1, z + 0.1, 14), cyl("lwallB", 0.5, 0.62, -0.18, -0.1, z + 0.36, 14, 0.62), ...[0.46, 0.62, 0.78].map((v) => ring("lorange", 0.57 + (v - 0.46) * 0.22, -0.18, -0.1, z + v, 0.06, 14)), ring("ldark", 0.66, -0.18, -0.1, z + 0.96, 0.08, 14), cyl("molten", 0.55, 0.02, -0.18, -0.1, z + 1.03, 14), cyl("moltenB", 0.3, 0.02, -0.22, -0.12, z + 1.045, 12));
  // the travelling gantry over it, its hook
  for (const x of [-0.98, 0.7]) out.push(...[-0.72, 0.5].map((y) => rod([x, y, z], [x, -0.11, z + 1.75], 0.05, 0.045, "lorange", 4)));
  out.push(box("lorange", 1.86, 0.14, 0.14, -0.14, -0.11, z + 1.72), box("ldark", 0.26, 0.2, 0.14, -0.1, -0.11, z + 1.6), rod([-0.1, -0.11, z + 1.6], [-0.1, -0.11, z + 1.3], 0.014, 0.014, "ldark", 4), box("ldark", 0.14, 0.07, 0.08, -0.1, -0.11, z + 1.23));
  out.push(...range(5).map((i) => box(i % 2 ? "lwallC" : "lwallB", 0.34, 0.14, 0.09, 0.68, -0.6 + (i % 3) * 0.19, z + 0.1 + Math.floor(i / 3) * 0.09)), ...silo(0.72, 0.42, z, 0.55, 0.24), ...crates(-0.85, -1.38, "lmetal", "lorange", rng, 2), ...lampAt(0.92, -1.36, 0.5, "lmetalB", "moltenB"));
  return out;
}
/** The bend: three silos of ore at the outer corner, the belt that climbs to them. */
function oreSilos(rng: Rng): P {
  const z = WORKS.h, out: P = [...body(WORKS, [E, S], (s, t) => t === 0 ? (s === N ? "door" : "glass") : "tech"), ...hub(WORKS)];
  out.push(box("lmetalB", 1.5, 1.5, 0.14, -0.52, -0.52, z), ...silo(-0.66, -0.66, z + 0.1, 1.75, 0.44, "lwallB"), ...silo(0.18, -0.72, z + 0.1, 1.2, 0.34), ...silo(-0.72, 0.18, z + 0.1, 1.35, 0.34));
  out.push(...pipe([[-0.66, -0.66, z + 2.2], [-0.66, -0.66, z + 2.5], [0.18, -0.72, z + 2.5], [0.18, -0.72, z + 1.6]], 0.07, "lmetalB"), ...pipe([[-0.72, 0.18, z + 1.75], [-0.72, 0.18, z + 2.05], [-0.66, -0.66, z + 2.05]], 0.055, "lorange"));
  // the belt from the ground to the head of the first
  out.push(...face("ldark", [[-1.46, 0.62, 0.12], [-1.46, 0.9, 0.12], [-0.9, -0.42, z + 1.85], [-0.9, -0.7, z + 1.85]], 0.07), ...range(6).map((i) => { const t = (i + 0.5) / 6; return rock(i % 2 ? "lwallB" : "lmetal", -1.46 + 0.56 * t, 0.76 - 1.32 * t, 0.2 + (z + 1.73) * t, 0.08, 0.08, 0.06, rng, 0.4, 0); }), rod([-1.3, 0.38, 0], [-1.3, 0.38, z * 0.55], 0.035, 0.035, "lmetal", 4), ...beacon(-0.66, -0.66, z + 2.4, 0.3));
  return out;
}
/** The T: the furnace of the arc, its three rods, the tall chimney. */
function arc(rng: Rng): P {
  const z = WORKS.h, out: P = [...body(WORKS, [N, E, S], (_, t) => t === 0 ? "door" : "glass"), cyl("ldark", 1.02, 0.14, 0, 0, z, 16), cyl("lmetal", 0.86, 0.6, 0, 0, z + 0.14, 16), ...[0.3, 0.6].map((v) => ring("lorange", 0.88, 0, 0, z + v, 0.07, 16)), ring("ldark", 0.9, 0, 0, z + 0.74, 0.08, 16), cyl("lwallB", 0.82, 0.24, 0, 0, z + 0.82, 16, 0.4)];
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.5; out.push(box("moltenB", 0.16, 0.06, 0.1, Math.cos(a) * 0.86, Math.sin(a) * 0.86, z + 0.43, a + Math.PI / 2)); }
  for (const [x, y] of [[-0.24, -0.12], [0.2, -0.2], [0.0, 0.2]]) out.push(cyl("lmetalB", 0.1, 0.1, x, y, z + 0.98, 8), rod([x, y, z + 1.0], [x, y, z + 1.6], 0.055, 0.055, "ldark", 8), cyl("moltenB", 0.075, 0.04, x, y, z + 1.04, 8), ...pipe([[x, y, z + 1.6], [0.78, 0.78, z + 1.85]], 0.022, "lorange"));
  out.push(box("ldark", 0.52, 0.52, 0.16, 0.8, 0.8, z), cyl("lwallB", 0.24, 2.6, 0.8, 0.8, z, 12, 0.17), ...[0.9, 1.7, 2.4].map((v) => ring("lorange", 0.25 - v * 0.027, 0.8, 0.8, z + v, 0.12, 12)), cyl("ldark", 0.19, 0.1, 0.8, 0.8, z + 2.55, 12),
    ...range(4).map((i) => rock(i % 2 ? "steam" : "steamB", 0.8 + i * 0.12, 0.8 + i * 0.05, z + 2.8 + i * 0.22, 0.14 + i * 0.05, 0.14 + i * 0.05, 0.11 + i * 0.04, rng, 0.18, 1)));
  return out;
}

// ---------- the chip house: the crystal hall, the computing tower, the great dish ----------

/** The end of a wing: the vault of glass where the crystals are pulled. */
function crystals(rng: Rng): P {
  const z = CHIP.h, out: P = [...wing(CHIP), ...ridge(CHIP, 0.78, 1.5 + 0.05), box("lmetalB", 1.96, 1.84, 0.14, 0, -0.14, z)];
  const p = (k: number, y: number): Vec3 => { const a = k / 8 * Math.PI; return [-Math.cos(a) * 0.92, y, z + 0.14 + Math.sin(a) * 0.98]; };
  for (const [x, y, h] of [[-0.45, -0.55, 0.62], [0.05, -0.2, 0.82], [0.5, -0.55, 0.45], [-0.3, 0.3, 0.5], [0.4, 0.3, 0.66]]) out.push(cyl("lmetal", 0.17, 0.09, x, y, z + 0.14, 8), cyl("lglass", 0.11, h * 0.75, x, y, z + 0.23, 6), cyl("lwallC", 0.11, h * 0.25, x, y, z + 0.23 + h * 0.75, 6, 0.01));
  for (const y of [-1.04, -0.59, -0.14, 0.31, 0.76]) for (let k = 0; k < 8; k++) out.push(rod(p(k, y), p(k + 1, y), 0.035, 0.035, "lwallC", 5));
  for (const k of [2, 4, 6]) out.push(rod(p(k, -1.04), p(k, 0.76), 0.022, 0.022, "lwallC", 4));
  // the back half glazed, the front open on the crystals
  for (let k = 0; k < 8; k++) out.push(...face(k % 2 ? "lglass" : "lglassB", [p(k, 0.31), p(k + 1, 0.31), p(k + 1, 0.76), p(k, 0.76)], 0.012));
  out.push(...beacon(0, 0.76, z + 1.12, 0.4), ...lampAt(-0.9, -1.38, 0.5, "lmetalB", "lglass"), rock("lglass", 0.85, -1.38, 0.1, 0.09, 0.09, 0.16, rng, 0.3, 0), rock("lglassB", 0.98, -1.3, 0.07, 0.07, 0.07, 0.11, rng, 0.3, 0));
  return out;
}
/** The bend: the tower of the machines at the outer corner, floor on floor of lamps and fans. */
function compute(): P {
  const c = -0.55, z = CHIP.h, out: P = [...body(CHIP, [E, S], (s, t) => t === 0 ? (s === N ? "door" : "glass") : "tech"), ...hub(CHIP)];
  out.push(box("lmetalB", 1.34, 1.34, 0.12, c, c, z));
  for (let i = 0; i < 4; i++) {
    const v = z + 0.12 + i * 0.5;
    out.push(box("lsolar", 1.06, 1.06, 0.36, c, c, v), box("lwallC", 1.22, 1.22, 0.09, c, c, v + 0.36), box("lmetalB", 0.98, 0.98, 0.05, c, c, v + 0.45));
    for (let j = 0; j < 4; j++) {
      const x = -0.36 + j * 0.24;
      out.push(box((i + j) % 3 ? "lglass" : "lgreen", 0.13, 0.025, 0.07, c + x, c - 0.535, v + 0.1 + (j % 2) * 0.12), box((i + j) % 3 === 1 ? "lgreen" : "lglass", 0.025, 0.13, 0.07, c - 0.535, c + x, v + 0.1 + ((j + 1) % 2) * 0.12));
    }
  }
  const top = z + 2.12;
  for (const [x, y] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) out.push(box("lwall", 0.14, 0.14, 2.0, c + x * 0.57, c + y * 0.57, z + 0.12));
  out.push(...[-0.26, 0.26].flatMap((x) => [...fan(c + x, c - 0.26, top - 0.04, 0.19), ...fan(c + x, c + 0.26, top - 0.04, 0.19)]), ...beacon(c - 0.5, c - 0.5, top, 0.7), ...beacon(c + 0.5, c + 0.5, top, 0.4));
  return out;
}
/** The T: the great dish on its foot over the meeting of the ways. */
function greatDish(): P {
  const z = CHIP.h, out: P = [...body(CHIP, [N, E, S], (_, t) => t === 0 ? "door" : "glass"), box("lmetalB", 1.5, 1.5, 0.14, 0, 0, z), cyl("lwall", 0.55, 0.5, 0, 0, z + 0.14, 12, 0.42), ring("lglass", 0.5, 0, 0, z + 0.34, 0.09, 12), cyl("lmetal", 0.3, 0.16, 0, 0, z + 0.64, 12)];
  out.push(...[-1, 1].map((s) => box("lwallC", 0.14, 0.3, 0.72, s * 0.34, 0.04, z + 0.78)), rod([-0.44, 0.04, z + 1.4], [0.44, 0.04, z + 1.4], 0.07, 0.07, "lmetalB", 8), ...dish([0, -0.14, z + 1.52], 1.12, -0.45, -1, "lwallC", "lmetalB"), rod([0, 0.04, z + 1.4], [0, -0.14, z + 1.52], 0.14, 0.14, "lmetalB", 8),
    ...[[-0.72, 0.62], [0.72, 0.62]].flatMap(([x, y]) => [box("lsolar", 0.3, 0.3, 0.3, x, y, z + 0.14), box("lglass", 0.31, 0.31, 0.04, x, y, z + 0.3)]));
  return out;
}

export const LAB_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    labhall: { kind: "lhall", head: "ldome", bend: "ltower", fork: "lmast", name: "Le laboratoire", looks: ["aux panneaux", "à la coupole", "à la cuve"] },
    labworks: { kind: "lforge", head: "lcast", bend: "lsilos", fork: "larc", name: "L’atelier d’alliage", looks: ["à la cheminée", "aux conduites", "aux lingots"] },
    labchips: { kind: "lchip", head: "lcrystal", bend: "lstack", fork: "ldish", name: "La maison des puces", looks: ["aux ventilateurs", "aux verrières", "à la parabole"] },
  },
  names: {
    lhall: "Laboratoire", ldome: "Rotonde au dôme", ltower: "Tour de contrôle", lmast: "Grand mât",
    lforge: "Atelier d’alliage", lcast: "Four à induction", lsilos: "Silos à minerai", larc: "Four à arc",
    lchip: "Maison des puces", lcrystal: "Serre aux cristaux", lstack: "Tour de calcul", ldish: "Grande antenne",
  },
  own: { lhall: partsOf(HALL), lforge: partsOf(WORKS), lchip: partsOf(CHIP) },
  joined: {
    ldome: { Head: rotunda }, ltower: { Turn: control }, lmast: { Fork: mast },
    lcast: { Head: casting }, lsilos: { Turn: oreSilos }, larc: { Fork: arc },
    lcrystal: { Head: crystals }, lstack: { Turn: compute }, ldish: { Fork: greatDish },
  },
};
