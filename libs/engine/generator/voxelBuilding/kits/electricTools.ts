/**
 * Tools of the quarters of age 6 and of those between ages 5 and 6 (kits/quarters.ts): shells of ivory enamel on curves,
 * ribbons of turquoise glass set back in them, ribs and coils of copper, lines of light. A plan is an outline with round
 * corners, a roof a vault: no brick, no gable, no chimney. Factories of ribs and windows (works6). Models as in researchTools.ts. Pure.
 */
import { CRAFTS5_PALETTE } from "./crafts5Tools.ts";
import { beam, box, bush, cyl, flat, HOMES_PALETTE, type Model, moved, polar, type Primitive, Q, rock, rod, type Rng, sheet, slabOf, spun, TAU, turned, type Vec3 } from "./homesTools.ts";
import { JOINS } from "./researchTools.ts";

export { beam, box, bush, cyl, flat, JOINS, moved, polar, Q, rock, rod, sheet, slabOf, spun, TAU, turned };
export { belt, crate, drum, flywheel, girder, pipes } from "./crafts5Tools.ts";
export { onSide } from "./crafts4Tools.ts";
export type { Model, Primitive, Rng, Vec3 };

export const ELECTRIC_PALETTE: Record<string, string> = {
  ...HOMES_PALETTE, ...CRAFTS5_PALETTE,
  shell6: "#dcd0b8", shell6B: "#cbbea4", shell6C: "#e8dec9", shell6D: "#a99c84", glass6: "#6cc3cc", glass6B: "#4fa7b4", glass6C: "#a5e3e6", pane6: "#2c6673", lit6: "#ffdb8c", glow6: "#8ff5ee", amb6: "#ffb545",
  cop6: "#cf7a42", cop6B: "#b56433", cop6C: "#e39a63", cop6D: "#7d4424", chr6: "#bccad0", chr6B: "#94a5ad", nav6: "#2b3a52", nav6B: "#3d5070",
  // the enamels: one a trade or a front
  cor6: "#ea7253", cor6B: "#cd5a3d", min6: "#8ed0b6", min6B: "#6fb79b", ind6: "#4b559e", ind6B: "#3c4585", ind6C: "#7079c2", och6: "#e2aa3a", och6B: "#c38d29", gre6: "#4b9570", gre6B: "#3a7a5a", azu6: "#4a8fd4", azu6B: "#3873b0", red6: "#d8422f", red6B: "#ad3022", tea6: "#2aa39b", tea6B: "#1f827b", ros6: "#f0b7a4",
  slab6: "#d5cbb8", slab6B: "#c7bca7", slab6C: "#e0d7c6", slab6D: "#9d9280", wood6: "#c98f55", wood6B: "#a87240", soil6: "#6b4a35", ice6: "#d8f1f7", ice6B: "#aeddea",
};

// ---------- plans ----------
export type Plan = [number, number][];
export type Rect = [number, number, number, number];
/** A rectangle x0, x1, y0, y1 with its corners NE, SE, SW, NW rounded by `r` (0: square), grown by `g`. */
export function round([x0, x1, y0, y1]: Rect, r: number | number[], g = 0, n = 5): Plan {
  const rs = typeof r === "number" ? [r, r, r, r] : r, out: Plan = [], at = [[x1, y0, 1, 1], [x1, y1, 1, -1], [x0, y1, -1, -1], [x0, y0, -1, 1]];
  at.forEach(([x, y, sx, sy], c) => {
    const a = rs[c] ? rs[c] + g : 0, px = x + sx * g, py = y - sy * g;
    if (!a) return void out.push([px, py]);
    for (let i = 0; i <= n; i++) { const t = (c - 1) * Q + (i / n) * Q; out.push([px - sx * a + Math.cos(t) * a, py + sy * a + Math.sin(t) * a]); }
  });
  return out;
}
export const slab = (role: string, plan: Plan, z0: number, z1: number): Primitive => slabOf(role, plan, z0, z1);
/** A round plan. */
export const disc = (r: number, x = 0, y = 0, n = 20): Plan => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);

/** Half the width of a module that joins, and its half with the joint. */
export const H = 1.2, M = 1.5;
/** The runs of a module: north to south, then east to west; the corners between two free sides are round. */
export function runs(part: string, r = 0.5): { rect: Rect; r: number[]; along: "x" | "y" }[] {
  const [n, e, s, w] = JOINS[part], c = [!n && !e, !s && !e, !s && !w, !n && !w].map((o) => o ? r : 0);
  const out: { rect: Rect; r: number[]; along: "x" | "y" }[] = [{ rect: [-H, H, n ? -M : -H, s ? M : H], r: c, along: "y" }];
  if (e || w) out.push({ rect: [w ? -M : -H, e ? M : H, -H, H], r: c, along: "x" });
  return out;
}
/** The free sides of a module: `d` its turn from N, from x0 to x1 along it, the door on one. */
export const sides = (part: string): { d: number; x0: number; x1: number; door: boolean }[] => { const o = JOINS[part]; return [0, 1, 2, 3].filter((d) => !o[d]).map((d) => ({ d, x0: o[(d + 3) % 4] ? -M : -H, x1: o[(d + 1) % 4] ? M : H, door: d === (part === "Line" || part === "Fork" ? 3 : 0) })); };
/** A layer of a module: all its runs, grown by `g`. */
export const layer = (part: string, role: string, z0: number, z1: number, g = 0, r = 0.5): Primitive[] => runs(part, r).map((u) => slab(role, grown(u.rect, u.r, part, g), z0, z1));
/** Grown on its free sides only: a joint stays in its place. */
function grown([x0, x1, y0, y1]: Rect, r: number[], part: string, g: number): Plan {
  const [n, e, s, w] = JOINS[part];
  // On an open side the face sits at H: grow it only 0.2 of g, so tabs do not show in the notch.
  const at = (v: number, open: boolean, k: number) => open && Math.abs(v) === M ? v : v + k * g * (open && g > 0 && Math.abs(v) === H ? 0.2 : 1);
  return round([at(x0, w, -1), at(x1, e, 1), at(y0, n, -1), at(y1, s, 1)], r.map((a) => a ? Math.max(0.05, a + g) : 0));
}

// ---------- fronts ----------
/** Bars before a ribbon of glass along N, its face at `y`, from x0 to x1; some panes lit. */
export function ribbon(x0: number, x1: number, y: number, z: number, h: number, step = 0.3, lit = 0.34, seed = 1): Primitive[] {
  const n = Math.max(1, Math.round((x1 - x0) / step)), w = (x1 - x0) / n, out: Primitive[] = [];
  for (let i = 0; i <= n; i++) out.push(box("chr6", 0.03, 0.05, h, x0 + i * w, y, z));
  for (let i = 0; i < n; i++) if (((i * 7 + seed * 13) % 10) / 10 < lit) out.push(box("lit6", w - 0.04, 0.03, h - 0.02, x0 + (i + 0.5) * w, y + 0.005, z + 0.01));
  return out;
}
/** A round-headed door of glass in its frame of light, along N at `y`. */
export const portal = (x: number, y: number, w: number, h: number, role = "cop6", fill = "lit6"): Primitive[] => {
  const arch = (role: string, a: number, b: number, o: number) => { const pts: Vec3[] = [[x - a, y - o, 0.02], [x + a, y - o, 0.02], ...Array.from({ length: 7 }, (_, i): Vec3 => [x + Math.cos((i / 6) * Math.PI) * a, y - o, b - a + Math.sin((i / 6) * Math.PI) * a])]; return sheet(role, pts, 0.05); };
  return [arch(role, w / 2 + 0.08, h + 0.08, 0.02), arch("glow6", w / 2 + 0.03, h + 0.03, 0.035), arch(fill, w / 2, h, 0.05), box("chr6", 0.025, 0.05, h - 0.03, x, y - 0.06, 0.02), box("slab6C", w + 0.4, 0.26, 0.03, x, y - 0.1, 0)].filter((p): p is Primitive => !!p);
};
/** A line of light or of enamel round a module or a plan, `h` high. */
export const band = (part: string, role: string, z: number, h = 0.05, g = 0.02, r = 0.5): Primitive[] => layer(part, role, z, z + h, g, r);

// ---------- vaults ----------
/** What a flat outline (across, up) gives drawn out from b0 to b1 along `axis`. Convex. */
export function drawn(role: string, pts: [number, number][], axis: "x" | "y", b0: number, b1: number): Primitive {
  const ca = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length, put = (a: number, z: number, d: number): [number, number, number, number] => axis === "y" ? [a, 0, z, d] : [0, a, z, d];
  const caps: [number, number, number, number][] = axis === "y" ? [[0, -1, 0, -b0], [0, 1, 0, b1]] : [[-1, 0, 0, -b0], [1, 0, 0, b1]];
  return { shape: "hull", role, planes: [...caps, ...pts.flatMap((p, i) => {
    const q = pts[(i + 1) % pts.length], n = [q[1] - p[1], p[0] - q[0]], l = Math.hypot(n[0], n[1]);
    if (l < 1e-6) return [];
    const s = (n[0] * (ca - p[0]) + n[1] * (cz - p[1]) > 0 ? -1 : 1) / l;
    return [put(n[0] * s, n[1] * s, (n[0] * p[0] + n[1] * p[1]) * s)];
  })] };
}
/** The curve of a shell `half` wide at its foot `z`, `rise` high: from one foot to the other, in `n` straight parts. */
export const curve = (half: number, z: number, rise: number, n = 12, c = 0): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const t = -1 + (2 * i) / n, a = Math.sin(t * Q); return [c + a * half, z + rise * (1 - Math.abs(a) ** 2.3)]; });
export interface Vault { half: number; z: number; rise: number; b0: number; b1: number; axis: "x" | "y"; c?: number; role?: string; rib?: string; ribs?: number; glass?: boolean; stripe?: string }
/** A shell over b0..b1 along `axis`, its middle at `c`: its panels, its ribs, a long eye of glass along the top. */
export function vault({ half, z, rise, b0, b1, axis, c = 0, role = "shell6", rib = "cop6", ribs = 3, glass = true, stripe }: Vault): Primitive[] {
  const k = curve(half, z, rise, 12, c), out: Primitive[] = [drawn(role, k, axis, b0, b1)], p = (a: number, b: number, up: number): Vec3 => axis === "y" ? [a, b, up] : [b, a, up];
  for (let i = 0; i < ribs; i++) { const b = ribs === 1 ? (b0 + b1) / 2 : b0 + 0.04 + ((b1 - b0 - 0.08) * i) / (ribs - 1); out.push(drawn(rib, curve(half + 0.05, z - 0.02, rise + 0.07, 12, c), axis, b - 0.04, b + 0.04)); }
  // the joints of its panels, a stripe of enamel along each foot
  for (let i = 0; i < 2 * (ribs - 1); i++) { const b = b0 + 0.04 + ((b1 - b0 - 0.08) * (i + 0.5)) / (2 * (ribs - 1)); out.push(drawn("shell6D", curve(half + 0.008, z, rise + 0.008, 12, c), axis, b - 0.01, b + 0.01)); }
  if (stripe) out.push(drawn(stripe, k.filter((_, i) => i < 2 || i > 10).map(([a, u]): [number, number] => [a + Math.sign(a - c) * 0.012, u]), axis, b0, b1), drawn("shell6C", k.filter((_, i) => i < 3 || i > 9).map(([a, u]): [number, number] => [a + Math.sign(a - c) * 0.004, u]), axis, b0, b1));
  if (glass) for (const i of [4, 5, 6, 7]) for (const [r, m, g] of [["chr6", 0.1, 0.012], [i % 2 ? "glass6" : "glass6C", 0.16, 0.024]] as const) {
    const [a, q] = [k[i], k[i + 1]], s = sheet(r, (axis === "y" ? [p(a[0], b0 + m, a[1] + g), p(q[0], b0 + m, q[1] + g), p(q[0], b1 - m, q[1] + g), p(a[0], b1 - m, a[1] + g)] : [p(a[0], b1 - m, a[1] + g), p(q[0], b1 - m, q[1] + g), p(q[0], b0 + m, q[1] + g), p(a[0], b0 + m, a[1] + g)]), 0.02);
    if (s) out.push(s);
  }
  return out;
}
/** The end of a shell, along N at `y`: a fan of glass under its arch, its rays, its line of light. */
export function fan(half: number, z: number, rise: number, y: number, role = "glass6", c = 0, rays = 7): Primitive[] {
  const at = (h: number, r: number, o: number) => curve(h, z, r, 12, c).map(([a, u]): Vec3 => [a, y - o, u]), out: Primitive[] = [];
  // each face drawn from its middle, so that its thickness goes in
  for (const [l, h, r, o] of [["glow6", half - 0.1, rise - 0.08, 0.012], [role, half - 0.15, rise - 0.13, 0.026]] as const) { const s = sheet(l, at(h, r, o), 0.03); if (s) out.push(s); }
  const e = at(half - 0.15, rise - 0.13, 0.05);
  for (let i = 1; i < rays; i++) { const q = e[Math.round((i * 12) / rays)]; out.push(beam("chr6", [c + (q[0] - c) * 0.24, y - 0.05, z + 0.02], q, 0.045)); }
  const m = at((half - 0.15) * 0.62, (rise - 0.13) * 0.62, 0.045), s = at((half - 0.15) * 0.26, (rise - 0.13) * 0.3, 0.05);
  for (let i = 0; i < 12; i++) out.push(beam("chr6", m[i], m[i + 1], 0.045));
  const eye = sheet("lit6", s, 0.03); if (eye) out.push(eye);
  return [...out, box("shell6C", 2 * half - 0.1, 0.07, 0.06, c, y - 0.02, z - 0.05)];
}
/** A dome of glass or enamel on its ring: ribs, a light at its top. */
export function dome(x: number, y: number, z: number, r: number, rise: number, roles = ["glass6", "glass6C"], rib = "chr6", n = 16): Primitive[] {
  const k = [0, 0.3, 0.55, 0.78, 0.93, 1].map((t): [number, number] => [r * Math.cos(t * Q), z + rise * Math.sin(t * Q)]), out = spun(k.map(([a, u], i) => i === 5 ? [0, u] : [a, u]), n, (i) => roles[i % roles.length], x, y);
  for (let i = 0; i < n; i += 2) { const a = (i / n) * TAU; for (let j = 0; j < 5; j++) out.push(beam(rib, [x + Math.cos(a) * k[j][0] * 1.01, y + Math.sin(a) * k[j][0] * 1.01, k[j][1] + 0.01], [x + Math.cos(a) * k[j + 1][0] * 1.01, y + Math.sin(a) * k[j + 1][0] * 1.01, k[j + 1][1] + 0.01], 0.03)); }
  return [...out, cyl(rib, r + 0.05, 0.07, x, y, z - 0.04, n), cyl(rib, 0.09, 0.07, x, y, z + rise - 0.02, 8), rock("glow6", x, y, z + rise + 0.09, 0.07, 0.07, 0.07, () => 0.5, 0, 1)];
}

// ---------- electric things ----------
/** A coil of copper about an upright axis, on its foot: rings of wire between two flanges. */
export function coil(x: number, y: number, z: number, r: number, h: number, role = "cop6", rings = Math.round(h / 0.09)): Primitive[] {
  const out: Primitive[] = [cyl("nav6", r * 1.18, 0.05, x, y, z, 14), cyl("nav6", r * 1.18, 0.05, x, y, z + h - 0.05, 14)], d = (h - 0.12) / rings;
  for (let i = 0; i < rings; i++) out.push(...spun([[r * 0.86, z + 0.06 + i * d], [r, z + 0.06 + (i + 0.5) * d], [r * 0.86, z + 0.06 + (i + 1) * d]], 14, () => i % 2 ? role : `${role}B`, x, y));
  return out;
}
/** An insulator: its plates of white glass, a ball of light or metal on it. */
export const insulator = (x: number, y: number, z: number, k = 1, top = "chr6"): Primitive[] => [cyl("nav6", 0.07 * k, 0.05 * k, x, y, z, 8), ...[0, 1, 2].flatMap((i) => spun([[0.045 * k, z + (0.05 + i * 0.09) * k], [0.11 * k, z + (0.08 + i * 0.09) * k], [0.045 * k, z + (0.13 + i * 0.09) * k]], 10, () => i % 2 ? "shell6B" : "shell6C", x, y)), rock(top, x, y, z + 0.37 * k, 0.06 * k, 0.06 * k, 0.06 * k, () => 0.5, 0, 1)];
/** A cable that hangs from a to b. */
export const cable = (a: Vec3, b: Vec3, sag = 0.15, role = "nav6", r = 0.014, n = 6): Primitive[] => Array.from({ length: n }, (_, i) => { const at = (t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)]; return rod(at(i / n), at((i + 1) / n), r, r, role, 4); });
/** A lamp of the electric city: a bent stem, a disc of light under its cap. */
export const lamp = (x: number, y: number, h = 1.2, dx = 0.24, role = "chr6"): Primitive[] => [cyl("shell6B", 0.1, 0.07, x, y, 0, 10), rod([x, y, 0.05], [x, y, h], 0.032, 0.026, role, 7), rod([x, y, h - 0.01], [x + dx, y, h + 0.09], 0.024, 0.02, role, 6), cyl(role, 0.14, 0.04, x + dx, y, h + 0.07, 12, 0.05), cyl("lit6", 0.11, 0.03, x + dx, y, h + 0.04, 12)];
/** A planter of ivory, round, with its shrub or its flowers. */
export const planter = (x: number, y: number, z: number, r: number, rng: Rng, flower = "rose"): Primitive[] => [cyl("shell6B", r * 0.8, r * 0.8, x, y, z, 12, r), cyl("soil6", r * 0.86, 0.02, x, y, z + r * 0.78, 12), rock("leaf", x, y, z + r * 1.2, r * 0.85, r * 0.85, r * 0.75, rng, 0.2, 0), rock("leafC", x - r * 0.3, y - r * 0.3, z + r * 1.4, r * 0.45, r * 0.45, r * 0.45, rng, 0.2, 0), ...[0, 1, 2].map((i) => rock(flower, x + Math.cos(i * 2.1 + 3.4) * r * 0.6, y + Math.sin(i * 2.1 + 3.4) * r * 0.6, z + r * 1.6, r * 0.16, r * 0.16, r * 0.16, rng, 0, 0))];
/** Low green along N from x0 to x1 at y, on a floor at z: what grows on a terrace. */
export const hedge = (x0: number, x1: number, y: number, z: number, rng: Rng, k = 0.12): Primitive[] => Array.from({ length: Math.max(2, Math.round((x1 - x0) / (k * 1.3))) }, (_, i, a: unknown[] = Array.from({ length: Math.max(2, Math.round((x1 - x0) / (k * 1.3))) })) => rock(["leaf", "leafC", "leafB"][i % 3], x0 + ((i + 0.5) * (x1 - x0)) / a.length, y, z + k * 0.6, k * (0.8 + rng() * 0.4), k * 0.8, k * (0.7 + rng() * 0.6), rng, 0.2, 0));
/** The passage from the back of a trade `d` tiles deep (its wall at y) into the hall behind it: a tube of glass on ivory. */
export function neck6(x: number, y: number, d: number, role = "cop6"): Primitive[] {
  const to = d / 2 + 0.42, l = to - y, out = [drawn("shell6", [[x - 0.36, 0], [x + 0.36, 0], [x + 0.36, 0.42], [x - 0.36, 0.42]], "y", y, to), drawn("glass6", [[x + 0.33, 0.42], ...curve(0.33, 0.42, 0.42, 8, x)], "y", y, to)];
  for (let i = 0; i < 3; i++) out.push(drawn(i === 1 ? "glow6" : role, curve(0.37, 0.4, 0.48, 8, x), "y", y + (l * (i + 0.5)) / 3 - 0.03, y + (l * (i + 0.5)) / 3 + 0.03));
  return out;
}
/** A slab of ground under a trade: pale, round, a line of light set in it. */
export const apron = (rect: Rect, r = 0.6, role = "slab6", line = "glow6"): Primitive[] => [slab("slab6D", round(rect, r), 0, 0.012), slab(line, round(rect, r, -0.1), 0, 0.02), slab(role, round(rect, r, -0.135), 0, 0.028)];
export const one = (w: number, d: number, draw: (rng: Rng) => Primitive[]): Model => ({ w, d, parts: { Lone: draw } });
/** A module that joins its neighbours: one drawing for each of its shapes. */
export const joined = (draw: (part: string, rng: Rng) => Primitive[]): Model => ({ w: 3, d: 3, parts: Object.fromEntries(Object.keys(JOINS).map((p) => [p, (g: Rng) => draw(p, g)])) });

// ---------- the houses of the trades ----------
export interface Shell { x?: number; y?: number; w: number; d: number; wall?: number; rise?: number; axis?: "x" | "y"; role?: string; stripe?: string; rib?: string; glass?: boolean; doors?: number[]; ribs?: number }
/** A house under a shell, `w` by `d` tiles with its middle at x, y: ribbons of glass on every side, a fan at both ends; `doors`: the sides (0 N, 1 E, 2 S, 3 W) that have one. */
export function shellHouse({ x = 0, y = 0, w, d, wall = 0.62, rise = 0.95, axis = "x", role = "shell6", stripe = "tea6", rib = "cop6", glass = true, doors = [0], ribs = 3 }: Shell): Primitive[] {
  const r: Rect = [-w / 2, w / 2, -d / 2, d / 2], out: Primitive[] = [slab("slab6D", round(r, 0, 0.03), 0, 0.09), slab("shell6B", round(r, 0), 0.09, 0.24), slab("glass6B", round(r, 0, -0.05), 0.24, wall - 0.12), slab("shell6C", round(r, 0, 0.02), wall - 0.12, wall)];
  const half = (axis === "x" ? d : w) / 2, b = (axis === "x" ? w : d) / 2;
  out.push(...vault({ half, z: wall, rise, b0: -b - 0.05, b1: b + 0.05, axis, role, rib, stripe, glass, ribs }));
  for (let s = 0; s < 4; s++) {
    const end = (axis === "x") === (s % 2 === 1), long = (s % 2 ? d : w) / 2, off = (s % 2 ? w : d) / 2, at: Primitive[] = ribbon(-long + 0.05, long - 0.05, -off + 0.04, 0.24, wall - 0.36, 0.28, 0.4, s + 2);
    if (end) at.push(...fan(half, wall, rise, -off - 0.08));
    if (doors.includes(s)) at.push(...portal(0, -off - (end ? 0.09 : 0), 0.46, end ? 0.74 : wall - 0.08, rib));
    out.push(...turned(at, s * Q));
  }
  return moved(out, x, y);
}
/** A round house of `floors` with ribbons of glass, its bands in `role`, under a dome (or `lid`: a flat disc with its edge). */
export function roundHouse(x: number, y: number, r: number, floors: number, role = "tea6", lid = false, F = 0.62): Primitive[] {
  const out: Primitive[] = [slab("slab6D", disc(r + 0.08, x, y), 0, 0.06)];
  for (let f = 0; f < floors; f++) {
    const z = 0.06 + f * F;
    out.push(slab(f % 2 ? "shell6" : role, disc(r, x, y), z, z + 0.14), slab(f % 2 ? "glass6" : "glass6B", disc(r - 0.07, x, y), z + 0.14, z + F - 0.12), slab("shell6C", disc(r + 0.03, x, y), z + F - 0.12, z + F));
    const n = Math.round(r * 16);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; out.push(box("chr6", 0.03, 0.03, F - 0.26, x + Math.cos(a) * (r - 0.05), y + Math.sin(a) * (r - 0.05), z + 0.14, a)); if ((i * 7 + f * 5) % 10 < 4) out.push(box("lit6", 0.03, (TAU * r) / n - 0.05, F - 0.28, x + Math.cos(a + Math.PI / n) * (r - 0.085), y + Math.sin(a + Math.PI / n) * (r - 0.085), z + 0.15, a + Math.PI / n)); }
  }
  const z = 0.06 + floors * F;
  return [...out, slab("glow6", disc(r + 0.045, x, y), z - 0.05, z - 0.02), ...(lid ? [slab(role, disc(r + 0.12, x, y), z, z + 0.08), slab("shell6C", disc(r - 0.02, x, y), z + 0.08, z + 0.12)] : dome(x, y, z + 0.02, r - 0.04, r * 0.75))];
}

// ---------- halls that join ----------
export interface HallLook { wall: number; rise: number; role: string; rib: string; stripe?: string; foot: string; door: string; /** The wall from the foot to the shell, seen along N from x0 to x1, its face at y = -1.2. */ front: (x0: number, x1: number, d: number, end: boolean, door: boolean) => Primitive[]; body: (part: string) => Primitive[]; ridge?: (at: (b: number, z: number) => [number, number, number]) => Primitive[]; glass?: string }
/** Is this free side of a module the end of a shell (else it runs along it)? */
export const endOf = (part: string, d: number): boolean => part === "Fork" ? d === 3 : part === "Turn" ? d === 0 || d === 3 : d % 2 === 0;
/** A module under crossing shells: its walls, an end of glass where a shell stops, what stands on the ridge. */
export function shellHall(part: string, k: HallLook): Primitive[] {
  const out: Primitive[] = [...layer(part, k.foot, 0, 0.1, 0.03, 0), ...k.body(part)];
  for (const { rect: [x0, x1, y0, y1], along } of runs(part, 0)) {
    const [b0, b1] = along === "y" ? [y0, y1] : [x0, x1];
    out.push(...vault({ half: H, z: k.wall, rise: k.rise, b0: b0 === -H ? b0 - 0.08 : b0, b1: b1 === H ? b1 + 0.08 : b1, axis: along, role: k.role, rib: k.rib, stripe: k.stripe }));
    if (k.ridge) out.push(...k.ridge((b, z) => along === "y" ? [0, Math.max(b0, Math.min(b1, b)), z] : [Math.max(b0, Math.min(b1, b)), 0, z]));
  }
  for (const { d, x0, x1, door } of sides(part)) {
    const end = endOf(part, d), s = k.front(x0, x1, d, end, door);
    if (end) s.push(...fan(H, k.wall, k.rise, -1.28, k.glass));
    if (door) s.push(...portal(0, end ? -1.29 : -H, 0.62, end ? Math.max(0.9, k.wall) : k.wall - 0.02, k.door));
    out.push(...turned(s, d * Q));
  }
  return out;
}
/** The passage through a row that runs along y: one walks along x under an arch; its body is solid up to `z`. */
export function archway(z: number, role: string, trim: string, line = "glow6", w = 0.52): Primitive[] {
  const out: Primitive[] = [slab("slab6D", round([-1.42, 1.42, -w, w], 0), 0, 0.012), slab(line, round([-1.42, 1.42, -w + 0.05, w - 0.05], 0), 0, 0.018), slab("slab6", round([-1.42, 1.42, -w + 0.08, w - 0.08], 0), 0, 0.024)], n = 10, h = z - 0.16 - w;
  for (const s of [-1, 1]) out.push(box(role, 2 * H, M - w, z, 0, (s * (M + w)) / 2, 0));
  // its two sides, seen where no house stands against them
  for (const d of [0, 2]) out.push(...turned([box("pane6", 1.9, 0.03, z * 0.5, 0, -M, z * 0.26), ...ribbon(-0.95, 0.95, -M - 0.01, z * 0.27, z * 0.48, 0.32, 0.4, d + 1), box(trim, 2.3, 0.03, 0.06, 0, -M, z * 0.84)], d * Q));
  const p = (i: number, r = w): [number, number] => [-Math.cos((i / n) * Math.PI) * r, h + Math.sin((i / n) * Math.PI) * r];
  for (let i = 0; i < n; i++) out.push(drawn(role, [p(i), p(i + 1), [p(i + 1)[0], z], [p(i)[0], z]], "x", -H, H));
  for (const [r, g, a] of [[trim, 0.07, 0.05], [line, 0.025, 0.065]] as const) for (const s of [-1, 1]) {
    const x0 = s > 0 ? H - 0.02 : -H - a, x1 = s > 0 ? H + a : -H + 0.02;
    for (let i = 0; i < n; i++) out.push(drawn(r, [p(i), p(i + 1), p(i + 1, w + g), p(i, w + g)], "x", x0, x1));
    for (const t of [-1, 1]) out.push(box(r, x1 - x0, g, h, (x0 + x1) / 2, t * (w + g / 2), 0));
  }
  return out;
}
/** Smooth paving, one tile in each shape (researchTiles.ts): large slabs, a line set along each free edge, corners round. */
export function smoothGround(roles: string[], line: string, edge = "slab6D"): Model {
  const SHAPES: Record<string, number[]> = { In: [0, 1, 2, 3], Wall: [0, 1, 3], Corner: [0, 1], Line: [0, 2], End: [0], Single: [] };
  const plan = (open: number[], g: number) => { const o = [0, 1, 2, 3].map((d) => open.includes(d)), at = (d: number) => o[d] ? 0.5 : g; return round([-at(3), at(1), -at(0), at(2)], [!o[0] && !o[1], !o[2] && !o[1], !o[2] && !o[3], !o[0] && !o[3]].map((c) => c ? g * 0.6 : 0), 0, 4); };
  return { w: 1, d: 1, parts: Object.fromEntries(Object.entries(SHAPES).flatMap(([shape, open]) => ["A", "B", "C"].map((l, v) => [`${shape}${l}`, () => [
    slab(edge, plan(open, 0.47), 0, 0.01), slab(line, plan(open, 0.41), 0, 0.016), slab(roles[0], plan(open, 0.375), 0, 0.022),
    // the slabs, no two tiles laid alike
    ...(v === 0 ? [box(roles[1], 0.44, 0.44, 0.026, -0.13, -0.13, 0)] : v === 1 ? [box(roles[2], 0.3, 0.72, 0.026, 0.12, 0, 0)] : [box(roles[1], 0.72, 0.3, 0.026, 0, 0.12, 0), box(roles[2], 0.3, 0.3, 0.026, -0.2, -0.2, 0)]),
  ]]))) };
}

// ---------- works: factories of ribs, windows and bands ----------
export interface Works { x?: number; y?: number; w: number; d: number; floors: number[]; role?: string; bands?: string[]; doors?: [number, number][]; docks?: [number, number][]; blank?: [side: number, a0: number, a1: number, z0: number, z1: number][]; seed?: number }
/** A loading bay on a wall at y: an opening 1.0 wide and 0.95 high, a frame of enamel, a shutter let down over its top third,
 * a canopy over it and a platform in front. */
const dock = (x: number, y: number): Primitive[] => [
  box("nav6", 1.0, 0.04, 0.95, x, y, 0),
  box("tea6", 0.05, 0.05, 1.0, x - 0.525, y - 0.025, 0), box("tea6", 0.05, 0.05, 1.0, x + 0.525, y - 0.025, 0), box("tea6", 1.1, 0.05, 0.05, x, y - 0.025, 0.95),
  ...[0, 1, 2, 3].map((k) => box("chr6", 1.0, 0.025, 0.05, x, y - 0.0325, 0.64 + k * 0.08)),
  box("och6", 1.2, 0.28, 0.06, x, y - 0.14, 1.05), box("slab6C", 1.2, 0.24, 0.18, x, y - 0.12, 0),
];
/** A factory body w by d centred on x, y: a plinth, the walls of `role` up to the top of its floors (`floors` are their heights),
 * a rim of ivory and a floor on it. Each side: copper ribs at both corners and about every 0.6, per floor one tall window
 * between two ribs (glass, bars, lit panes, a sill), and a band of enamel 0.1 high at the top of each floor. A door (0.62 wide,
 * 0.95 high) or a loading dock (1.0 wide) on a side keeps a clear zone under z 1.1: 0.48 each side of the door, 0.6 of the dock.
 * `blank` zones keep ribs, windows and bands off a sign. On the ground beside a door or a dock: a narrower window where 0.25 of the bay is left;
 * over it a low window from z 1.15 up to the band, if 0.2 high. Ribs under 0.6 left by a cut are dropped. Sides: 0 N, 1 E, 2 S, 3 W; offsets run along the side from its middle. */
export function works6(o: Works): Primitive[] {
  const { w, d, floors, role = "shell6", bands = ["tea6", "azu6"], doors = [], docks = [], blank = [], seed = 1 } = o;
  const top = floors.reduce((s, h) => s + h, 0);
  const zones: [number, number, number, number][][] = [0, 1, 2, 3].map(() => []);
  // the openings keep their own zones too, to tell their windows beside them from the blank
  const open: [number, number, number, number][][] = [0, 1, 2, 3].map(() => []);
  for (const [s, c] of doors) { const z: [number, number, number, number] = [c - 0.79, c + 0.79, 0, 1.1]; zones[s].push(z); open[s].push(z); }
  for (const [s, c] of docks) { const z: [number, number, number, number] = [c - 1.1, c + 1.1, 0, 1.1]; zones[s].push(z); open[s].push(z); }
  for (const [s, a0, a1, z0, z1] of blank) zones[s].push([a0, a1, z0, z1]);
  /** The pieces of a range that a cut does not take out. */
  const minus = (pieces: [number, number][], c0: number, c1: number): [number, number][] => {
    const out: [number, number][] = [];
    for (const [p, q] of pieces) { if (c1 <= p || c0 >= q) { out.push([p, q]); continue; } if (c0 > p) out.push([p, c0]); if (c1 < q) out.push([c1, q]); }
    return out.filter(([p, q]) => q - p > 0.01);
  };
  const face = (s: number): Primitive[] => {
    // the side drawn on the north: L along it, D out of it, its face at y = -D / 2
    const L = s % 2 ? d : w, D = s % 2 ? w : d, Y = -D / 2, Z = zones[s], out: Primitive[] = [];
    const cutZ = (a0: number, a1: number, z0: number, z1: number): [number, number][] => { let ps: [number, number][] = [[z0, z1]]; for (const [b0, b1, c0, c1] of Z) if (a0 < b1 && a1 > b0) ps = minus(ps, c0, c1); return ps; };
    const cutA = (z0: number, z1: number, a0: number, a1: number): [number, number][] => { let ps: [number, number][] = [[a0, a1]]; for (const [b0, b1, c0, c1] of Z) if (z0 < c1 && z1 > c0) ps = minus(ps, b0, b1); return ps; };
    const n = Math.max(1, Math.round((L - 0.08) / 0.6)), cs = Array.from({ length: n + 1 }, (_, i) => -L / 2 + 0.04 + (i * (L - 0.08)) / n);
    // a piece of rib under 0.6 long, left by a blank zone or an opening, is dropped
    for (const c of cs) for (const [z0, z1] of cutZ(c - 0.04, c + 0.04, 0.1, top)) if (z1 - z0 >= 0.6) out.push(box("cop6", 0.08, 0.07, z1 - z0, c, Y - 0.025, z0));
    /** A window between b0 and b1 at height gz: its frame of enamel, its glass, its bars and lit panes. */
    const pane = (b0: number, b1: number, gz: number, gh: number, sd: number): Primitive[] => {
      const bc = (b0 + b1) / 2, bw = b1 - b0;
      return [box("tea6", bw, 0.06, gh + 0.06, bc, Y - 0.03, gz - 0.03), box("glass6B", bw - 0.06, 0.02, gh, bc, Y - 0.06, gz), box("shell6C", bw + 0.04, 0.08, 0.05, bc, Y - 0.04, gz - 0.08), ...ribbon(b0 + 0.03, b1 - 0.03, Y - 0.07, gz, gh, 0.17, 0.4, sd)];
    };
    let zb = 0;
    floors.forEach((fh, j) => {
      const gz = zb + 0.19, gh = fh - 0.38, zt = zb + fh;
      for (let i = 0; i < n; i++) {
        const b0 = cs[i] + 0.04, b1 = cs[i + 1] - 0.04, sd = seed + s * 7 + i + j * 3;
        const hit = Z.filter(([a0, a1, c0, c1]) => b0 < a1 && b1 > a0 && gz - 0.08 < c1 && gz + gh + 0.03 > c0);
        if (!hit.length) { out.push(...pane(b0, b1, gz, gh, sd)); continue; }
        // on the ground, beside a door or a dock only: a narrower window where the bay keeps 0.25 or more
        if (j === 0 && hit.every((z) => open[s].includes(z))) {
          let ps: [number, number][] = [[b0, b1]];
          for (const [a0, a1] of hit) ps = minus(ps, a0, a1);
          for (const [p, q] of ps) if (q - p >= 0.25) out.push(...pane(p, q, gz, gh, sd));
        }
      }
      // on the ground, over a door or a dock: a low window from z 1.15 up to the band, if that is 0.2 high or more
      const lt = zt - 0.1;
      if (j === 0 && lt - 1.15 >= 0.2) for (const [a0, a1] of open[s]) for (const [p, q] of cutA(1.15, lt, a0, a1)) for (let i = 0; i < n; i++) {
        const x0 = Math.max(cs[i] + 0.04, p), x1 = Math.min(cs[i + 1] - 0.04, q);
        if (x1 - x0 >= 0.1) out.push(...pane(x0, x1, 1.15, lt - 1.18, seed + s * 7 + i + 5));
      }
      for (const [a0, a1] of cutA(zt - 0.1, zt, -L / 2, L / 2)) out.push(box(bands[j % bands.length], a1 - a0, 0.04, 0.1, (a0 + a1) / 2, Y - 0.02, zt - 0.1));
      zb = zt;
    });
    for (const [ds, c] of doors) if (ds === s) out.push(...portal(c, Y, 0.62, 0.95));
    for (const [ds, c] of docks) if (ds === s) out.push(...dock(c, Y));
    return out;
  };
  const all: Primitive[] = [box("slab6D", w + 0.08, d + 0.08, 0.1, 0, 0, 0), box(role, w, d, top, 0, 0, 0), box("shell6C", w + 0.08, d + 0.08, 0.1, 0, 0, top), box("slab6B", w - 0.16, d - 0.16, 0.04, 0, 0, top + 0.12)];
  for (let s = 0; s < 4; s++) all.push(...turned(face(s), s * Q));
  return moved(all, o.x ?? 0, o.y ?? 0);
}
