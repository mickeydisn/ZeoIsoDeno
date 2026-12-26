/**
 * Tools of the growing works of age 5 (kits/crafts5.ts): red brick between bands of pale stone, riveted steel painted
 * dark, zinc and glass over it, machines in yellow, teal and signal red. The walls, windows and chimneys are those of
 * age 4 in these colours (`dressed`), what is new is here: saw-tooth roofs, steel frames, gantries, wheels, pipes,
 * belts, rails. Each trade keeps the roof colour of its single building. Models as in researchTools.ts. Pure.
 */
import { block, type Block, CRAFTS4_PALETTE } from "./crafts4Tools.ts";
import { beam, box, cyl, type Model, moved, type Primitive, Q, rock, rod, type Rng, sheet, spun, turned, type Vec3 } from "./homesTools.ts";

export { beam, box, cyl, moved, Q, rock, rod, sheet, spun, turned };
export { cone, door, dress, embers, flags, legs, neck, onSide, patch, quad, stack, steam, win } from "./crafts4Tools.ts";
export type { Model, Primitive, Rng, Vec3 };

export const CRAFTS5_PALETTE: Record<string, string> = {
  ...CRAFTS4_PALETTE,
  red5: "#b4553c", red5B: "#a14932", red5C: "#c4684c", red5D: "#64291f", cem: "#e6dcc6", cemB: "#cdc1a8", base5: "#66666c", base5B: "#7b7b80",
  zinc5: "#8197a6", zinc5B: "#758b9a", zinc5C: "#90a6b4", zinc5D: "#465561", sky5: "#bfe5ee", sky5B: "#a3d3e0", pane5: "#4b6b7b",
  steel5: "#37414b", steel5B: "#53616d", steel5C: "#8494a0", steel5D: "#262d35",
  // the roofs of the trades, as on their single buildings
  ora5: "#d9803c", ora5B: "#c46d2e", vio5: "#837aa3", vio5B: "#756c95", lag5: "#5f95a8", lag5B: "#538698", azu5: "#5b8fd0", azu5B: "#4c7dbc", och5: "#dba637", och5B: "#c4902b", gre5: "#5fa04e", gre5B: "#4d8840",
  yel5: "#efb42f", yel5B: "#cb8f22", sig5: "#d5432f", sig5B: "#ad3224", teal5: "#2f9b94", teal5B: "#247d78", teal5C: "#53b9b0", brass5: "#e0b24e", brass5B: "#b98a32", blue5: "#3d78b8", blue5B: "#2f5f95",
  crate5: "#c08a4e", crate5B: "#a87440", crate5D: "#6b4526", tar5: "#4a4a50", gro5: "#77747a", gro5B: "#6a676d", gro5C: "#87848a", gro5D: "#545158",
};

/** The colours of age 4 -> those of age 5: a model drawn with the tools of age 4 is dressed anew by `dressed`. */
const NEW: Record<string, string> = {
  clinker: "red5", clinkerB: "red5B", clinkerC: "red5C", clinkerD: "red5D", ochreS: "cem", ochreSB: "cemB", basalt: "base5", basaltB: "base5B",
  verd: "zinc5", verdB: "zinc5B", verdC: "zinc5C", verdD: "zinc5D", patina: "zinc5", patinaB: "zinc5B", patinaC: "zinc5C", skyG: "sky5", skyGB: "sky5B", pane4: "pane5",
  timberD: "steel5", iron4: "steel5", iron4B: "steel5B", bar: "steel5D", way: "gro5", wayB: "gro5B", wayC: "gro5C", wayD: "gro5D",
};
const recolour = (p: Primitive): Primitive => { const [r, tone] = p.role.split("^"); return NEW[r] ? { ...p, role: tone === undefined ? NEW[r] : `${NEW[r]}^${tone}` } : p; };
export const dressed = (m: Model): Model => ({ ...m, parts: Object.fromEntries(Object.entries(m.parts).map(([k, draw]) => [k, (g: Rng) => draw(g).map(recolour)])) });
/** A model that grows alone: one drawing, in the colours of age 5. */
export const one = (w: number, d: number, draw: (rng: Rng) => Primitive[]): Model => dressed({ w, d, parts: { Lone: draw } });

/** A building under two slopes in the colour `tint`, with a band of glass along the ridge. `block` of age 4. */
export const gabled = (b: Block, tint = "zinc5"): Primitive[] => block({ tiles: [tint, `${tint}B`, tint, "sky5", "sky5B"], ...b });

// ---------- roofs ----------
/** A saw-tooth roof over x0..x1, y0..y1 at z: each tooth its glass toward -y, its slope in `tint` behind with a long skylight. */
export function sawtooth(x0: number, x1: number, y0: number, y1: number, z: number, rise = 0.62, n = Math.round(y1 - y0), tint = "zinc5", wall = "red5"): Primitive[] {
  const d = (y1 - y0) / n, w = x1 - x0, m = (x0 + x1) / 2, lean = 0.16, out: Primitive[] = [], k = rise / (d - lean);
  for (let i = 0; i < n; i++) {
    const a = y0 + i * d, b = a + d, r = a + lean, on = (y: number) => z + rise * (1 - (y - r) / (d - lean));
    out.push({ shape: "hull", role: wall, planes: [[0, 0, -1, -z], [-1, 0, 0, -x0], [1, 0, 0, x1], [0, -rise, lean, -rise * a + lean * z], [0, k, 1, z + k * b]] });
    const face = (role: string, u0: number, u1: number, v0: number, v1: number, up: number) => { const s = sheet(role, [[u0, v0, on(v0) + up], [u1, v0, on(v0) + up], [u1, v1, on(v1) + up], [u0, v1, on(v1) + up]], 0.03); if (s) out.push(s); };
    face(tint, x0 - 0.05, x1 + 0.05, r, b, 0.03);
    for (let u = x0 + 0.24; u < x1 - 0.1; u += 0.3) face(`${tint}B`, u - 0.012, u + 0.012, r + 0.02, b, 0.05);
    face("steel5", x0 + 0.22, x1 - 0.22, r + (b - r) * 0.14, r + (b - r) * 0.6, 0.055), face("sky5B", x0 + 0.27, x1 - 0.27, r + (b - r) * 0.18, r + (b - r) * 0.56, 0.065);
    for (let u = x0 + 0.62; u < x1 - 0.4; u += 0.36) face("steel5", u - 0.014, u + 0.014, r + (b - r) * 0.16, r + (b - r) * 0.58, 0.075);
    // the tall glass, its bars
    const glass = (role: string, u0: number, u1: number, t0: number, t1: number, o: number) => { const s = sheet(role, [[u0, a + lean * t0 - o, z + rise * t0], [u1, a + lean * t0 - o, z + rise * t0], [u1, a + lean * t1 - o, z + rise * t1], [u0, a + lean * t1 - o, z + rise * t1]], 0.03); if (s) out.push(s); };
    glass("steel5", x0 + 0.06, x1 - 0.06, 0.06, 0.97, 0.012), glass(i % 2 ? "sky5B" : "sky5", x0 + 0.11, x1 - 0.11, 0.14, 0.9, 0.025);
    const bars = Math.round(w / 0.34);
    for (let j = 1; j < bars; j++) { const u = x0 + 0.1 + ((w - 0.2) * j) / bars; glass("steel5", u - 0.014, u + 0.014, 0.1, 0.94, 0.036); }
    glass("steel5", x0 + 0.1, x1 - 0.1, 0.49, 0.54, 0.036);
    // copings of stone on both sides, the ridge
    for (const x of [x0, x1]) out.push(beam("cem", [x, r, z + rise + 0.02], [x, b, z + 0.03], 0.07), beam("cem", [x, a, z + 0.02], [x, r, z + rise + 0.02], 0.07));
    out.push(box("zinc5D", w + 0.12, 0.09, 0.06, m, r, z + rise));
  }
  return out;
}
/** A lantern of iron and glass: a low box of panes under a pyramid, its finial. */
export function lantern(x: number, y: number, z: number, a: number, h: number, rise: number): Primitive[] {
  const out: Primitive[] = [box("steel5", a + 0.1, a + 0.1, 0.08, x, y, z), box("lit4", a - 0.06, a - 0.06, h, x, y, z + 0.06), box("steel5", a + 0.14, a + 0.14, 0.06, x, y, z + h + 0.04)], n = Math.round(a / 0.26);
  for (let s = 0; s < 4; s++) out.push(...moved(turned([box("sky5", a - 0.05, 0.03, h - 0.06, 0, -a / 2 + 0.02, 0.1), ...Array.from({ length: n + 1 }, (_, i) => box("steel5", 0.035, 0.05, h, -a / 2 + (i * a) / n, -a / 2, 0.06))], s * Q), x, y, z));
  out.push(...spun([[(a / 2 + 0.08) * Math.SQRT2, z + h + 0.09], [0.12, z + h + rise]], 4, (i) => i % 2 ? "sky5" : "sky5B", x, y, Q / 2));
  for (let s = 0; s < 4; s++) { const [c, d] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][s], e = a / 2 + 0.08, [p, q] = [[0, -1], [1, 0], [0, 1], [-1, 0]][s]; out.push(beam("steel5", [x + c * e, y + d * e, z + h + 0.1], [x + c * 0.08, y + d * 0.08, z + h + rise + 0.01], 0.05), ...[-0.33, 0, 0.33].map((t) => beam("steel5", [x + (p ? p * e : t * e * 2), y + (p ? t * e * 2 : q * e), z + h + 0.1], [x + p * 0.1, y + q * 0.1, z + h + rise], 0.028))); }
  return [...out, box("steel5", 0.26, 0.26, 0.1, x, y, z + h + rise - 0.03), rod([x, y, z + h + rise], [x, y, z + h + rise + 0.34], 0.03, 0.012, "steel5", 6), rock("brass5", x, y, z + h + rise + 0.2, 0.055, 0.055, 0.055, () => 0.5, 0, 1)];
}
/** A turning ventilator on a roof. */
export const vent = (x: number, y: number, z: number, k = 1): Primitive[] => [cyl("steel5B", 0.09 * k, 0.2 * k, x, y, z, 8), ...spun([[0.13 * k, z + 0.18 * k], [0.16 * k, z + 0.27 * k], [0.1 * k, z + 0.36 * k], [0.01, z + 0.4 * k]], 10, (i) => i % 2 ? "steel5C" : "zinc5D", x, y)];

// ---------- walls ----------
/** The wide window of a works: a low arch of stone, a grid of iron. Along N, its wall at y = 0. */
export function bay(x: number, z: number, w: number, h: number, fill = "pane5"): Primitive[] {
  const rise = Math.min(0.14, h * 0.2), face = (role: string, g: number, o: number) => sheet(role, [[x - w / 2 - g, -o, z], [x + w / 2 + g, -o, z], [x + w / 2 + g, -o, z + h + g * 0.5], [x + w * 0.24, -o, z + h + rise + g * 0.6 - 0.03], [x - w * 0.24, -o, z + h + rise + g * 0.6 - 0.03], [x - w / 2 - g, -o, z + h + g * 0.5]], 0.02);
  const n = Math.max(2, Math.round(w / 0.17)), m = Math.max(2, Math.round(h / 0.24)), out = [face("cem", 0.05, 0.022), face(fill, 0, 0.036)].filter((p): p is Primitive => !!p);
  for (let i = 1; i < n; i++) out.push(box("steel5D", 0.018, 0.03, h + (Math.abs(i / n - 0.5) < 0.24 ? rise - 0.04 : 0), x - w / 2 + (w * i) / n, -0.036, z));
  for (let i = 1; i <= m; i++) out.push(box("steel5D", w * 0.98, 0.03, 0.018, x, -0.036, z + (h * i) / (m + 0.3)));
  return [...out, box("cemB", w + 0.16, 0.12, 0.05, x, -0.02, z - 0.05)];
}
/** A sliding door of steel under its rail and its lamp. */
export const gateDoor = (x: number, w: number, h: number, role = "teal5"): Primitive[] => [
  box("cem", w + 0.16, 0.05, h + 0.1, x, 0, 0), box(role, w, 0.06, h, x, -0.015, 0), box("steel5D", 0.02, 0.07, h, x, -0.018, 0), ...[-1, 1].flatMap((s) => [beam(`${role}B`, [x + s * 0.03, -0.05, 0.06], [x + s * (w / 2 - 0.03), -0.05, h - 0.06], 0.03), box(`${role}B`, w / 2 - 0.02, 0.07, 0.04, x + (s * w) / 4, -0.018, h * 0.5)]),
  box("steel5", w + 0.34, 0.1, 0.05, x + 0.06, -0.02, h + 0.02), rod([x, 0, h + 0.3], [x, -0.2, h + 0.3], 0.014, 0.014, "steel5", 5), cyl("steel5", 0.09, 0.06, x, -0.2, h + 0.24, 8, 0.03), rock("lit4", x, -0.2, h + 0.23, 0.05, 0.05, 0.04, () => 0.5, 0, 1), box("base5B", w + 0.24, 0.22, 0.04, x, -0.09, 0),
];
/** The dress of a works wall `w` wide, `h` high: a foot of stone, piers with their caps, a cornice of teeth. */
export function pilasters(w: number, h: number, piers: number[] = []): Primitive[] {
  const n = Math.max(2, Math.round(w / 0.2));
  return [
    box("base5", w + 0.06, 0.09, 0.2, 0, 0, 0), box("cemB", w + 0.05, 0.07, 0.035, 0, 0, 0.2), box("cem", w + 0.08, 0.12, 0.08, 0, 0, h - 0.08), box("red5D", w + 0.02, 0.05, 0.05, 0, 0, h - 0.18),
    ...Array.from({ length: n }, (_, i) => box("cemB", 0.07, 0.09, 0.07, -w / 2 + ((i + 0.5) * w) / n, 0, h - 0.15)),
    ...[-w / 2 + 0.06, w / 2 - 0.06, ...piers].flatMap((x) => [box("red5B", 0.15, 0.1, h - 0.1, x, -0.01, 0.02), box("cem", 0.19, 0.13, 0.06, x, -0.01, h * 0.66), box("base5", 0.19, 0.13, 0.22, x, -0.01, 0)]),
  ];
}
/** A board with its letters, as bars of light paint; along N. */
export const board = (x: number, z: number, w: number, h = 0.2, role = "steel5", ink = "cem"): Primitive[] => [box(role, w, 0.05, h, x, -0.05, z), box(ink, w - 0.04, 0.015, 0.018, x, -0.08, z + h - 0.035), box(ink, w - 0.04, 0.015, 0.018, x, -0.08, z + 0.017), ...Array.from({ length: Math.floor((w - 0.12) / 0.085) }, (_, i) => box(ink, i % 4 === 2 ? 0.025 : 0.055, 0.015, h * 0.42, x - w / 2 + 0.1 + i * 0.085, -0.08, z + h * 0.29))];

// ---------- steel and machines ----------
/** A lattice girder from a to b (level or not), `h` high. */
export function girder(role: string, a: Vec3, b: Vec3, h = 0.16, w = 0.045): Primitive[] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(l / (h * 1.1))), at = (t: number, up: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + up];
  return [beam(role, at(0, 0), at(1, 0), w), beam(role, at(0, h), at(1, h), w), ...Array.from({ length: n }, (_, i) => beam(role, at(i / n, i % 2 ? h : 0), at((i + 1) / n, i % 2 ? 0 : h), w * 0.6))];
}
/** A gantry over y0..y1 at x (its beam along y), height z: two legs each side, a trolley and its hook at `t`. */
export function gantry(x: number, y0: number, y1: number, z: number, t = 0.5, drop = 0.4, role = "yel5"): Primitive[] {
  const y = y0 + (y1 - y0) * t, out: Primitive[] = [box(role, 0.13, y1 - y0 + 0.24, 0.13, x, (y0 + y1) / 2, z), box(`${role}B`, 0.17, y1 - y0 + 0.24, 0.03, x, (y0 + y1) / 2, z + 0.13)];
  for (const e of [y0, y1]) out.push(...[-0.24, 0.24].flatMap((d) => [beam(role, [x + d, e, 0.03], [x + d * 0.2, e, z + 0.02], 0.06), box("steel5", 0.14, 0.12, 0.05, x + d, e, 0)]), box(role, 0.32, 0.05, 0.05, x, e, z * 0.42));
  return [...out, box("steel5", 0.24, 0.24, 0.12, x, y, z - 0.07), rod([x, y, z - 0.06], [x, y, z - drop], 0.014, 0.014, "steel5D", 5), rod([x - 0.05, y, z - drop], [x + 0.05, y, z - drop], 0.045, 0.045, "sig5", 8)];
}
/** A spoked wheel about `at` (axis along `axis`), its rim `w` wide; `teeth`: a gear. */
export function flywheel(at: Vec3, r: number, w: number, axis: "x" | "y", rim = "steel5B", spoke = "sig5", spokes = 6, teeth = 0): Primitive[] {
  const n = 18, out: Primitive[] = [], p = (a: number, k: number, d: number): Vec3 => axis === "x" ? [at[0] + d, at[1] + Math.cos(a) * k, at[2] + Math.sin(a) * k] : [at[0] + Math.cos(a) * k, at[1] + d, at[2] + Math.sin(a) * k];
  // each face drawn from both sides: a thin ring is seen from either
  const face = (role: string, l: Vec3[]) => { for (const s of [sheet(role, l, 0.02), sheet(role, [...l].reverse(), 0.02)]) if (s) out.push(s); };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    for (const d of [-w / 2, w / 2]) face(rim, [p(a, r * 0.8, d), p(a, r, d), p(b, r, d), p(b, r * 0.8, d)]);
    face(`${rim}^0.25`, [p(a, r, -w / 2), p(b, r, -w / 2), p(b, r, w / 2), p(a, r, w / 2)]), face(`${rim}^-0.3`, [p(a, r * 0.8, w / 2), p(b, r * 0.8, w / 2), p(b, r * 0.8, -w / 2), p(a, r * 0.8, -w / 2)]);
  }
  for (let i = 0; i < spokes; i++) out.push(beam(spoke, p((i / spokes) * Math.PI * 2, 0, 0), p((i / spokes) * Math.PI * 2, r * 0.86, 0), Math.max(0.035, r * 0.09)));
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * Math.PI * 2; out.push(beam(rim, p(a, r * 0.97, 0), p(a, r * 1.13, 0), Math.min(w, (r * 2.4) / teeth))); }
  return [...out, rod(p(0, 0, -w * 0.8), p(0, 0, w * 0.8), r * 0.17, r * 0.17, "brass5", 10)];
}
/** A pipe through these points, a flange at each end of each length. */
export const pipes = (pts: Vec3[], r: number, role = "teal5", ring = "brass5", sides = 10): Primitive[] => pts.flatMap((p, i) => {
  if (!i) return [];
  const a = pts[i - 1], l = Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]), q = (s: number): Vec3 => [a[0] + (p[0] - a[0]) * s, a[1] + (p[1] - a[1]) * s, a[2] + (p[2] - a[2]) * s];
  return [rod(a, p, r, r, role, sides), ...(i < pts.length - 1 ? [rock(role, p[0], p[1], p[2], r * 1.12, r * 1.12, r * 1.12, () => 0.5, 0, 1)] : []), ...[0.12, 0.88].map((t) => rod(q(t), q(t + 0.05 / l), r * 1.35, r * 1.35, ring, sides))];
});
/** A riveted drum lying along x or y: its hoops, its two ends. */
export function drum(at: Vec3, l: number, r: number, axis: "x" | "y", role = "steel5B", hoop = "steel5", end = "steel5C", hoops = 4): Primitive[] {
  const p = (d: number): Vec3 => axis === "x" ? [at[0] + d, at[1], at[2]] : [at[0], at[1] + d, at[2]];
  return [rod(p(-l / 2), p(l / 2), r, r, role, 14), ...[-1, 1].map((s) => rod(p((s * l) / 2), p(s * (l / 2 + r * 0.16)), r * 0.93, r * 0.55, end, 14)), ...Array.from({ length: hoops }, (_, i) => { const d = -l / 2 + 0.03 + (i * (l - 0.1)) / (hoops - 1); return rod(p(d), p(d + 0.05), r * 1.05, r * 1.05, hoop, 14); })];
}
/** Rails from a0 to a1 along x (`along` "y": along y) at b, their sleepers. */
export function rails(a0: number, a1: number, b: number, along: "x" | "y" = "x", z = 0): Primitive[] {
  const l = a1 - a0, m = (a0 + a1) / 2, put = (role: string, la: number, lb: number, h: number, a: number, c: number, up: number) => along === "x" ? box(role, la, lb, h, a, c, up) : box(role, lb, la, h, c, a, up);
  return [...Array.from({ length: Math.round(l / 0.22) }, (_, i) => put("crate5D", 0.09, 0.52, 0.02, a0 + 0.11 + i * 0.22, b, z + 0.006)), ...[-0.16, 0.16].map((d) => put("steel5C", l, 0.035, 0.05, m, b + d, z + 0.02))];
}
/** A flat wagon on such rails, its body `role`, along x. */
export const wagon = (x: number, y: number, role = "sig5", l = 0.8): Primitive[] => [box("steel5", l, 0.4, 0.06, x, y, 0.17), box(role, l - 0.04, 0.4, 0.17, x, y, 0.23), box(`${role}^-0.25`, l, 0.43, 0.035, x, y, 0.38), ...[-l * 0.3, l * 0.3].flatMap((a) => [-0.17, 0.17].map((b) => rod([x + a, y + b - 0.025, 0.13], [x + a, y + b + 0.025, 0.13], 0.085, 0.085, "steel5D", 10)))];
/** A belt on its rollers from a to b. */
export function belt(a: Vec3, b: Vec3, w = 0.26): Primitive[] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.round(l / 0.32), u: [number, number] = [-(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2], at = (t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], out: Primitive[] = [beam("tar5", [a[0], a[1], a[2] - w / 2 + 0.03], [b[0], b[1], b[2] - w / 2 + 0.03], w * 0.96)];
  for (const s of [-1, 1]) out.push(beam("yel5", [a[0] + s * u[0], a[1] + s * u[1], a[2]], [b[0] + s * u[0], b[1] + s * u[1], b[2]], 0.05));
  for (let i = 0; i <= n; i += 2) { const p = at(i / n); out.push(...[-1, 1].map((s) => rod([p[0] + s * u[0], p[1] + s * u[1], 0], [p[0] + s * u[0], p[1] + s * u[1], p[2]], 0.022, 0.022, "steel5", 5))); }
  return out;
}
/** A crate of planks with its bands. */
export const crate = (x: number, y: number, z: number, a: number, h = a * 0.8, turn = 0, role = "crate5"): Primitive[] => [box(role, a, a, h, x, y, z, turn), ...[0.06, 0.5, 0.94].map((t) => box("crate5D", a + 0.015, a + 0.015, 0.022, x, y, z + h * t - 0.011, turn)), box("crate5B", a * 0.18, a + 0.03, h, x, y, z, turn), box("crate5B", a + 0.03, a * 0.18, h, x, y, z, turn)];
/** The passage from the back of a trade `d` tiles deep (its wall at y) into the hall behind it: brick, a lit window, glass over it. */
export function neck5(x: number, y: number, d: number): Primitive[] {
  const to = d / 2 + 0.42, l = to - y, m = (y + to) / 2;
  return [box("red5B", 0.7, l, 0.78, x, m, 0), box("base5", 0.76, l, 0.14, x, m, 0), box("lit4", 0.72, Math.min(0.3, l * 0.5), 0.3, x, y + l * 0.35, 0.3), box("steel5", 0.8, l, 0.05, x, m, 0.78), ...[-1, 1].flatMap((s) => { const p = sheet("sky5", s > 0 ? [[x + 0.38, y, 0.82], [x + 0.38, to, 0.82], [x, to, 1.06], [x, y, 1.06]] : [[x - 0.38, to, 0.82], [x - 0.38, y, 0.82], [x, y, 1.06], [x, to, 1.06]], 0.03); return p ? [p] : []; }), box("steel5", 0.05, l, 0.04, x, m, 1.05)];
}
