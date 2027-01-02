/**
 * The three residences of age 7 (« Les jardins du ciel »), that join one another in one house: `pod7` the nacelle, low, a
 * capsule of steel plates with eyes of glass; `leaf7` the canopy, a net of steel over plates, glass and gardens, a glasshouse on
 * top; `sail7` the sail, tall, dark glass between polished blades that rise over its roof. One foot for all three: a hall of glass
 * under a lifted belly, a line of light. True storeys (0.8) and doors (0.7): see SCALE.md. Drafts: no quarter holds them yet. Pure.
 */
import { beam, box, cyl, disc, drawn, ELECTRIC_PALETTE, H, joined, M, type Model, moved, type Plan, type Primitive, Q, rock, rod, round, type Rng, runs, sheet, sides, slab, spun, TAU, turned, type Vec3 } from "../quarters/electricTools.ts";

/** What age 7 makes: hull plates, alloy, plastic, circuits, sun cells. */
export const SKY_PALETTE: Record<string, string> = {
  ...ELECTRIC_PALETTE,
  // apart enough from one another that the painter of the sheets (cartoon/palette.ts) never takes one for another
  // the metals, from polished to burnt: chrome, steel, brushed steel, gunmetal, black steel; copper
  chr7: "#f6f8fb", hull7: "#c3c9d2", hull7B: "#8b939f", hull7C: "#555d69", hull7D: "#282d35", hot7: "#c9703f", cop7: "#e0935f", gold7: "#e8b65a",
  glass7: "#2c3a55", glass7B: "#47809f", glass7C: "#8ccfdd", lit7: "#ffe2a0", glow7: "#5eeeff", sun7: "#293158", pad7: "#555d69", pad7B: "#c3c9d2", soil7: "#6b4a35",
  bio7: "#2a6a6a", bio7B: "#48918a", bio7C: "#93d3bd",
  sky7A: "#28345a", sky7B: "#38598a", sky7C: "#4a83aa", sky7D: "#6eb0c6", sky7E: "#9ad8e0", star7: "#9ad8e0",
};

/** Round corners of the hull: they stay within the first row of a gable. */
export const R = 0.66;
type Planes = [number, number, number, number][];
/** The line of a front, from its foot up: height, how far out of the plan. */
export type Front = [number, number][];

/** A leaning layer of a module: its plan grown by g0 at z0 and by g1 at z1; a joint stays upright in its place. */
export function loft(part: string, role: string, z0: number, z1: number, g0: number, g1: number, r = R): Primitive[] {
  const k = (g1 - g0) / (z1 - z0);
  return runs(part, r).map(({ rect, r: rs }) => {
    const plan = round(rect, rs), planes: Planes = [[0, 0, -1, -z0], [0, 0, 1, z1]];
    plan.forEach((a, i) => {
      const b = plan[(i + 1) % plan.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 1e-6) return;
      let n = [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
      if (n[0] * a[0] + n[1] * a[1] < 0) n = [-n[0], -n[1]];
      const at = n[0] * a[0] + n[1] * a[1], joint = Math.abs(at - M) < 1e-6, s = joint ? 0 : k, q = Math.hypot(1, s);
      planes.push([n[0] / q, n[1] / q, -s / q, (at + (joint ? 0 : g0 - k * z0)) / q]);
    });
    return { shape: "hull", role, planes };
  });
}
/** A pane flush with a leaning layer, along N from x0 to x1. */
export function pane(role: string, x0: number, x1: number, z0: number, z1: number, g0: number, g1: number, out = 0.012): Primitive {
  const s = (g1 - g0) / (z1 - z0), q = Math.hypot(1, s);
  return { shape: "hull", role, planes: [[-1, 0, 0, -x0], [1, 0, 0, x1], [0, 0, -1, -z0], [0, 0, 1, z1], [0, -1 / q, -s / q, (H + g0 + out - s * z0) / q], [0, 1 / q, s / q, -(H + g0 - 0.05 - s * z0) / q]] };
}


/** Storey, door, the floor over the hall: the same for the three. */
export const F = 0.8, DOOR = 0.7, Z0 = 1.12;
export const shell = (part: string, f: Front, role: (k: number) => string): Primitive[] => f.slice(1).flatMap((p, k) => loft(part, role(k), f[k][0], p[0], f[k][1], p[1]));
/** The round corners of a module: what is drawn along N on a radius, turned about the middle of each, at each of the angles (0 to 1). */
export function corners(part: string, angles: number[], draw: (i: number, d: number) => Primitive[], r = R): Primitive[] {
  const free = new Set(sides(part).map((s) => s.d)), out: Primitive[] = [], c = H - r;
  for (let d = 0; d < 4; d++) if (free.has(d) && free.has((d + 1) % 4)) {
    const s: Primitive[] = angles.flatMap((a, i) => turned(draw(i, d), a * Q));
    out.push(...turned(moved(s, c, -c), d * Q));
  }
  return out;
}
/** A blade that follows a front, along N at x: `out` deep, `w` wide. */
export function blade(role: string, x: number, f: Front, out: number | ((t: number) => number), w: number, base = H): Primitive[] {
  const n = f.map((_, i) => { const a = f[Math.max(0, i - 1)], b = f[Math.min(f.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]); return [-d[1] / l, d[0] / l]; });
  const p = (i: number, o: number): [number, number] => [-Math.max(0.03, base + f[i][1] + n[i][1] * o), f[i][0] + n[i][0] * o], o = (i: number) => typeof out === "number" ? out : out(i / (f.length - 1));
  return f.slice(1).map((_, i) => drawn(role, [p(i, -0.06), p(i, o(i)), p(i + 1, o(i + 1)), p(i + 1, -0.06)], "x", x - w / 2, x + w / 2));
}
/** A blade of steel with its two edges: one that shines, one in the shade. */
const steel = (x: number, f: Front, out: (t: number) => number, w: number, base = H): Primitive[] => [...blade("hull7B", x, f, out, w, base), ...blade("chr7", x - w * 0.18, f, (t) => out(t) + 0.016, w * 0.62, base)];
/** The part of an outline between two heights. */
export function between(pts: [number, number][], lo: number, hi: number): [number, number][] {
  const cut = (q: [number, number][], z: number, s: number) => q.flatMap((a, i): [number, number][] => { const b = q[(i + 1) % q.length], u = (a[1] - z) * s, v = (b[1] - z) * s, m: [number, number] = [a[0] + ((b[0] - a[0]) * u) / (u - v), z]; return u >= 0 ? v < 0 ? [a, m] : [a] : v >= 0 ? [m] : []; });
  return cut(cut(pts, lo, 1), hi, -1);
}
export const green = (i: number) => ["leaf", "leafC", "leafB"][i % 3];
/** A small tree: its trunk, two balls of leaves. */
export const tree7 = (x: number, y: number, z: number, h: number, rng: Rng): Primitive[] => [rod([x, y, z], [x, y, z + h * 0.6], 0.03, 0.02, "wood6B", 5), rock("leaf", x, y, z + h * 0.72, h * 0.32, h * 0.32, h * 0.3, rng, 0.2, 0), rock("leafC", x - h * 0.08, y - h * 0.1, z + h * 0.92, h * 0.2, h * 0.2, h * 0.18, rng, 0.2, 0)];

/** The foot of the three: a pad, a hall of glass on fins, the belly that opens, its line of light. */
export function foot(part: string, accent: string): Primitive[] {
  const out: Primitive[] = [...loft(part, "pad7", 0, 0.05, 0.1, 0.1), ...loft(part, "pad7B", 0.05, 0.07, 0.02, 0.02), ...loft(part, "glass7", 0.07, 0.86, -0.3, -0.3), ...loft(part, "hull7C", 0.86, 0.92, -0.3, -0.17), ...loft(part, "chr7", 0.92, 1.0, -0.17, 0.0), ...loft(part, "hull7B", 1.0, Z0 - 0.05, 0.0, 0.1), ...loft(part, "glow7", Z0 - 0.05, Z0, 0.115, 0.115)];
  for (const { d, x0, x1, door } of sides(part)) {
    const s: Primitive[] = [], a = x0 === -M ? x0 : x0 + 0.5, b = x1 === M ? x1 : x1 - 0.5;
    for (const x of [-1, 0, 1]) if (x > a - 0.2 && x < b + 0.2 && !(door && x === 0)) s.push(beam("hull7C", [x, -0.95, 0.04], [x, -1.2, 0.98], 0.1), box("hull7D", 0.16, 0.2, 0.05, x, -0.95, 0.05));
    for (const x of [-0.5, 0.5]) s.push(box(x < 0 ? "lit7" : "glass7C", 0.56, 0.03, 0.62, x, -0.91, 0.12));
    if (door) s.push(box("hull7", 0.62, 0.34, 0.82, 0, -1.02, 0.07), box("lit7", 0.42, 0.03, DOOR, 0, -1.195, 0.07), box("hull7D", 0.03, 0.035, DOOR, 0, -1.2, 0.07), box(accent, 0.72, 0.42, 0.05, 0, -1.03, 0.89), box("pad7B", 0.7, 0.24, 0.05, 0, -1.3, 0));
    out.push(...turned(s, d * Q));
  }
  return out;
}

// ---------- the nacelle ----------
/** The outline of a capsule seen from its front: `w` wide, `h` high, its corners cut round. */
const oval = (x: number, z: number, w: number, h: number, r: number): [number, number][] => round([x - w / 2, x + w / 2, z - h / 2, z + h / 2], r, 0, 3).map(([a, b]) => [a, b]);
/** A capsule plugged in a front, along N at x: its body that stands out by `d`, its round nose, a wide eye of glass. */
function capsule(x: number, z: number, w: number, d: number, k: number, base = H): Primitive[] {
  const y = -base, c = z + F / 2, h = F - 0.07, eye = k % 5 < 2 ? "lit7" : k % 5 === 2 ? "glass7C" : k % 5 === 3 ? "glass7B" : "glass7", big = k % 2 === 0, hot = k % 7 === 3, ew = big ? w * 0.7 : 0.44, eh = 0.44, n = y - d;
  const out: Primitive[] = [
    drawn(hot ? "hot7" : k % 3 === 1 ? "hull7C" : "hull7B", oval(x, c, w, h, 0.2), "y", n, y + 0.3), drawn("hull7D", oval(x, c, w - 0.02, h - 0.02, 0.2), "y", n + 0.05, n + 0.07),
    ...([["hull7", -1, -0.13], ["hull7C", -0.13, -0.04], ["chr7", -0.04, 0.17], ["hull7", 0.17, 1]] as const).map(([r, lo, hi]) => drawn(hot ? r === "chr7" ? "cop7" : "hot7" : r, between(oval(x, c, w - 0.14, h - 0.13, 0.17), c + lo, c + hi), "y", n - 0.07, n + 0.01)),
    ...[-1, 1].map((s) => box("hull7D", 0.03, 0.02, 0.03, x + s * (w / 2 - 0.13), n - 0.075, c + 0.2)),
    drawn("hull7D", oval(x, c, ew + 0.07, eh + 0.07, 0.2), "y", n - 0.085, n), drawn(eye, oval(x, c, ew, eh, 0.19), "y", n - 0.1, n),
  ];
  if (big) out.push(box("hull7D", 0.03, 0.02, eh, x + ew * 0.18, n - 0.1, c - eh / 2));
  if (k % 4 === 1) out.push(box("glow7", w * 0.5, 0.02, 0.03, x, n - 0.08, z + 0.09));
  return out;
}
/** An empty place between capsules: a loggia with its garden and its rail. */
const loggia = (x: number, z: number, w: number, rng: Rng, base = H): Primitive[] => [box("hull7", w, 0.4, 0.07, x, -base - 0.06, z + 0.02), box("lit7", w * 0.5, 0.03, 0.52, x - w * 0.1, -base + 0.115, z + 0.09), ...tree7(x + w * 0.22, -base - 0.08, z + 0.08, 0.56, rng), rock("leafC", x - w * 0.25, -base - 0.16, z + 0.16, 0.16, 0.1, 0.1, rng, 0.2, 0), rock("leaf", x, -base - 0.2, z + 0.1, 0.14, 0.08, 0.1, rng, 0.2, 0), box("glass7C", w, 0.02, 0.17, x, -base - 0.26, z + 0.09)];
const TOP = Z0 + 3 * F;
function podWing(part: string, rng: Rng): Primitive[] {
  const out = [...foot(part, "hot7"), ...loft(part, "glass7", Z0, TOP, -0.12, -0.12), ...loft(part, "hull7B", TOP, TOP + 0.1, 0.1, 0.06), ...shell(part, [[TOP + 0.1, 0.0], [3.95, -0.14], [4.2, -0.42], [4.32, -0.8]], (k) => ["glass7", "chr7", "hull7"][k])];
  for (let k = 0; k < 3; k++) out.push(...loft(part, "hull7C", Z0 + k * F, Z0 + k * F + 0.05, -0.04, -0.04));
  for (const { d, x0, x1 } of sides(part)) {
    const s: Primitive[] = [];
    for (const x of [-1, 0, 1]) {
      const l = Math.max(x - 0.5, x0 === -M ? -M : -0.6), r = Math.min(x + 0.5, x1 === M ? M : 0.6), w = r - l, m = (l + r) / 2;
      if (w < 0.5) continue;
      for (let f = 0; f < 3; f++) {
        const k = x * 3 + f * 5 + d * 7 + 9;
        if ((x + f * 2 + d + 4) % 6 === 0) s.push(...loggia(m, Z0 + f * F, w - 0.05, rng)); else s.push(...capsule(m, Z0 + f * F, w - 0.05, (x + f + 4) % 2 ? 0.06 : 0.2, k));
      }
      s.push(...blade("hull7C", x + 0.5 < x1 - 0.3 ? x + 0.5 : x, [[3.95, -0.14], [4.2, -0.42], [4.32, -0.8], [4.33, -1.15]], 0.025, 0.04));
      // the roof: an eye of glass at its edge, a leaf of sun cells
      s.push(pane("lit7", m - 0.3, m + 0.3, TOP + 0.14, 3.9, -0.02, -0.12, 0.03), pane("sun7", m - 0.36, m + 0.36, 3.98, 4.17, -0.17, -0.38, 0.03));
    }
    out.push(...turned(s, d * Q));
  }
  // the corners: narrow capsules that fan out
  out.push(...corners(part, [0.2, 0.8], (i, d) => [0, 1, 2].flatMap((f) => (i + f + d) % 5 === 4 ? loggia(0, Z0 + f * F, 0.5, rng, R) : capsule(0, Z0 + f * F, 0.56, (i + f) % 2 ? 0.06 : 0.16, i * 4 + f * 3 + d, R))));
  return out;
}
/** Bubbles of glass along the ridge of a wing, one a row: rooms under the stars. */
const ridge = (rows: number[], rng: Rng): Primitive[] => rows.flatMap((y) => [...spun([[0.36, 4.28], [0.4, 4.36], [0.36, 4.5], [0.22, 4.64], [0.06, 4.7]], 14, (i, k) => k === 0 ? "hull7B" : i % 7 < 1 ? "hull7" : i % 3 ? "glass7C" : "chr7", 0, y), cyl("hull7", 0.09, 0.05, 0, y, 4.68, 8), rock("leaf", 0, y, 4.45, 0.18, 0.18, 0.12, rng, 0.2, 0)]);
/** A mast of capsules: a core of glass, `n` of them round it on each floor, each floor turned by half a place. */
function ringPods(z: number, r: number, floors: number, n: number, w: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("glass7", r, floors * F, 0, 0, z, 24)];
  for (let f = 0; f < floors; f++) {
    out.push(cyl("hull7B", r + 0.1, 0.06, 0, 0, z + f * F, 24));
    for (let i = 0; i < n; i++) out.push(...turned(capsule(0, z + f * F, w, 0.1, i * 3 + f * 4 + 1, r), ((i + (f % 2) / 2) / n) * TAU));
  }
  return [...out, cyl("hull7", r + 0.14, 0.1, 0, 0, z + floors * F - 0.02, 24)];
}
/** The nose of a tower: clear glass between ribs, a mast with its light. */
export function nose(z: number, r: number, h: number, rng: Rng, tip = "hot7"): Primitive[] {
  const k = [0, 0.3, 0.55, 0.78, 0.94].map((t): [number, number] => [r * Math.cos(t * Q), z + h * Math.sin(t * Q)]), [rt, zt] = k[4];
  return [slab("hull7", disc(r + 0.06, 0, 0, 24), z - 0.08, z), ...spun(k, 24, (i) => i % 6 < 1 ? "hull7" : i % 2 ? "glass7C" : "ice6"), cyl("hull7", rt + 0.03, 0.08, 0, 0, zt - 0.02, 12), rod([0, 0, zt], [0, 0, zt + 0.7], 0.035, 0.012, "hull7C", 6), cyl(tip, 0.06, 0.08, 0, 0, zt + 0.2, 8), rock("glow7", 0, 0, zt + 0.74, 0.06, 0.06, 0.06, rng, 0, 1)];
}
/** A ring of light on spokes about a tower: where the shuttles call. */
export function halo(z: number, r: number, inner: number): Primitive[] {
  const out: Primitive[] = [...spun([[r - 0.24, z + 0.08], [r, z], [r + 0.03, z + 0.09], [r - 0.24, z + 0.15]], 28, (_, k) => k === 1 ? "glow7" : "hull7"), ...spun([[r, z], [r - 0.24, z + 0.08]], 28, () => "hull7B")];
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Q; out.push(beam("hull7C", [Math.cos(a) * inner, Math.sin(a) * inner, z - 0.12], [Math.cos(a) * (r - 0.2), Math.sin(a) * (r - 0.2), z + 0.08], 0.07)); }
  return out;
}
/** A round garden at the foot of a tower. */
export function ringGarden(z: number, r: number, rng: Rng, n = 14): Primitive[] {
  const out: Primitive[] = [slab("hull7", disc(r + 0.1, 0, 0, 28), z - 0.16, z + 0.06), slab("leafB", disc(r + 0.02, 0, 0, 24), z + 0.06, z + 0.08)];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; out.push(rock(green(i), Math.cos(a) * (r - 0.1), Math.sin(a) * (r - 0.1), z + 0.16, 0.14, 0.14, i % 3 ? 0.13 : 0.22, rng, 0.2, 0)); }
  return out;
}
/** The foot of a round house that stands alone. */
export function roundFoot(r: number): Primitive[] {
  const out: Primitive[] = [slab("pad7", disc(1.36, 0, 0, 28), 0, 0.05), slab("pad7B", disc(1.26, 0, 0, 28), 0.05, 0.07), cyl("glass7", 0.86, 0.8, 0, 0, 0.07, 24), ...spun([[0.86, 0.86], [r, Z0 - 0.05], [r + 0.015, Z0]], 28, (_, k) => k ? "glow7" : "hull7B")];
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * TAU / 8; out.push(beam("hull7C", [Math.cos(a) * 0.96, Math.sin(a) * 0.96, 0.04], [Math.cos(a) * (r - 0.06), Math.sin(a) * (r - 0.06), Z0 - 0.08], 0.1)); }
  for (let i = 1; i < 12; i += 2) { const a = (i / 12) * TAU; out.push(box("lit7", 0.03, 0.4, 0.62, Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0.12, a)); }
  return [...out, ...turned([box("hull7", 0.6, 0.3, 0.8, 0, -0.92, 0.07), box("lit7", 0.42, 0.03, DOOR, 0, -1.075, 0.07), box("hull7D", 0.03, 0.035, DOOR, 0, -1.08, 0.07), box("glow7", 0.7, 0.36, 0.05, 0, -0.93, 0.87)], 0)];
}
const pod7: Model = joined((part, rng) => {
  if (part === "Lone") return [...roundFoot(1.26), ...ringPods(Z0, 1.06, 3, 8, 0.7, rng), ...ringGarden(Z0 + 3 * F + 0.12, 0.98, rng), ...nose(Z0 + 3 * F + 0.22, 0.72, 0.85, rng)];
  const out = podWing(part, rng);
  if (part === "End" || part === "Line") return [...out, ...ridge(part === "End" ? [0, 1] : [-1, 0, 1], rng)];
  const z = 4.1, n = part === "Turn" ? 3 : 2, top = z + 0.4 + n * F;
  out.push(...ringGarden(z, 1.0, rng), cyl("glass7C", 0.66, 0.4, 0, 0, z, 20), ...spun([[0.66, z + 0.24], [0.94, z + 0.36], [0.95, z + 0.4]], 28, (_, k) => k ? "glow7" : "hull7B"), ...ringPods(z + 0.4, 0.78, n, 6, 0.74, rng));
  if (part === "Turn") return [...out, ...nose(top + 0.08, 0.78, 0.9, rng)];
  return [...out, slab("hull7", disc(0.86, 0, 0, 28), top, top + 0.1), slab("pad7", disc(0.74, 0, 0, 24), top + 0.1, top + 0.115), slab("hot7", disc(0.4, 0, 0, 20), top + 0.115, top + 0.125), slab("pad7B", disc(0.3, 0, 0, 20), top + 0.125, top + 0.135), ...halo(top - 0.12, 1.28, 0.8)];
});

// ---------- the canopy ----------
const LEAF: Front = [[Z0, 0.08], [Z0 + F, 0.17], [Z0 + 2 * F, 0.14], [Z0 + 3 * F, 0.02]];
const GLASSHOUSE: Front = [[3.6, -0.34], [4.25, -0.36], [4.72, -0.52], [5.02, -0.8], [5.12, -1.1]];
/** The net of pearl on a front: a line at each floor, triangles between; behind them glass, lit rooms, gardens. */
function net(f: Front, a: number, b: number, seed: number, rng: Rng): Primitive[] {
  const s: Primitive[] = [], n = Math.round((b - a) / 0.5), w = (b - a) / n, p = (x: number, k: number, o = 0.03): Vec3 => [x, -(H + f[k][1] + o), f[k][0]];
  for (let k = 0; k + 1 < f.length; k++) for (let i = 0; i < n; i++) {
    const x = a + i * w, up = (i + k) % 2 === 0, c = (i * 7 + k * 3 + seed * 5) % 10;
    s.push(beam("hull7", up ? p(x, k) : p(x + w, k), up ? p(x + w, k + 1) : p(x, k + 1), 0.06));
    const tri = c !== 7 && sheet(c < 2 ? "lit7" : c === 2 ? "bio7C" : c === 6 ? "leafC" : ["chr7", "hull7B", "hull7", "hull7C"][(c + k) % 4], up ? [p(x + w, k, 0.012), p(x, k, 0.012), p(x + w, k + 1, 0.012)] : [p(x + w, k, 0.012), p(x, k, 0.012), p(x, k + 1, 0.012)], 0.02);
    if (tri) s.push(tri);
    // a garden that comes out of the net
    if (c === 6 || c === 1) s.push(box("hull7", w * 0.9, 0.2, 0.06, x + w / 2, -(H + f[k][1] + 0.12), f[k][0]), ...[0.25, 0.5, 0.75].map((t, j) => rock(green(j), x + w * t, -(H + f[k][1] + 0.14), f[k][0] + 0.13, 0.12, 0.1, 0.13, rng, 0.2, 0)));
  }
  return s;
}
function leafWing(part: string, rng: Rng): Primitive[] {
  const out = [...foot(part, "gold7"), ...shell(part, LEAF, (k) => k % 2 ? "bio7B" : "bio7")];
  for (let k = 1; k < 4; k++) out.push(...loft(part, "chr7", LEAF[k][0] - 0.05, LEAF[k][0] + 0.03, LEAF[k][1] + 0.04, LEAF[k][1] + 0.04));
  // the roof is a wood round a glasshouse
  out.push(...loft(part, "hull7", 3.5, 3.62, 0.08, 0.12), ...loft(part, "leafB", 3.62, 3.65, 0.04, 0.04), ...shell(part, GLASSHOUSE, (k) => ["glass7B", "glass7C", "hull7", "chr7"][k]));
  for (const { d, x0, x1 } of sides(part)) {
    const a = x0 === -M ? x0 : x0 + 0.58, b = x1 === M ? x1 : x1 - 0.58, s = net(LEAF, a, b, d + 1, rng);
    for (let x = x0 === -M ? -1.25 : -0.75, i = 0; x < (x1 === M ? 1.4 : 0.8); x += 0.5, i++) s.push(...(i % 2 ? [rock(green(i), x, -1.03, 3.75, 0.17, 0.14, 0.15, rng, 0.2, 0)] : tree7(x, -1.02, 3.64, 0.7, rng)));
    for (const x of [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25]) if (x > a - 0.1 && x < b + 0.1) s.push(...blade("hull7C", x, GLASSHOUSE, 0.04, 0.06));
    out.push(...turned(s, d * Q));
  }
  // the net goes round the corners
  const p = (a: number, k: number, o = 0.03): Vec3 => [Math.sin(a * Q) * (R + LEAF[k][1] + o), -Math.cos(a * Q) * (R + LEAF[k][1] + o), LEAF[k][0]];
  out.push(...corners(part, [0], (_, d) => [0, 1, 2].flatMap((k) => [0, 1].flatMap((i) => {
    const a = i / 2, b = a + 0.5, up = (i + k) % 2 === 0, v = sheet((i + k + d) % 3 ? "hull7" : "lit7", [p(b, k, 0.012), p(a, k, 0.012), up ? p(b, k + 1, 0.012) : p(a, k + 1, 0.012)], 0.02);
    return [beam("hull7", up ? p(a, k) : p(b, k), up ? p(b, k + 1) : p(a, k + 1), 0.06), ...(v ? [v] : [])];
  }))), ...corners(part, [0.15, 0.5, 0.85], (i) => i === 1 ? tree7(0, -0.5, 3.64, 0.75, rng) : [rock(green(i), 0, -0.5, 3.75, 0.16, 0.14, 0.14, rng, 0.2, 0)]));
  return out;
}
/** An egg of glass in its net, gardens on its floors. */
function egg(z: number, r: number, h: number, seed: number, rng: Rng, foot = 0.5): Primitive[] {
  const n = 16, m = Math.round(h / 0.8) * 2, lo = Math.sin(-foot * Q), k = Array.from({ length: m + 1 }, (_, i): [number, number] => { const t = -foot + ((1 + foot) * i) / m; return [Math.max(0.14, r * Math.cos(t * Q)), z + (h * (Math.sin(t * Q) - lo)) / (1 - lo)]; });
  const out = spun(k, n, (i, j) => { const c = (i * 7 + Math.floor(j / 2) * 5 + seed * 3) % 11; return j >= m - 1 ? "hull7" : j >= m - 2 ? (i % 2 ? "bio7C" : "glass7C") : c < 2 ? "lit7" : c === 2 ? "leafC" : c === 3 ? "bio7C" : c < 6 ? "chr7" : c === 6 ? "hull7B" : c === 7 ? "hull7" : j % 4 < 2 ? "bio7" : "bio7B"; });
  const v = (i: number, j: number): Vec3 => { const a = (i / n) * TAU; return [Math.cos(a) * (k[j][0] + 0.02), Math.sin(a) * (k[j][0] + 0.02), k[j][1]]; };
  for (let i = 0; i < n; i += 2) for (let j = 0; j < m; j++) out.push(beam("hull7", v(i + j, j), v(i + j + 1, j + 1), 0.055), beam("hull7", v(i - j, j), v(i - j - 1, j + 1), 0.055));
  for (let j = 2; j < m - 1; j += 2) out.push(...spun([[k[j][0] + 0.03, k[j][1] - 0.035], [k[j][0] + 0.05, k[j][1] + 0.035]], n, () => "hull7"));
  return [...out, cyl("hull7", 0.18, 0.08, 0, 0, z + h - 0.02, 12), cyl("gold7", 0.1, 0.1, 0, 0, z + h + 0.06, 10), rock("glow7", 0, 0, z + h + 0.22, 0.07, 0.07, 0.07, rng, 0, 1)];
}
const leaf7: Model = joined((part, rng) => {
  if (part === "Lone") return [...roundFoot(1.1), ...ringGarden(Z0 + 0.1, 1.2, rng, 18), ...egg(Z0 + 0.12, 1.2, 4, 1, rng, 0.45)];
  const out = leafWing(part, rng);
  if (part === "End" || part === "Line") return out;
  return [...out, ...ringGarden(4.5, 1.0, rng, 16), cyl("glass7C", 0.8, 1, 0, 0, 3.6, 20), ...egg(4.6, 1.0, part === "Turn" ? 3.4 : 2.4, 4, rng, 0.35)];
});

// ---------- the sail ----------
/** Night at the foot, sky at the top: the glass of the sail. */
const SKY = ["sky7A", "sky7B", "sky7C", "sky7D", "sky7E"];
const SAIL: Front = [[Z0, 0.02], [Z0 + F, 0.08], [Z0 + 2 * F, 0.08], [Z0 + 3 * F, 0.03], [Z0 + 4 * F, -0.06], [Z0 + 5 * F, -0.2]];
const CROWN: Front = [...SAIL, [5.55, -0.27], [5.95, -0.38], [6.3, -0.55]];
function sailWing(part: string, rng: Rng): Primitive[] {
  const out = [...foot(part, "glow7"), ...shell(part, SAIL, (k) => SKY[k])], top = Z0 + 5 * F;
  for (let k = 1; k < 6; k++) out.push(...loft(part, "hull7", SAIL[k][0] - 0.1, SAIL[k][0] + 0.02, SAIL[k][1] + 0.02, SAIL[k][1] + 0.02), ...loft(part, "hull7C", SAIL[k][0] + 0.02, SAIL[k][0] + 0.1, SAIL[k][1] + 0.01, SAIL[k][1] + 0.01));
  // the sky garden under the blades
  out.push(...loft(part, "leafB", top + 0.03, top + 0.05, -0.24, -0.24), ...loft(part, "star7", top, 5.6, -0.66, -0.7), ...loft(part, "hull7", 5.6, 5.68, -0.52, -0.6), ...loft(part, "leafB", 5.68, 5.7, -0.7, -0.7));
  for (const { d, x0, x1 } of sides(part)) {
    const s: Primitive[] = [], a = x0 === -M ? x0 : x0 + 0.58, b = x1 === M ? x1 : x1 - 0.58;
    for (let x = -1.25; x < 1.3; x += 0.5) if (x > a - 0.1 && x < b + 0.1) s.push(...steel(x, CROWN, (t) => 0.17 * (1 - t) ** 0.4 * (0.6 + t), 0.1));
    for (let x = -1.5, i = 0; x < 1.4; x += 0.5, i++) for (let k = 0; k < 5; k++) {
      const l = Math.max(a, x - 0.2 + 0.0), r = Math.min(b, x + 0.2), c = (i * 7 + k * 3 + d * 5) % 10;
      if (r - l < 0.15) continue;
      if (c < 5) s.push(pane(c < 2 ? "lit7" : c < 3 ? "hull7" : "chr7", l, r, SAIL[k][0] + 0.12, SAIL[k + 1][0] - 0.12, SAIL[k][1] - 0.02, SAIL[k + 1][1] - 0.02, 0.035));
    }
    for (const x of [-1, 0, 1]) if (x > a - 0.1 && x < b + 0.1) s.push(rock(green(x + 1), x, -0.86, top + 0.2, 0.17, 0.14, 0.2, rng, 0.2, 0));
    out.push(...turned(s, d * Q));
  }
  out.push(...corners(part, [0.12, 0.5, 0.88], () => steel(0, CROWN, (t) => 0.17 * (1 - t) ** 0.4 * (0.6 + t), 0.1, R)), ...corners(part, [0.31, 0.69], (i, d) => [0, 1, 2, 3, 4].filter((k) => (k + i + d) % 3 === 0).map((k) => box("lit7", 0.2, 0.03, F - 0.24, 0, -(R + SAIL[k][1] + 0.005), SAIL[k][0] + 0.12))));
  return out;
}
/** A tower that turns on itself as it rises: a square with round corners, a line of light up each edge, blades over its top. */
function twist(z: number, r: number, floors: number, turn: number, rng: Rng, from = 0): Primitive[] {
  const out: Primitive[] = [], h = floors * F, w = (t: number) => r * (1 + 0.05 * Math.sin(t * Math.PI) - 0.24 * t * t), plan = (s: number, a: number): Plan => round([-s, s, -s, s], s * 0.45).map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
  for (let i = 0; i < floors * 2; i++) {
    const t = i / (floors * 2), s = w(t), a = t * turn, zf = z + t * h;
    out.push(slab("hull7B", plan(s, a), zf, zf + 0.06), slab("chr7", plan(s + 0.012, a), zf + 0.06, zf + 0.13), slab(SKY[Math.min(4, Math.floor((t * 5) * 0.9 + from))], plan(s - 0.07, a), zf + 0.13, zf + F / 2));
    for (let d = 0; d < 4; d++) for (const [j, x] of [-0.36, 0, 0.36].entries()) if ((i * 3 + d * 5 + j * 7) % 10 < 4) out.push(...turned([box((i + j) % 3 ? "lit7" : "chr7", s * 0.3, 0.03, F / 2 - 0.15, x * s, -(s - 0.06), zf + 0.14)], d * Q + a));
  }
  const edge = (t: number, d: number, k = 0.02): Vec3 => { const a = t * turn + (d + 0.5) * Q, s = w(Math.min(1, t)) * Math.SQRT2 * 0.815 + k; return [Math.cos(a) * s, Math.sin(a) * s, z + t * h]; };
  for (let d = 0; d < 4; d++) {
    for (let i = 0; i < floors * 2; i++) out.push(beam("glow7", edge(i / (floors * 2), d), edge((i + 1) / (floors * 2), d), 0.08));
    // the lines of the edges go on over the roof, turn with it and close on a ring: the lantern
    const rib = (i: number): Vec3 => { const u = i / 5, q = turn + (d + 0.5) * Q + u * 0.7, l = w(1) * Math.SQRT2 * 0.815 * (Math.cos(u * Q * 0.86)) + 0.02; return [Math.cos(q) * l, Math.sin(q) * l, z + h + 0.04 + 1.25 * Math.sin(u * Q)]; };
    for (let i = 0; i < 5; i++) out.push(rod(rib(i), rib(i + 1), 0.075 - i * 0.008, 0.067 - i * 0.008, "hull7", 6));
  }
  const s = w(1);
  return [...out, slab("hull7", plan(s, turn), z + h, z + h + 0.1), slab("leafB", plan(s - 0.1, turn), z + h + 0.1, z + h + 0.12), cyl("hull7", s * 0.36, 0.1, 0, 0, z + h + 0.1, 14), rock("lit7", 0, 0, z + h + 0.52, s * 0.4, s * 0.4, s * 0.4, rng, 0, 2), cyl("hull7", 0.24, 0.08, 0, 0, z + h + 1.26, 14), rod([0, 0, z + h + 1.3], [0, 0, z + h + 2], 0.04, 0.012, "hull7C", 6), rock("glow7", 0, 0, z + h + 2.02, 0.065, 0.065, 0.065, rng, 0, 1), rock("leaf", s * 0.6, 0, z + h + 0.2, 0.14, 0.14, 0.14, rng, 0.2, 0), rock("leafC", -s * 0.6, 0, z + h + 0.2, 0.14, 0.14, 0.14, rng, 0.2, 0)];
}
/** What stands on the roof of a sail, one thing a row: a wood, a pool, a wing of sun cells. The rows may follow in any order. */
const skyRoof = (rows: number[], z: number, rng: Rng): Primitive[] => rows.flatMap((y) => y === 0
  ? [slab("hull7", round([-0.42, 0.42, y - 0.34, y + 0.34], 0.2), z, z + 0.08), slab("glass7B", round([-0.34, 0.34, y - 0.26, y + 0.26], 0.16), z + 0.08, z + 0.095)]
  : y > 0 ? [rod([0, y, z], [0, y, z + 0.4], 0.05, 0.04, "hull7C", 6), box("hull7", 0.86, 0.72, 0.04, 0, y, z + 0.4, 0, 0.12), box("sun7", 0.36, 0.62, 0.03, -0.21, y, z + 0.437, 0, 0.12), box("sun7", 0.36, 0.62, 0.03, 0.21, y, z + 0.437, 0, 0.12)]
  : [...tree7(-0.2, y - 0.1, z, 0.72, rng), ...tree7(0.22, y + 0.16, z, 0.58, rng), rock("leafC", 0.24, y - 0.22, z + 0.08, 0.14, 0.12, 0.1, rng, 0.2, 0)]);
const sail7: Model = joined((part, rng) => {
  if (part === "Lone") return [...roundFoot(1.2), ...twist(Z0, 1.02, 7, Q, rng)];
  const out = sailWing(part, rng);
  if (part === "Turn" || part === "Fork") return [...out, cyl("glass7", 0.7, 1.1, 0, 0, 5.1, 20), slab("hull7", round([-0.95, 0.95, -0.95, 0.95], 0.4), 6.1, 6.2), ...twist(6.2, 0.86, part === "Turn" ? 4 : 2, part === "Turn" ? Q * 0.8 : Q * 0.4, rng, 2)];
  return [...out, ...skyRoof(part === "End" ? [0, 1] : [-1, 0, 1], 5.7, rng)];
});

export const HOMES7: Record<string, Model> = { pod7, leaf7, sail7 };
