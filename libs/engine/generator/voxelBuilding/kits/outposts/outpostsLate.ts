/** Blocks and styles of the outposts of ages 5 to 7, as outposts.ts: fronts to -y, blocks from -1 to 1. Pure. */
import { box, cyl, flat, moved, type Primitive, rock, rod, type Rng, type Vec3, Q, turned } from "../homes/homesTools.ts";
import type { OutpostStyle } from "./outposts.ts";
import { face04 as face } from "../drawing/shapes.ts";
import { dot } from "./cut/outpostsCutShell.ts";

export const LATE_PALETTE: Record<string, string> = {
  fbrick: "#8e4535", fbrickB: "#773729", fbrickC: "#a55742", fsoot: "#35302e", firon: "#55565c", fironB: "#6f7279", frust: "#a8602f", froof: "#474b55", froofB: "#5a5f6b",
  cinder: "#5c5550", cinderB: "#4a4441", steam: "#eceae6", steamB: "#d4d2cf", molten: "#ff8a1e", moltenB: "#ffd04a", coal: "#26242a", brass: "#c79a45",
  rpanel: "#4f6259", rpanelB: "#43544c", rpanelC: "#5d7268", rbase: "#85877c", rsteel: "#aeb6b8", rsteelB: "#7f888c", rdish: "#dfe4e2", rglow: "#7ff0e0",
  rmoss: "#587038", rmossB: "#47602f", rfir: "#24492f", rfirB: "#2f5a39", rsoil: "#5d6a3c", rred: "#d8432f", rwhite: "#eeeae0",
  rwood: "#8a6440", rwoodB: "#5c4029", rwoodC: "#a98457", rbaseB: "#6d7068", rtin: "#66806f", rtinB: "#536a5c", rcopper: "#c0743c", rglass: "#a9dcd0", rglassB: "#7fbdb4",
  lwall: "#e4e2dc", lwallB: "#cfcdc6", lwallC: "#f3f1ec", lmetal: "#9aa3ab", lmetalB: "#6d7781", lglass: "#4fd6e8", lglassB: "#2c8fb0", lorange: "#f08a2c",
  lsolar: "#22365f", lsolarB: "#35508a", lslab: "#c9c3b3", lslabB: "#b7b09f", lsand: "#dcb978", ldark: "#2c323a", lgreen: "#7fe07a",
  lwater: "#2f9fc4", lwaterB: "#7fdcee", lleaf: "#4f9a55", lleafB: "#38794a", ltrunk: "#9a7448",
};

type Draw = (rng: Rng) => Primitive[];
const ring = (role: string, r: number, x: number, y: number, z: number, h = 0.05, sides = 12): Primitive => cyl(role, r, h, x, y, z, sides);
export const lampAt = (x: number, y: number, h: number, post: string, glow: string): Primitive[] => [rod([x, y, 0], [x, y, h], 0.035, 0.028, post, 6), box(glow, 0.1, 0.1, 0.09, x, y, h), box(post, 0.14, 0.14, 0.04, x, y, h + 0.09)];
export const pipe = (pts: Vec3[], r: number, role: string): Primitive[] => pts.slice(1).flatMap((b, i) => [rod(pts[i], b, r, r, role, 8), rock(role, b[0], b[1], b[2], r * 1.25, r * 1.25, r * 1.25, () => 0.5, 0, 1)]);
const smoke = (x: number, y: number, z: number, rng: Rng, n = 4, k = 1): Primitive[] => Array.from({ length: n }, (_, i) => {
  const s = (0.1 + i * 0.045) * k;
  return rock(i % 2 ? "steam" : "steamB", x + i * 0.11 * k + (rng() - 0.5) * 0.05, y + i * 0.04 * k, z + 0.1 + i * 0.2 * k, s, s, s * 0.8, rng, 0.18, 1);
});
function stack(x: number, y: number, z: number, h: number, r: number, rng: Rng, role = "fbrick", puffs = 4): Primitive[] {
  return [box("fsoot", r * 2.5, r * 2.5, 0.2, x, y, z), cyl(role, r, h, x, y, z, 12, r * 0.66), ring("firon", r * 0.93, x, y, z + h * 0.34), ring("firon", r * 0.82, x, y, z + h * 0.66), ring("fsoot", r * 0.84, x, y, z + h - 0.06, 0.13), cyl("coal", r * 0.55, 0.02, x, y, z + h + 0.07, 10), ...smoke(x, y, z + h, rng, puffs, r / 0.17)];
}
/** A square lattice tower from half width w0 at z0 to w1 at z1. */
export function lattice(x: number, y: number, z0: number, z1: number, w0: number, w1: number, role: string, bays: number, r = 0.028): Primitive[] {
  const out: Primitive[] = [], at = (i: number, j: number, k: number): Vec3 => { const t = k / bays, w = w0 + (w1 - w0) * t; return [x + i * w, y + j * w, z0 + (z1 - z0) * t]; };
  const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let c = 0; c < 4; c++) {
    const [i, j] = corners[c], [m, n] = corners[(c + 1) % 4];
    out.push(rod(at(i, j, 0), at(i, j, bays), r * 1.4, r, role, 5));
    for (let k = 0; k < bays; k++) out.push(rod(at(i, j, k + 1), at(m, n, k + 1), r * 0.7, r * 0.7, role, 4), rod(at(i, j, k), at(m, n, k + 1), r * 0.6, r * 0.6, role, 4));
  }
  return out;
}
export function dish(c: Vec3, r: number, dx: number, dy: number, role = "rdish", back = "rsteelB"): Primitive[] {
  const l = Math.hypot(dx, dy, 0.7), n: Vec3 = [dx / l, dy / l, 0.7 / l], ul = Math.hypot(n[0], n[1]), u: Vec3 = [-n[1] / ul, n[0] / ul, 0];
  const v: Vec3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const p = (i: number, k: number, d: number): Vec3 => { const a = (i / 12) * Math.PI * 2; return c.map((q, j) => q + (u[j] * Math.cos(a) + v[j] * Math.sin(a)) * r * k + n[j] * d) as Vec3; };
  const out: Primitive[] = [];
  for (let i = 0; i < 12; i++) out.push(...face(role, [p(i, 0.2, 0), p(i + 1, 0.2, 0), p(i + 1, 1, r * 0.3), p(i, 1, r * 0.3)], 0.025), ...face(back, [p(i, 0, -0.03), p(i + 1, 0.3, -0.01), p(i, 0.3, -0.01)], 0.02), rod(p(i, 1, r * 0.3), p(i + 1, 1, r * 0.3), 0.016, 0.016, back, 4));
  const tip = c.map((q, j) => q + n[j] * r * 0.85) as Vec3;
  out.push(rod(c, tip, 0.014, 0.014, "fsoot", 4), rock("rred", tip[0], tip[1], tip[2], 0.04, 0.04, 0.04, () => 0.5, 0, 1));
  return out;
}

function ground(rng: Rng, base: string, spots: string[], n = 20): Primitive[] {
  const out: Primitive[] = [box(base, 2, 2, 0.02, 0, 0, -0.012)];
  for (let i = 0; i < n; i++) out.push(flat(spots[Math.floor(rng() * spots.length)], 0.07 + rng() * 0.14, 0.009 + i * 0.0001, 0.004, 8, (rng() - 0.5) * 1.7, (rng() - 0.5) * 1.7));
  return out;
}
export const crates = (x: number, y: number, role: string, band: string, rng: Rng, n = 3): Primitive[] => Array.from({ length: n }, (_, i) => {
  const px = x + (i % 2) * 0.24, pz = Math.floor(i / 2) * 0.2;
  return [box(role, 0.21, 0.21, 0.19, px, y, pz, (rng() - 0.5) * 0.2), box(band, 0.225, 0.05, 0.2, px, y, pz)];
}).flat();


const cinder = (rng: Rng): Primitive[] => ground(rng, "cinder", ["cinderB", "cinderB", "cinder", "frust"]);
export function wheel(x: number, y: number, z: number, r: number, axis: "x" | "y", role: string, spoke = role, teeth = 0, k = 0.035, n = 14): Primitive[] {
  const at = (i: number, d = 1): Vec3 => { const a = i / n * Math.PI * 2, u = Math.cos(a) * r * d, v = z + Math.sin(a) * r * d; return axis === "y" ? [x + u, y, v] : [x, y + u, v]; };
  return [...Array.from({ length: n }, (_, i) => rod(at(i), at(i + 1), k, k, role, 5)), ...Array.from({ length: 6 }, (_, i) => rod([x, y, z], at(i * n / 6), k * 0.55, k * 0.55, spoke, 4)),
    ...Array.from({ length: teeth }, (_, i) => rod(at(i * n / teeth), at(i * n / teeth, 1.2), k, k * 0.7, role, 4)), rod(axis === "y" ? [x, y - 0.06, z] : [x - 0.06, y, z], axis === "y" ? [x, y + 0.06, z] : [x + 0.06, y, z], r * 0.18, r * 0.18, "brass", 8)];
}
/** A casting channel in the floor along y: metal running between its lips of firestone. */
export const runner = (x: number, y0: number, y1: number): Primitive[] => [box("fsoot", 0.3, y1 - y0, 0.04, x, (y0 + y1) / 2, 0), box("molten", 0.13, y1 - y0, 0.02, x, (y0 + y1) / 2, 0.04), box("moltenB", 0.05, y1 - y0, 0.006, x, (y0 + y1) / 2, 0.06),
  ...[-0.11, 0.11].map((d) => box("fbrickC", 0.07, y1 - y0, 0.09, x + d, (y0 + y1) / 2, 0))];
/** A mould of iron, `hot` or set cold. */
export const mould = (x: number, y: number, hot: boolean): Primitive[] => [box("fironB", 0.34, 0.24, 0.14, x, y, 0), box(hot ? "moltenB" : "fsoot", 0.23, 0.13, 0.02, x, y, 0.14)];
const fdyOre: Draw = (rng) => {
  const out = [...cinder(rng)];
  for (const x of [-0.85, -0.15]) for (const y of [0.05, 0.75]) out.push(rod([x, y, 0], [x, y, 0.82], 0.055, 0.045, "firon", 6));
  for (const y of [0.05, 0.75]) out.push(rod([-0.85, y, 0.08], [-0.15, y, 0.75], 0.02, 0.02, "firon", 4));
  out.push(box("fbrick", 0.86, 0.86, 0.5, -0.5, 0.4, 0.82), box("fsoot", 0.94, 0.94, 0.08, -0.5, 0.4, 0.82), box("fsoot", 0.94, 0.94, 0.08, -0.5, 0.4, 1.32), ...[-0.5, -0.2, -0.8].map((x) => box("fbrickC", 0.07, 0.88, 0.42, x, 0.4, 0.88)));
  for (let i = 0; i < 14; i++) out.push(rock(i % 3 ? "frust" : "coal", -0.5 + (rng() - 0.5) * 0.62, 0.4 + (rng() - 0.5) * 0.62, 1.43 + rng() * 0.09, 0.14, 0.13, 0.11, rng, 0.3, 0));
  out.push(box("fsoot", 0.24, 0.2, 0.2, -0.5, 0.1, 0.62));
  // the chute from the bin down to its heap
  const top = 0.7, low = 0.16, side = (d: number, z: number) => rod([-0.5 + d, 0.08, top + z], [-0.5 + d, -0.64, low + z], 0.03, 0.03, "firon", 5);
  out.push(...face("frust", [[-0.66, 0.08, top], [-0.34, 0.08, top], [-0.34, -0.64, low], [-0.66, -0.64, low]], 0.04), side(-0.17, 0.07), side(0.17, 0.07), rod([-0.5, -0.3, 0], [-0.5, -0.3, 0.4], 0.04, 0.035, "firon", 6));
  for (let i = 0; i < 6; i++) out.push(rock(i % 3 ? "frust" : "coal", -0.5 + (rng() - 0.5) * 0.18, -0.02 - i * 0.12, top - i * 0.093 + 0.06, 0.07, 0.07, 0.055, rng, 0.3, 0));
  out.push(cyl("frust", 0.23, 0.2, -0.5, -0.76, 0, 9, 0.03), ...Array.from({ length: 9 }, (_, i) => rock(i % 3 ? "frust" : "coal", -0.5 + (rng() - 0.5) * 0.4, -0.76 + (rng() - 0.5) * 0.24, 0.07, 0.09, 0.08, 0.06, rng, 0.35, 0)));
  out.push(cyl("coal", 0.36, 0.42, 0.45, -0.52, 0, 9, 0.02), cyl("frust", 0.24, 0.3, 0.82, -0.2, 0, 8, 0.02), ...Array.from({ length: 9 }, () => rock("coal", 0.45 + (rng() - 0.5) * 0.7, -0.6 + (rng() - 0.5) * 0.4, 0.05, 0.08, 0.07, 0.05, rng, 0.35, 0)));
  const a: Vec3 = [0.35, -0.25, 0.14], b: Vec3 = [1.2, 0.35, 1.35];
  out.push(rod(a, b, 0.11, 0.11, "fsoot", 6), ...[-0.11, 0.11].map((d) => rod([a[0] - d * 0.55, a[1] + d * 0.8, a[2] + 0.1], [b[0] - d * 0.55, b[1] + d * 0.8, b[2] + 0.1], 0.028, 0.028, "brass", 5)), rod([0.92, 0.15, 0], [0.92, 0.15, 0.9], 0.04, 0.035, "firon", 6), ...[0.15, 0.35, 0.55, 0.75, 0.92].map((t) => rock("coal", a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + 0.13, 0.1, 0.09, 0.08, rng, 0.3, 0)));
  return out;
};
const fdyCast: Draw = (rng) => {
  const out = [...cinder(rng), box("lsand", 1.34, 0.82, 0.05, -0.18, -0.48, 0)];
  out.push(box("fbrickB", 0.64, 0.64, 0.34, 0.42, 0.46, 0), cyl("frust", 0.29, 1.25, 0.42, 0.46, 0.34, 14), ...[0.48, 0.92, 1.36].map((z) => ring("fsoot", 0.31, 0.42, 0.46, z, 0.08, 14)), ring("molten", 0.3, 0.42, 0.46, 0.68, 0.07, 14), cyl("firon", 0.3, 0.22, 0.42, 0.46, 1.59, 14, 0.17), cyl("fbrickC", 0.15, 0.5, 0.42, 0.46, 1.8, 10), ring("fsoot", 0.18, 0.42, 0.46, 2.26, 0.1, 10), ...smoke(0.42, 0.46, 2.36, rng, 3, 0.9));
  out.push(box("fsoot", 0.26, 0.06, 0.24, 0.42, 0.13, 0.1), box("moltenB", 0.16, 0.03, 0.16, 0.42, 0.1, 0.13), rod([0.42, 0.14, 0.14], [0.3, -0.2, 0.08], 0.045, 0.045, "molten", 6));
  out.push(box("fsoot", 1.14, 0.12, 0.03, -0.24, -0.24, 0.05), box("molten", 1.08, 0.065, 0.01, -0.24, -0.24, 0.08));
  for (let i = 0; i < 6; i++) { const x = -0.73 + i * 0.19; out.push(box("fsoot", 0.13, 0.42, 0.025, x, -0.54, 0.05), box(i < 2 ? "moltenB" : i < 4 ? "molten" : "fironB", 0.075, 0.36, 0.015, x, -0.54, 0.072)); }
  out.push(box("fsoot", 0.26, 0.26, 0.14, -0.72, 0.42, 0), rod([-0.72, 0.42, 0.1], [-0.72, 0.42, 1.45], 0.065, 0.055, "firon", 8), rod([-0.72, 0.42, 1.42], [-0.1, 0.08, 1.42], 0.05, 0.05, "brass", 6), rod([-0.72, 0.42, 0.95], [-0.36, 0.22, 1.4], 0.03, 0.03, "firon", 5));
  out.push(rod([-0.14, 0.1, 1.42], [-0.14, 0.1, 0.88], 0.012, 0.012, "coal", 4), ...[-0.17, 0.17].map((d) => rod([-0.14, 0.1, 0.9], [-0.14 + d, 0.1, 0.62], 0.016, 0.016, "fsoot", 4)), cyl("fsoot", 0.15, 0.3, -0.14, 0.1, 0.38, 12, 0.21), ring("firon", 0.215, -0.14, 0.1, 0.58, 0.05, 12), cyl("moltenB", 0.18, 0.015, -0.14, 0.1, 0.675, 12));
  for (let i = 0; i < 6; i++) out.push(box(i % 2 ? "fironB" : "firon", 0.34, 0.1, 0.08, 0.74, -0.7 + (i % 3) * 0.13, Math.floor(i / 3) * 0.085));
  return out;
};
const fdyBoiler: Draw = (rng) => {
  const out = [...cinder(rng), box("fbrickC", 1.7, 1.5, 0.05, -0.05, -0.02, 0), box("fbrickB", 1.1, 0.66, 0.26, -0.15, 0.38, 0), rod([-0.66, 0.38, 0.6], [0.4, 0.38, 0.6], 0.34, 0.34, "frust", 14)];
  for (const x of [-0.6, -0.26, 0.08, 0.34]) out.push(rod([x, 0.38, 0.6], [x + 0.05, 0.38, 0.6], 0.36, 0.36, "fsoot", 14));
  out.push(rod([-0.72, 0.38, 0.6], [-0.66, 0.38, 0.6], 0.22, 0.22, "brass", 12), rod([-0.75, 0.38, 0.6], [-0.72, 0.38, 0.6], 0.07, 0.07, "fsoot", 8), cyl("firon", 0.11, 0.3, -0.3, 0.38, 0.9, 10), rock("brass", -0.3, 0.38, 1.24, 0.13, 0.13, 0.1, () => 0.5, 0, 1));
  out.push(...pipe([[0.2, 0.38, 0.92], [0.2, 0.38, 1.3], [1.2, 0.38, 1.3]], 0.075, "fironB"), ...pipe([[-0.3, 0.38, 1.1], [-0.3, -0.05, 1.1], [0.1, -0.35, 0.34]], 0.04, "brass"), ...stack(-0.62, 0.72, 0, 1.6, 0.13, rng, "fbrickC", 3));
  out.push(box("fsoot", 0.62, 0.26, 0.14, 0.02, -0.36, 0), rod([-0.24, -0.36, 0.26], [0.14, -0.36, 0.26], 0.11, 0.11, "fironB", 10), rod([0.14, -0.36, 0.26], [0.44, -0.36, 0.34], 0.022, 0.022, "rsteel", 5), rod([0.44, -0.36, 0.34], [0.55, -0.44, 0.5], 0.025, 0.025, "brass", 5));
  out.push(box("fsoot", 0.2, 0.34, 0.16, 0.55, -0.42, 0), ...wheel(0.55, -0.52, 0.52, 0.44, "y", "fsoot", "frust", 0, 0.055), ...wheel(0.55, -0.52, 0.52, 0.34, "y", "brass", "frust", 0, 0.014), ...crates(-0.7, -0.66, "frust", "firon", rng, 2), cyl("coal", 0.2, 0.2, -0.74, -0.14, 0, 9, 0.02));
  return out;
};
const fdyHead: Draw = (rng) => {
  const out = [...cinder(rng), box("fsoot", 0.8, 0.8, 0.14, -0.25, -0.05, 0), box("coal", 0.5, 0.5, 0.02, -0.25, -0.05, 0.14), ...lattice(-0.25, -0.05, 0.1, 1.7, 0.44, 0.22, "frust", 4, 0.035), box("firon", 0.56, 0.56, 0.07, -0.25, -0.05, 1.7)];
  for (const y of [-0.2, 0.12]) {
    const at = (i: number): Vec3 => [-0.25 + Math.cos((i / 12) * Math.PI * 2) * 0.3, y, 2.08 + Math.sin((i / 12) * Math.PI * 2) * 0.3];
    for (let i = 0; i < 12; i++) out.push(rod(at(i), at(i + 1), 0.033, 0.033, "fsoot", 5));
    for (let i = 0; i < 4; i++) out.push(rod(at(i), at(i + 6), 0.015, 0.015, "firon", 4));
    out.push(rod([-0.25, y, 1.74], [-0.25, y, 2.08], 0.035, 0.035, "firon", 5), rod([0.05, y, 2.08], [0.62, 0.5, 0.55], 0.008, 0.008, "fsoot", 4));
  }
  out.push(box("fbrick", 0.56, 0.5, 0.55, 0.65, 0.55, 0), box("froof", 0.62, 0.56, 0.08, 0.65, 0.55, 0.55), box("moltenB", 0.16, 0.03, 0.18, 0.65, 0.29, 0.22), ...crates(0.45, -0.68, "firon", "coal", rng));
  return out;
};
const fdyCool: Draw = (rng) => {
  const out = [...cinder(rng), box("fbrickC", 1.24, 0.9, 0.3, -0.18, 0.24, 0), box("fsoot", 1.32, 0.98, 0.07, -0.18, 0.24, 0.3), box("lwater", 1.1, 0.76, 0.02, -0.18, 0.24, 0.36), box("lwaterB", 0.6, 0.06, 0.005, -0.3, 0.06, 0.382), box("lwaterB", 0.4, 0.05, 0.005, 0, 0.42, 0.382)];
  for (const x of [-0.92, 0.56]) out.push(...[-0.3, 0.3].map((d) => rod([x, 0.24 + d, 0], [x, 0.24, 1.55], 0.05, 0.035, "firon", 6)));
  out.push(rod([-0.98, 0.24, 1.55], [0.62, 0.24, 1.55], 0.055, 0.055, "brass", 8), box("fsoot", 0.18, 0.14, 0.12, -0.18, 0.24, 1.42), rod([-0.18, 0.24, 1.42], [-0.18, 0.24, 1.02], 0.012, 0.012, "coal", 4));
  out.push(...wheel(-0.18, 0.24, 0.72, 0.3, "y", "molten", "moltenB", 12, 0.045), ...smoke(-0.4, 0.3, 0.3, rng, 3, 0.9), ...smoke(0.14, 0.14, 0.3, rng, 2, 0.6));
  out.push(box("fsoot", 0.82, 0.1, 0.08, -0.42, -0.62, 0), rod([-0.82, -0.62, 0.34], [-0.02, -0.62, 0.34], 0.025, 0.025, "firon", 5), ...[-0.68, -0.42, -0.16].flatMap((x, i) => wheel(x, -0.62, 0.3, 0.2, "x", i ? "fironB" : "rsteel", "firon", 10, 0.035, 12)));
  out.push(...[[0.55, -0.56, 0.3], [0.8, -0.3, 0.18], [0.3, -0.75, 0.16]].map(([x, y, r]) => rock("cinderB", x, y, 0.07, r, r, r * 0.7, rng, 0.35, 0)), rock("molten", 0.52, -0.62, 0.22, 0.1, 0.09, 0.05, rng, 0.3, 0), ...pipe([[1.2, 0.55, 0.55], [0.3, 0.55, 0.55], [0.3, 0.55, 0.4]], 0.06, "frust"));
  return out;
};
const fdyRails: Draw = (rng) => {
  const x = -0.3, out = [...cinder(rng), box("lsand", 0.9, 1.5, 0.012, -0.56, 0.16, 0), ...runner(x, -0.99, 0.99)];
  for (const [i, y] of [-0.12, 0.26, 0.64].entries()) out.push(box("fsoot", 0.22, 0.08, 0.035, -0.5, y, 0.01), box(i < 2 ? "molten" : "fironB", 0.2, 0.04, 0.01, -0.5, y, 0.045), ...mould(-0.76, y, i < 2));
  // the ladle hung from the post, pouring into the channel
  const y = -0.6;
  out.push(cyl("fsoot", 0.13, 0.24, x - 0.18, y, 0.5, 12, 0.18), cyl("firon", 0.19, 0.04, x - 0.18, y, 0.68, 12), cyl("moltenB", 0.155, 0.012, x - 0.18, y, 0.742, 12), ...[-0.18, 0.18].map((d) => rod([x - 0.18 + d, y, 0.68], [x - 0.18, y, 1.0], 0.012, 0.012, "coal", 4)), rod([x - 0.18, y, 1.0], [x - 0.18, y, 1.15], 0.012, 0.012, "coal", 4), rod([x - 0.02, y, 0.73], [x, y, 0.07], 0.025, 0.035, "moltenB", 6));
  out.push(...[[0, -0.1], [0.12, 0.08], [-0.1, 0.1]].map(([a, b]) => rock("moltenB", x + a, y + b, 0.14, 0.022, 0.022, 0.022, rng, 0, 0)));
  out.push(box("fbrickB", 0.56, 1.1, 0.24, 0.55, 0.2, 0), box("fsoot", 0.6, 1.14, 0.04, 0.55, 0.2, 0.24), ...crates(0.42, 0.5, "frust", "firon", rng, 4).map((p) => moved([p], 0, 0, 0.28)[0]), ...[[-0.14, 0.33], [0, 0.33], [-0.07, 0.45]].map(([d, z]) => rod([0.55 + d, -0.28, z], [0.55 + d, 0.2, z], 0.065, 0.065, "fironB", 8)));
  out.push(rod([0.35, -0.68, 0], [0.35, -0.68, 1.2], 0.055, 0.045, "firon", 8), rod([0.35, -0.68, 1.15], [-0.52, -0.6, 1.15], 0.04, 0.04, "brass", 6), rod([0.35, -0.68, 0.78], [0.04, -0.65, 1.14], 0.025, 0.025, "firon", 5), ...lampAt(0.78, -0.7, 1.0, "firon", "moltenB"));
  return out;
};
const fdyFire: Draw = (rng) => {
  const out = [...cinder(rng), cyl("fbrickB", 0.96, 0.025, 0, 0, 0, 16), cyl("fbrickC", 0.78, 0.015, 0, 0, 0.025, 16), cyl("fsoot", 0.48, 0.02, 0, 0, 0.04, 14)];
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; out.push(rod([Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.05], [Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0.03], 0.012, 0.012, "fsoot", 4)); }
  out.push(cyl("firon", 0.26, 0.2, 0, 0, 0.06, 12, 0.34), ring("molten", 0.33, 0, 0, 0.26, 0.05, 12), ...Array.from({ length: 6 }, (_, i) => cyl(i % 2 ? "molten" : "moltenB", 0.07, 0.18 + (i % 3) * 0.08, Math.cos(i) * 0.19, Math.sin(i) * 0.19, 0.3, 5, 0.008)));
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; out.push(rod([Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.04], [0, 0, 1.25], 0.03, 0.025, "fsoot", 6)); }
  out.push(rod([0, 0, 1.22], [0, 0, 0.82], 0.01, 0.01, "coal", 4), cyl("fsoot", 0.13, 0.2, 0, 0, 0.58, 12, 0.18), ring("brass", 0.185, 0, 0, 0.74, 0.04, 12), cyl("moltenB", 0.15, 0.012, 0, 0, 0.785, 12), rock("brass", 0, 0, 1.28, 0.05, 0.05, 0.05, () => 0.5, 0, 1), ...smoke(0, 0, 0.9, rng, 3, 0.7));
  for (const [x, y, w, d] of [[-0.68, 0, 0.16, 0.6], [0.68, 0, 0.16, 0.6], [0, 0.68, 0.6, 0.16]]) out.push(box("frust", w, d, 0.06, x, y, 0.18), box("firon", w * 0.6, d * 0.6, 0.15, x, y, 0.03));
  out.push(cyl("frust", 0.13, 0.2, -0.3, -0.66, 0, 8), box("fsoot", 0.14, 0.14, 0.09, -0.3, -0.66, 0.2), box("fironB", 0.34, 0.13, 0.08, -0.3, -0.66, 0.29), rod([-0.13, -0.66, 0.33], [-0.02, -0.66, 0.35], 0.045, 0.005, "fironB", 6), box("moltenB", 0.14, 0.05, 0.025, -0.34, -0.66, 0.37), ...lampAt(0.78, -0.6, 0.8, "firon", "moltenB"), ...lampAt(-0.78, 0.6, 0.8, "firon", "moltenB"));
  return out;
};
function founderStack(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("fsoot", 0.92, 0.92, 0.1, 0, 0, 0), box("fbrickB", 0.8, 0.8, 0.66, 0, 0, 0.1), box("fsoot", 0.9, 0.9, 0.08, 0, 0, 0.76)];
  for (const q of [0, 1, 2, 3]) out.push(...turned([box("fsoot", 0.34, 0.03, 0.42, 0, -0.405, 0.14), box("molten", 0.24, 0.02, 0.34, 0, -0.422, 0.16), box("moltenB", 0.12, 0.02, 0.18, 0, -0.432, 0.16), box("firon", 0.022, 0.02, 0.36, 0, -0.442, 0.15), box("fbrickC", 0.11, 0.11, 0.66, 0.37, -0.37, 0.1)], q * Q));
  out.push(cyl("fbrick", 0.32, 2.3, 0, 0, 0.84, 8, 0.22), ...[1.3, 1.85, 2.9].map((z) => ring("firon", 0.32 - (z - 0.84) * 0.043 + 0.015, 0, 0, z, 0.07, 8)));
  out.push(cyl("fsoot", 0.3, 0.1, 0, 0, 2.3, 8, 0.42), cyl("firon", 0.43, 0.05, 0, 0, 2.4, 12), ...wheelFlat(0.42, 2.66, 12));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; out.push(rod([Math.cos(a) * 0.42, Math.sin(a) * 0.42, 2.44], [Math.cos(a) * 0.42, Math.sin(a) * 0.42, 2.66], 0.014, 0.014, "firon", 4)); }
  for (const x of [-0.08, 0.08]) out.push(rod([x, -0.34, 0.84], [x, -0.27, 2.4], 0.016, 0.016, "fironB", 4));
  for (let k = 1; k < 10; k++) out.push(rod([-0.08, -0.34 + k * 0.007, 0.84 + k * 0.156], [0.08, -0.34 + k * 0.007, 0.84 + k * 0.156], 0.01, 0.01, "fironB", 4));
  out.push(cyl("fbrickC", 0.22, 0.18, 0, 0, 3.14, 8, 0.29), cyl("fsoot", 0.29, 0.16, 0, 0, 3.32, 8), cyl("coal", 0.17, 0.02, 0, 0, 3.48, 8), ring("molten", 0.235, 0, 0, 3.1, 0.05, 8), ...smoke(-0.08, 0, 3.48, rng, 4, 0.9));
  return out;
}
const wheelFlat = (r: number, z: number, n: number): Primitive[] => Array.from({ length: n }, (_, i) => { const p = (j: number): Vec3 => [Math.cos(j / n * Math.PI * 2) * r, Math.sin(j / n * Math.PI * 2) * r, z]; return rod(p(i), p(i + 1), 0.018, 0.018, "brass", 4); });
const FOUNDRY_STYLE: OutpostStyle = {
  turret: (rng) => founderStack(rng),
  soil: "cinder",
  spots: ["cinderB", "cinderB", "cinder", "frust"],
  open(rng, roll, spot) {
    if (roll < 0.05) return [cyl("coal", 0.24, 0.17, spot() * 0.5, spot() * 0.5, 0, 9, 0.02)];
    if (roll < 0.08) return crates(spot() * 0.5, spot() * 0.5, "fbrickC", "firon", rng);
    return roll < 0.1 ? pipe([[-0.35, spot() * 0.5, 0.09], [0.35, spot() * 0.5, 0.09]], 0.08, "frust") : [];
  },
  way(rng, square, spot) {
    const out: Primitive[] = [box("cinderB", 1, 1, 0.01, 0, 0, 0.004)];
    if (square) for (let i = 0; i < 4; i++) out.push(box(i % 2 ? "firon" : "fsoot", 0.46, 0.46, 0.012, ((i % 2) - 0.5) * 0.49, (Math.floor(i / 2) - 0.5) * 0.49, 0.012));
    else for (let i = 0; i < 6; i++) out.push(flat(rng() < 0.5 ? "cinder" : "fsoot", 0.08 + rng() * 0.07, 0.016 + i * 0.0002, 0.003, 8, spot(), spot()));
    return out;
  },
  fence(_rng, x0, x1) {
    const len = x1 - x0, mid = (x0 + x1) / 2, n = Math.max(1, Math.round(len / 0.12));
    return [box("fsoot", len, 0.15, 0.1, mid, 0, 0), box("fbrick", len, 0.12, 0.55, mid, 0, 0.1), box("fbrickC", len, 0.16, 0.06, mid, 0, 0.65), rod([x0, 0, 0.82], [x1, 0, 0.82], 0.014, 0.014, "firon", 4), ...Array.from({ length: n }, (_, i) => cyl("firon", 0.018, 0.22, x0 + ((i + 0.5) * len) / n, 0, 0.71, 4, 0.002))];
  },
  post: () => [box("fbrickB", 0.26, 0.26, 0.82, 0, 0, 0), box("fsoot", 0.31, 0.31, 0.08, 0, 0, 0.82), box("moltenB", 0.11, 0.11, 0.11, 0, 0, 0.9), box("fsoot", 0.17, 0.17, 0.04, 0, 0, 1.01)],
  gate(rng) {
    const out = [...FOUNDRY_STYLE.fence(rng, -1, -0.82), ...FOUNDRY_STYLE.fence(rng, 0.82, 1)];
    for (const x of [-0.68, 0.68]) out.push(box("fbrick", 0.36, 0.36, 1.5, x, 0, 0), box("fsoot", 0.42, 0.42, 0.1, x, 0, 1.5), box("fsoot", 0.42, 0.42, 0.14, x, 0, 0), box("moltenB", 0.1, 0.03, 0.2, x, -0.2, 0.95), cyl("froof", 0.3, 0.28, x, 0, 1.6, 4, 0.01));
    out.push(box("firon", 1.1, 0.14, 0.12, 0, 0, 1.3), box("frust", 0.5, 0.06, 0.24, 0, -0.05, 1.02), box("brass", 0.14, 0.05, 0.12, 0, -0.09, 1.08));
    return out;
  },
};


const fir = (x: number, y: number, s: number): Primitive[] => [cyl("fsoot", 0.07 * s, 0.4 * s, x, y, 0, 7), ...[0, 1, 2, 3].map((i) => cyl(i % 2 ? "rfirB" : "rfir", (0.4 - i * 0.07) * s, 0.6 * s, x, y, (0.28 + i * 0.32) * s, 8, 0.01))];
const forest = (rng: Rng): Primitive[] => ground(rng, "rsoil", ["rmoss", "rmossB", "rsoil", "rmoss"]);
const board = (role: string, pts: Vec3[], t = 0.04): Primitive[] => face(role, pts, t);
/** A pitched roof along x over x0..x1, its two slopes of courses, the ridge of timber and the barge boards. */
function gabled(x0: number, x1: number, y: number, half: number, z: number, rise: number, roles: [string, string], ridge: string, gable?: string): Primitive[] {
  const out: Primitive[] = [];
  for (const k of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const a = i / 4, b = (i + 1) / 4; out.push(...board(roles[i % 2], [[x0, y + k * half * (1 - a), z + rise * a], [x1, y + k * half * (1 - a), z + rise * a], [x1, y + k * half * (1 - b), z + rise * b + 0.02], [x0, y + k * half * (1 - b), z + rise * b + 0.02]])); }
    out.push(rod([x0, y + k * half, z], [x1, y + k * half, z], 0.022, 0.022, ridge, 4), ...[x0, x1].map((x) => rod([x, y + k * half, z], [x, y, z + rise + 0.02], 0.028, 0.028, ridge, 4)));
  }
  out.push(rod([x0, y, z + rise + 0.03], [x1, y, z + rise + 0.03], 0.04, 0.04, ridge, 6));
  if (gable) out.push(...[x0 + 0.1, x1 - 0.1].flatMap((x) => board(gable, [[x, y - half * 0.82, z], [x, y + half * 0.82, z], [x, y, z + rise * 0.82]], 0.05)));
  return out;
}
const planks = (x: number, y: number, len: number, h: number, alongY = false): Primitive[] => {
  const size = (l: number, t: number): [number, number] => alongY ? [t, l] : [l, t];
  return [box("rwood", ...size(len, 0.08), h, x, y, 0), box("rbase", ...size(len + 0.02, 0.13), 0.14, x, y, 0), ...[0.28, 0.43, 0.58].filter((z) => z < h).map((z) => box("rwoodB", ...size(len, 0.094), 0.018, x, y, z))];
};
const log = (a: Vec3, b: Vec3, r: number): Primitive[] => {
  const near = (p: Vec3, q: Vec3): Vec3 => p.map((v, i) => v + (v - q[i]) * 0.03) as Vec3;
  return [rod(a, b, r, r, "rwoodB", 8), rod(near(a, b), a, r * 0.75, r * 0.75, "rwoodC", 8), rod(b, near(b, a), r * 0.75, r * 0.75, "rwoodC", 8)];
};
const rlyBattery: Draw = (rng) => {
  const out = [...forest(rng), box("rbase", 1.5, 1.15, 0.07, 0, 0.05, 0), ...planks(0, 0.55, 1.44, 0.82), ...planks(-0.7, 0.08, 0.95, 0.82, true), ...planks(0.7, 0.08, 0.95, 0.82, true)];
  for (const x of [-0.7, 0, 0.7]) out.push(box("rsteelB", 0.09, 0.09, 0.86, x, -0.42, 0));
  out.push(box("rsteelB", 1.5, 0.08, 0.08, 0, -0.42, 0.8), ...gabled(-0.88, 0.88, 0.07, 0.68, 0.86, 0.46, ["rmossB", "rmoss"], "rwoodB", "rwood"));
  for (let i = 0; i < 4; i++) for (const z of [0.07, 0.44]) { const x = -0.51 + i * 0.34; out.push(box("fsoot", 0.24, 0.3, 0.27, x, -0.16, z), box(i % 2 ? "rglow" : "rsteel", 0.16, 0.02, 0.06, x, -0.32, z + 0.14), ...[-0.06, 0.06].map((dx) => cyl("brass", 0.025, 0.06, x + dx, -0.2, z + 0.27, 6))); }
  out.push(box("rwoodC", 1.36, 0.36, 0.035, 0, -0.16, 0.38), ...pipe([[-0.51, -0.34, 0.74], [0.6, -0.34, 0.74], [0.9, -0.34, 0.74], [0.9, -0.34, 0]], 0.028, "rred"), ...[-0.3, 0.1, 0.5].map((x) => rock("rmoss", x, 0.05, 1.33, 0.14, 0.1, 0.05, rng, 0.3, 1)), ...lampAt(0.85, -0.78, 0.45, "rsteelB", "rglow"), ...fir(-0.78, 0.82, 0.8));
  return out;
};
const rlyWorkshop: Draw = (rng) => {
  const out = [...forest(rng), box("rbase", 1.55, 1.3, 0.04, 0, 0.05, 0), ...planks(0, 0.6, 1.42, 0.98)];
  for (const x of [-0.7, 0.7]) out.push(rod([x, -0.3, 0], [x, -0.3, 0.76], 0.045, 0.045, "rwoodB", 6), rod([x, 0.6, 0], [x, 0.6, 1.08], 0.045, 0.045, "rwoodB", 6), rod([x, -0.3, 0.5], [x, -0.05, 0.8], 0.025, 0.025, "rwoodB", 4), rod([x, -0.3, 0.76], [x, 0.6, 1.08], 0.035, 0.035, "rwoodB", 5));
  for (let i = 0; i < 8; i++) { const x = -0.84 + i * 0.21; out.push(...board(i % 2 ? "rtin" : "rtinB", [[x, -0.46, 0.75], [x + 0.21, -0.46, 0.75], [x + 0.21, 0.72, 1.17], [x, 0.72, 1.17]])); }
  out.push(rod([-0.84, -0.46, 0.76], [0.84, -0.46, 0.76], 0.025, 0.025, "rcopper", 5), rod([-0.84, 0.72, 1.18], [0.84, 0.72, 1.18], 0.035, 0.035, "rcopper", 5));
  out.push(box("rwoodC", 0.72, 0.28, 0.05, 0.3, 0.4, 0.36), ...[0, 0.6].map((x) => box("rwoodB", 0.06, 0.24, 0.36, x, 0.4, 0)), box("rsteelB", 0.14, 0.12, 0.1, 0.12, 0.38, 0.41), box("rpanelB", 0.22, 0.16, 0.16, 0.48, 0.42, 0.41), box("rglow", 0.1, 0.02, 0.07, 0.48, 0.33, 0.47),
    ...[-0.5, -0.18].flatMap((x) => [rod([x, 0.54, 0.62], [x, 0.51, 0.62], 0.14, 0.14, "rwoodC", 12), rod([x, 0.51, 0.62], [x, 0.46, 0.62], 0.1, 0.1, "rcopper", 12), dot("fsoot", x, 0.44, 0.62, 0.028)]));
  for (const [x, y, r] of [[-0.42, -0.52, 0.22], [0.14, -0.66, 0.17], [-0.4, 0.1, 0.24]]) out.push(rod([x - 0.15, y, r], [x - 0.1, y, r], r, r, "rwoodC", 12), rod([x + 0.1, y, r], [x + 0.15, y, r], r, r, "rwoodC", 12), rod([x - 0.1, y, r], [x + 0.1, y, r], r * 0.68, r * 0.68, "rcopper", 12), rod([x - 0.17, y, r], [x + 0.17, y, r], r * 0.16, r * 0.16, "fsoot", 6));
  out.push(...crates(0.45, -0.55, "rpanelC", "rsteel", rng), ...fir(-0.86, 0.82, 0.75));
  return out;
};
const rlyPump: Draw = (rng) => {
  const out = [...forest(rng), box("lglassB", 0.34, 2, 0.02, -0.62, 0, 0.02), ...[-0.84, -0.4].flatMap((x) => Array.from({ length: 8 }, (_, i) => rock(i % 3 ? "rbase" : "rbaseB", x, -0.88 + i * 0.25, 0.04, 0.08, 0.13, 0.08, rng, 0.25, 1)))];
  const at = (i: number, k = 1, dx = 0): Vec3 => [-0.62 + dx, -0.1 + Math.cos((i / 12) * Math.PI * 2) * 0.46 * k, 0.5 + Math.sin((i / 12) * Math.PI * 2) * 0.46 * k];
  for (let i = 0; i < 12; i++) out.push(...[-0.1, 0.1].flatMap((dx) => [rod(at(i, 1, dx), at(i + 1, 1, dx), 0.032, 0.032, "rwoodB", 5), rod([-0.62 + dx, -0.1, 0.5], at(i, 1, dx), 0.018, 0.018, "rwoodC", 4)]), ...board("rwood", [at(i, 0.86, -0.11), at(i, 0.86, 0.11), at(i, 1.14, 0.11), at(i, 1.14, -0.11)], 0.028));
  out.push(rod([-0.8, -0.1, 0.5], [0.05, -0.1, 0.5], 0.055, 0.055, "rsteelB", 8), box("rbase", 0.82, 0.92, 0.16, 0.36, -0.02, 0), box("rwood", 0.66, 0.74, 0.62, 0.36, -0.02, 0.16), ...[0.34, 0.49, 0.64].map((z) => box("rwoodB", 0.68, 0.76, 0.018, 0.36, -0.02, z)));
  for (const x of [0.03, 0.69]) for (const y of [-0.39, 0.35]) out.push(box("rsteelB", 0.08, 0.08, 0.64, x, y, 0.16));
  out.push(box("rsteelB", 0.26, 0.04, 0.46, 0.36, -0.4, 0.16), box("rglow", 0.1, 0.02, 0.1, 0.36, -0.43, 0.46), ...gabled(-0.05, 0.8, -0.02, 0.5, 0.78, 0.4, ["rmossB", "rmoss"], "rwoodB", "rwood"), ...pipe([[0.55, 0.45, 0.45], [0.55, 0.7, 0.45], [0.55, 0.7, 0.1], [1.0, 0.7, 0.1]], 0.06, "rcopper"), ring("brass", 0.1, 0.55, 0.7, 0.28, 0.05, 10), ...lampAt(0.82, -0.72, 0.45, "rsteelB", "rglow"), ...fir(0.05, 0.8, 0.85));
  return out;
};
const rlyDishes: Draw = (rng) => {
  const out = [...forest(rng), cyl("rbase", 0.56, 0.1, -0.2, 0.05, 0, 10), cyl("rbaseB", 0.46, 0.06, -0.2, 0.05, 0.1, 10), cyl("rsteelB", 0.34, 0.07, -0.2, 0.05, 0.16, 12), box("rpanelB", 0.3, 0.3, 0.14, -0.2, 0.05, 0.23)];
  for (const k of [-1, 1]) out.push(rod([-0.2 + k * 0.3, 0.05, 0.2], [-0.2 + k * 0.2, 0.05, 0.72], 0.06, 0.04, "rsteel", 6), rod([-0.2 + k * 0.3, 0.3, 0.2], [-0.2 + k * 0.2, 0.05, 0.72], 0.028, 0.028, "rsteelB", 4));
  out.push(rod([-0.44, 0.05, 0.72], [0.04, 0.05, 0.72], 0.045, 0.045, "rwoodB", 8), ...dish([-0.2, -0.02, 0.8], 0.62, -0.5, -0.8, "rdish", "rpanelC"));
  out.push(box("rbase", 0.2, 0.2, 0.07, 0.66, 0.4, 0), rod([0.66, 0.4, 0], [0.66, 0.4, 0.95], 0.045, 0.03, "rwoodB", 6), ...dish([0.66, 0.36, 1.0], 0.24, 0.6, -1));
  out.push(box("rbase", 0.44, 0.34, 0.05, 0.55, -0.55, 0), box("rpanel", 0.34, 0.24, 0.34, 0.55, -0.55, 0.05), ...gabled(0.34, 0.76, -0.55, 0.18, 0.39, 0.12, ["rmossB", "rmoss"], "rwoodB"), ...[-0.08, 0, 0.08].map((dx, i) => box(i === 1 ? "rred" : "rglow", 0.045, 0.02, 0.045, 0.55 + dx, -0.68, 0.24)),
    ...pipe([[-0.1, -0.35, 0.04], [0.45, -0.55, 0.04]], 0.028, "fsoot"), ...pipe([[0.66, 0.35, 0.04], [0.55, -0.42, 0.04]], 0.028, "fsoot"), ...fir(-0.78, 0.72, 0.95), ...fir(-0.25, 0.8, 0.6), ...fir(0.84, -0.05, 0.55), ...fir(-0.82, -0.62, 0.45),
    ...[[-0.45, -0.75], [0.3, 0.72], [0.82, -0.82]].map(([x, y]) => rock("rmoss", x, y, 0.06, 0.16, 0.13, 0.1, rng, 0.3, 1)));
  return out;
};
const rlyPines: Draw = (rng) => {
  const out = [...forest(rng), ...fir(-0.55, 0.45, 1.3), ...fir(0.5, 0.58, 1.05), ...fir(-0.55, -0.45, 0.75), ...fir(-0.05, 0.72, 0.6), box("rbase", 0.44, 0.44, 0.08, 0.3, -0.25, 0), ...lattice(0.3, -0.25, 0.05, 2.0, 0.17, 0.05, "rsteel", 6, 0.02), rod([0.3, -0.25, 2], [0.3, -0.25, 2.4], 0.016, 0.008, "rsteel", 5), dot("rred", 0.3, -0.25, 2.42, 0.045)];
  for (const [z, w] of [[1.55, 0.2], [1.85, 0.15]]) out.push(rod([0.3 - w, -0.25, z], [0.3 + w, -0.25, z], 0.013, 0.013, "rsteelB", 4), ...[-w, w].map((dx) => box("rwhite", 0.045, 0.045, 0.18, 0.3 + dx, -0.25, z - 0.09)));
  out.push(...dish([0.24, -0.34, 1.2], 0.2, -0.6, -1), ...[[-0.3, -0.8], [0.92, -0.7], [0.85, 0.2]].map(([x, y]) => rod([x, y, 0], [0.3, -0.25, 1.45], 0.007, 0.007, "fsoot", 4)),
    ...planks(0.66, -0.55, 0.36, 0.34), ...gabled(0.42, 0.9, -0.55, 0.2, 0.34, 0.16, ["rmossB", "rmoss"], "rwoodB"), box("rglow", 0.07, 0.02, 0.07, 0.66, -0.61, 0.18), ...log([-0.7, -0.78, 0.09], [-0.2, -0.82, 0.09], 0.09), rock("rbaseB", -0.85, -0.05, 0.08, 0.14, 0.13, 0.12, rng, 0.3, 0), rock("rmoss", -0.85, -0.05, 0.19, 0.11, 0.1, 0.05, rng, 0.3, 1));
  return out;
};
const rlyPath: Draw = (rng) => {
  const out = [...forest(rng), ...[-0.2, 0.2].map((x) => box("rwoodB", 0.06, 1.96, 0.03, x, 0, 0)), ...Array.from({ length: 12 }, (_, i) => box(i % 3 ? "rwood" : "rwoodC", 0.54, 0.145, 0.03, (rng() - 0.5) * 0.04, -0.9 + i * 0.163, 0.03))];
  for (const y of [-0.75, 0.05, 0.8]) out.push(box("rbase", 0.18, 0.18, 0.09, 0.58, y, 0), rod([0.58, y, 0], [0.58, y, 1.15], 0.042, 0.032, "rwoodB", 6), box("rwoodC", 0.34, 0.06, 0.06, 0.58, y, 1.05), rod([0.58, y, 0.82], [0.46, y, 1.05], 0.016, 0.016, "rwoodB", 4), ...[-0.13, 0.13].flatMap((dx) => [cyl("rwhite", 0.035, 0.08, 0.58 + dx, y, 1.11, 8), dot("rglow", 0.58 + dx, y, 1.21, 0.025)]));
  for (const dx of [-0.13, 0.13]) out.push(rod([0.58 + dx, -0.75, 1.17], [0.58 + dx, 0.05, 1.11], 0.007, 0.007, "fsoot", 4), rod([0.58 + dx, 0.05, 1.11], [0.58 + dx, 0.8, 1.17], 0.007, 0.007, "fsoot", 4));
  out.push(...lampAt(-0.42, -0.4, 0.42, "rsteelB", "rglow"), ...lampAt(-0.42, 0.45, 0.42, "rsteelB", "rglow"), ...fir(-0.75, 0.05, 0.85), ...[[0.72, -0.4], [-0.62, -0.75], [0.68, 0.48]].map(([x, y]) => rock("rmossB", x, y, 0.08, 0.16, 0.14, 0.11, rng, 0.3, 1)), box("rpanel", 0.2, 0.16, 0.28, 0.8, -0.75, 0), box("rglow", 0.08, 0.02, 0.06, 0.8, -0.84, 0.16));
  return out;
};
const rlyFire: Draw = (rng) => {
  const out = [...forest(rng), cyl("rbaseB", 0.72, 0.035, 0, 0, 0, 12), cyl("fsoot", 0.24, 0.03, 0, 0, 0.035, 10)];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; out.push(rock(i % 2 ? "rbase" : "rbaseB", Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.09, 0.09, 0.09, 0.07, rng, 0.2, 1)); }
  out.push(...log([-0.17, -0.08, 0.08], [0.17, 0.08, 0.08], 0.04), ...log([-0.08, 0.17, 0.11], [0.08, -0.17, 0.11], 0.04), cyl("molten", 0.13, 0.24, 0, 0, 0.1, 6, 0.01), cyl("moltenB", 0.07, 0.3, 0.02, -0.02, 0.1, 5, 0.01));
  for (const a of [0.5, 2.6, 4.7]) out.push(rod([Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.03], [0, 0, 0.86], 0.02, 0.018, "rwoodB", 5));
  out.push(rod([0, 0, 0.84], [0, 0, 0.55], 0.007, 0.007, "fsoot", 4), cyl("firon", 0.11, 0.13, 0, 0, 0.42, 10, 0.13), ring("fsoot", 0.135, 0, 0, 0.54, 0.025, 10));
  out.push(...log([-0.62, -0.32, 0.11], [-0.62, 0.36, 0.11], 0.11), ...log([0.62, -0.32, 0.11], [0.62, 0.36, 0.11], 0.11), ...log([-0.34, 0.66, 0.11], [0.34, 0.66, 0.11], 0.11));
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) { const x = 0.4 + i * 0.13 + row * 0.065, z = 0.07 + row * 0.11; out.push(...log([x, -0.86, z], [x, -0.62, z], 0.062)); }
  return [...out, box("rwoodC", 0.2, 0.2, 0.16, -0.55, -0.66, 0), box("rsteel", 0.14, 0.03, 0.09, -0.55, -0.66, 0.2), rod([-0.55, -0.66, 0.2], [-0.34, -0.7, 0.36], 0.018, 0.018, "rwoodB", 4), ...fir(-0.78, 0.75, 0.75), ...fir(0.8, 0.72, 0.5)];
};
const RELAY_STYLE: OutpostStyle = {
  turret: (rng) => {
    const z = 1.45, out: Primitive[] = [box("rbase", 0.84, 0.84, 0.16, 0, 0, 0), box("rbaseB", 0.76, 0.76, 0.04, 0, 0, 0.16)];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([a * 0.34, b * 0.34, 0.18], [a * 0.25, b * 0.25, z], 0.05, 0.04, "rwoodB", 6));
    for (const [h, w] of [[0.2, 0.33], [0.62, 0.3], [1.04, 0.27]]) for (const k of [-1, 1]) out.push(rod([-w, k * w, h], [w - 0.03, k * (w - 0.03), h + 0.4], 0.018, 0.018, "rsteelB", 4), rod([k * w, -w, h], [k * (w - 0.03), w - 0.03, h + 0.4], 0.018, 0.018, "rsteelB", 4));
    out.push(box("rwood", 0.36, 0.36, 0.34, 0, 0, 0.18), box("rglow", 0.1, 0.02, 0.14, 0, -0.19, 0.2), box("rwoodB", 0.8, 0.8, 0.07, 0, 0, z), box("rpanelB", 0.56, 0.56, 0.12, 0, 0, z + 0.07), box("rglow", 0.5, 0.5, 0.26, 0, 0, z + 0.19), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box("rsteelB", 0.06, 0.06, 0.3, a * 0.25, b * 0.25, z + 0.19))), box("rsteelB", 0.03, 0.53, 0.26, 0, 0, z + 0.19), box("rsteelB", 0.53, 0.03, 0.26, 0, 0, z + 0.19), box("rwood", 0.68, 0.68, 0.07, 0, 0, z + 0.45));
    const c: Vec3[] = [[-0.46, -0.46, z + 0.5], [0.46, -0.46, z + 0.5], [0.46, 0.46, z + 0.5], [-0.46, 0.46, z + 0.5]], apex: Vec3 = [0, 0, z + 0.88];
    for (let i = 0; i < 4; i++) out.push(...face(i % 2 ? "rmoss" : "rmossB", [c[i], c[(i + 1) % 4], apex], 0.05), rod(c[i], apex, 0.022, 0.022, "rwoodB", 4));
    out.push(rod(apex, [0, 0, z + 1.4], 0.02, 0.01, "rsteel", 5), rock("rred", 0, 0, z + 1.43, 0.045, 0.045, 0.045, () => 0.5, 0, 1), ...dish([0.02, -0.42, 0.9], 0.26, -0.5, -1), rod([0.02, -0.25, 0.9], [0.02, -0.42, 0.9], 0.03, 0.03, "rsteelB", 5), rock("rmoss", -0.32, -0.36, 0.2, 0.12, 0.1, 0.06, rng, 0.3, 1));
    return out;
  },
  soil: "rsoil",
  spots: ["rmoss", "rmossB", "rsoil", "rmoss"],
  open(rng, roll, spot) {
    if (roll < 0.3) return fir(spot() * 0.5, spot() * 0.5, 0.65 + rng() * 0.55);
    return roll < 0.38 ? [rock("rmoss", spot(), spot(), 0.06, 0.18, 0.15, 0.11, rng, 0.3, 1)] : [];
  },
  way(rng, square, spot) {
    const out: Primitive[] = [box("cinder", 1, 1, 0.01, 0, 0, 0.004)];
    if (square) for (let i = 0; i < 4; i++) out.push(box(rng() < 0.5 ? "rbase" : "rsteelB", 0.46, 0.46, 0.012, ((i % 2) - 0.5) * 0.49, (Math.floor(i / 2) - 0.5) * 0.49, 0.012));
    else for (let i = 0; i < 5; i++) out.push(flat(rng() < 0.6 ? "rbase" : "rmossB", 0.07 + rng() * 0.08, 0.016 + i * 0.0002, 0.003, 8, spot(), spot()));
    return out;
  },
  fence(_rng, x0, x1) {
    const len = x1 - x0, n = Math.max(1, Math.round(len / 0.5)), w = len / n, out: Primitive[] = [box("rbase", len, 0.1, 0.16, (x0 + x1) / 2, 0, 0)];
    for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w; out.push(rod([x, 0, 0], [x, 0, 0.72], 0.022, 0.02, "rsteelB", 5), rod([x, 0, 0.7], [x, -0.07, 0.82], 0.012, 0.012, "rsteelB", 4)); }
    for (const [y, z] of [[0, 0.3], [0, 0.46], [0, 0.62], [-0.07, 0.82]]) out.push(rod([x0, y, z], [x1, y, z], 0.007, 0.007, "rsteelB", 4));
    return out;
  },
  post: () => [rod([0, 0, 0], [0, 0, 0.88], 0.05, 0.04, "rsteelB", 7), box("rglow", 0.08, 0.08, 0.08, 0, 0, 0.88), box("rpanelB", 0.12, 0.12, 0.04, 0, 0, 0.96)],
  gate(rng) {
    const out = [...RELAY_STYLE.fence(rng, -1, -0.76), ...RELAY_STYLE.fence(rng, 0.76, 1)];
    for (const x of [-0.68, 0.68]) out.push(box("rbase", 0.3, 0.34, 0.22, x, 0, 0), box("rwoodB", 0.17, 0.2, 0.98, x, 0, 0.2), rod([x, 0, 0.82], [x - Math.sign(x) * 0.3, 0, 1.13], 0.03, 0.03, "rwoodC", 4), rod([x, -0.11, 0.66], [x, -0.2, 0.66], 0.012, 0.012, "rsteelB", 4), box("rglow", 0.09, 0.09, 0.12, x, -0.22, 0.54), box("rsteelB", 0.12, 0.12, 0.03, x, -0.22, 0.66));
    out.push(box("rwoodB", 1.64, 0.14, 0.11, 0, 0, 1.14), ...gabled(-0.92, 0.92, 0, 0.26, 1.25, 0.24, ["rmossB", "rmoss"], "rwoodB"), box("rwoodC", 0.52, 0.05, 0.19, 0, -0.09, 0.92), ...[-0.14, 0, 0.14].map((x, i) => box(i === 1 ? "rred" : "rglow", 0.06, 0.02, 0.06, x, -0.125, 0.99)), rod([0.62, 0, 1.35], [0.62, 0, 1.85], 0.012, 0.008, "rsteel", 4), rock("rred", 0.62, 0, 1.87, 0.035, 0.035, 0.035, () => 0.5, 0, 1));
    out.push(box("rsteelB", 0.1, 0.1, 0.46, -0.5, -0.06, 0));
    for (let i = 0; i < 6; i++) out.push(box(i % 2 ? "rred" : "rwhite", 0.18, 0.06, 0.07, -0.46 + i * 0.18, -0.08, 0.4));
    return out;
  },
};


export function silo(x: number, y: number, z: number, h: number, r: number, role = "lmetal"): Primitive[] {
  const out: Primitive[] = [cyl("lmetalB", r * 1.1, 0.12, x, y, z, 14), cyl(role, r, h, x, y, z + 0.1, 14), ring("lmetalB", r * 1.05, x, y, z + h * 0.35, 0.05, 14), ring("lorange", r * 1.04, x, y, z + h * 0.8, 0.09, 14), cyl("lwallC", r, r * 0.6, x, y, z + h + 0.1, 14, r * 0.25)];
  for (const s of [-0.07, 0.07]) out.push(rod([x + s, y - r - 0.03, z], [x + s, y - r - 0.03, z + h + 0.15], 0.012, 0.012, "ldark", 4));
  for (let k = 0.18; k < h; k += 0.16) out.push(rod([x - 0.07, y - r - 0.03, z + k], [x + 0.07, y - r - 0.03, z + k], 0.01, 0.01, "ldark", 4));
  return out;
}
export const vent = (x: number, y: number, z: number): Primitive[] => [box("lmetal", 0.46, 0.46, 0.16, x, y, z), cyl("ldark", 0.17, 0.03, x, y, z + 0.16, 12), box("lmetalB", 0.34, 0.04, 0.02, x, y, z + 0.19), box("lmetalB", 0.04, 0.34, 0.02, x, y, z + 0.19)];
export function domeOf(x: number, y: number, z: number, r: number): Primitive[] {
  const profile: [number, number][] = Array.from({ length: 7 }, (_, i) => [Math.cos((i / 6) * Math.PI / 2) * r, Math.sin((i / 6) * Math.PI / 2) * r]);
  const out: Primitive[] = [{ shape: "lathe", sides: 20, role: "lwallC", pos: [x, y, z], profile }];
  for (let i = 0; i < 5; i++) { const a = (i / 6) * Math.PI / 2, b = ((i + 1) / 6) * Math.PI / 2, p = (t: number, dx: number): Vec3 => [x + dx, y - Math.cos(t) * (r + 0.02), z + Math.sin(t) * (r + 0.02)]; out.push(...face("lglass", [p(a, -0.13), p(a, 0.13), p(b, 0.13), p(b, -0.13)], 0.03)); }
  return out;
}
const sand = (rng: Rng): Primitive[] => [...ground(rng, "lsand", ["lsand", "sandC", "sandB"], 12), box("lslab", 1.7, 1.7, 0.02, 0, 0, 0.012)];
const labTanks: Draw = (rng) => {
  const out = sand(rng);
  for (const [y, z] of [[-0.42, 0.34], [0.34, 0.34]]) {
    out.push(rod([-0.72, y, z], [0.5, y, z], 0.28, 0.28, "lwallC", 16), ...[-0.72, 0.5].map((x) => rod([x - 0.06, y, z], [x + 0.06, y, z], 0.22, 0.22, "lmetal", 16)), rod([-0.2, y, z], [-0.08, y, z], 0.29, 0.29, "lorange", 16));
    for (const x of [-0.5, 0.3]) out.push(box("lmetalB", 0.12, 0.44, 0.2, x, y, 0));
    out.push(...pipe([[0.15, y, z + 0.26], [0.15, y, 0.86], [1.3, y, 0.86]], 0.055, "lmetal"));
  }
  return [...out, ...crates(-0.7, 0.8, "lmetal", "lorange", rng)];
};
const labPod: Draw = (rng) => {
  const out = [...sand(rng), box("lmetalB", 1.5, 1.0, 0.18, -0.1, 0.05, 0)];
  for (let i = 0; i < 4; i++) out.push(rock("lgreen", -0.6 + i * 0.33, 0.05, 0.28, 0.14, 0.3, 0.12, rng, 0.3, 1));
  const p = (k: number, x: number): Vec3 => { const a = (k / 8) * Math.PI; return [x, 0.05 - Math.cos(a) * 0.5, 0.18 + Math.sin(a) * 0.55]; };
  for (const x of [-0.84, -0.47, -0.1, 0.27, 0.64]) for (let k = 0; k < 8; k++) out.push(rod(p(k, x), p(k + 1, x), 0.03, 0.03, "lwallC", 6));
  for (const k of [0, 2, 4, 6, 8]) out.push(rod(p(k, -0.84), p(k, 0.64), 0.018, 0.018, "lwallB", 4));
  for (let k = 4; k < 8; k++) out.push(...face("lglass", [p(k, -0.84), p(k + 1, -0.84), p(k + 1, 0.64), p(k, 0.64)], 0.012));
  out.push(box("lwall", 0.66, 1.05, 0.7, 0.98, 0.05, 0), box("lorange", 0.68, 1.07, 0.06, 0.98, 0.05, 0.5));
  return out;
};
const labServers: Draw = (rng) => {
  const out = sand(rng);
  for (let i = 0; i < 3; i++) {
    const x = -0.7 + i * 0.44;
    out.push(box("lmetalB", 0.36, 0.66, 0.74, x, 0.14, 0.02), box("ldark", 0.28, 0.02, 0.6, x, -0.2, 0.08), ...[0.15, 0.27, 0.39, 0.51].map((z, j) => box((i + j) % 3 ? "lglass" : "lgreen", 0.2, 0.02, 0.035, x, -0.215, z)));
  }
  for (const x of [-0.93, 0.41]) for (const y of [-0.34, 0.6]) out.push(rod([x, y, 0], [x, y, 0.96], 0.028, 0.028, "lmetal", 5));
  out.push(box("lwallC", 1.48, 1.12, 0.06, -0.26, 0.13, 0.96), box("lorange", 1.5, 0.05, 0.07, -0.26, -0.43, 0.955), ...[-0.62, -0.26, 0.1].map((x) => box("lsolar", 0.3, 0.9, 0.02, x, 0.13, 1.02)));
  out.push(cyl("lmetalB", 0.28, 0.14, 0.7, 0.2, 0, 14), cyl("lwall", 0.26, 0.5, 0.7, 0.2, 0.14, 14, 0.2), ring("lorange", 0.235, 0.7, 0.2, 0.42, 0.06, 14), cyl("ldark", 0.17, 0.03, 0.7, 0.2, 0.64, 14), box("lmetal", 0.3, 0.035, 0.015, 0.7, 0.2, 0.675, 0.5), box("lmetal", 0.3, 0.035, 0.015, 0.7, 0.2, 0.675, 2.07));
  out.push(...pipe([[0.36, 0.4, 0.3], [0.56, 0.4, 0.3], [0.62, 0.3, 0.3]], 0.045, "lglassB"));
  return [...out, ...crates(0.3, -0.72, "lwallB", "lmetalB", rng)];
};
const labSolar: Draw = (rng) => {
  const out = sand(rng);
  for (const y of [-0.66, 0.12]) for (const x of [-0.62, 0, 0.62]) {
    const p = (u: number, v: number, d = 0): Vec3 => [x + u * 0.29, y + v * 0.6, 0.2 + v * 0.36 + d];
    out.push(...face("lwallC", [p(-1, 0), p(1, 0), p(1, 1), p(-1, 1)], 0.04), ...[[-0.92, -0.04, 0.04, 0.47], [0.04, 0.92, 0.04, 0.47], [-0.92, -0.04, 0.53, 0.96], [0.04, 0.92, 0.53, 0.96]].flatMap(([u0, u1, v0, v1]) => face("lsolar", [p(u0, v0, 0.03), p(u1, v0, 0.03), p(u1, v1, 0.03), p(u0, v1, 0.03)], 0.015)));
    out.push(rod([x, y + 0.4, 0], [x, y + 0.4, 0.42], 0.035, 0.035, "lmetalB", 5), rod([x, y + 0.12, 0], [x, y + 0.12, 0.25], 0.025, 0.025, "lmetalB", 5));
  }
  out.push(box("lwall", 0.3, 0.2, 0.3, 0.72, 0.84, 0), box("lgreen", 0.16, 0.02, 0.05, 0.72, 0.735, 0.2), box("lorange", 0.32, 0.22, 0.04, 0.72, 0.84, 0.3), ...pipe([[-0.62, 0.84, 0.04], [0.6, 0.84, 0.04]], 0.025, "ldark"));
  return [...out, ...lampAt(-0.85, 0.84, 0.45, "lmetalB", "lglass"), rock("sandC", -0.3, 0.86, 0, 0.18, 0.12, 0.07, rng, 0.1, 1)];
};
const labDish: Draw = (rng) => [
  ...sand(rng), ...silo(-0.45, 0.3, 0, 1.9, 0.34), ...silo(0.35, 0.45, 0, 1.3, 0.3, "lwall"), ...pipe([[-0.45, 0.3, 1.4], [-0.45, -0.35, 1.4], [0.35, -0.35, 1.0], [0.35, 0.45, 1.0]], 0.055, "lmetalB"),
  ...lattice(0.55, -0.5, 0, 2.3, 0.16, 0.05, "lmetal", 6, 0.018), ...dish([0.55, -0.55, 1.8], 0.24, -0.4, -1, "lwallC", "lmetalB"), rock("lorange", 0.55, -0.5, 2.34, 0.05, 0.05, 0.05, rng, 0, 1), ...crates(-0.6, -0.6, "lmetal", "lorange", rng),
];
const labWalk: Draw = (rng) => {
  const out = [...sand(rng), box("lslabB", 0.7, 2, 0.02, 0, 0, 0.022), box("lorange", 0.05, 1.9, 0.005, -0.38, 0, 0.042), box("lorange", 0.05, 1.9, 0.005, 0.38, 0, 0.042)];
  for (const y of [-0.66, 0, 0.66]) {
    const p = (k: number): Vec3 => { const a = (k / 8) * Math.PI; return [-Math.cos(a) * 0.52, y, 0.55 + Math.sin(a) * 0.36]; };
    out.push(...[-0.52, 0.52].map((x) => rod([x, y, 0], [x, y, 0.55], 0.04, 0.035, "lwallC", 6)), ...Array.from({ length: 8 }, (_, k) => rod(p(k), p(k + 1), 0.033, 0.033, "lwallC", 6)), box("lglass", 0.09, 0.09, 0.05, 0, y, 0.84));
  }
  out.push(...[-0.36, 0.36].map((x) => rod([x, -0.66, 0.815], [x, 0.66, 0.815], 0.015, 0.015, "lwallB", 4)));
  for (const x of [-0.76, 0.76]) for (const y of [-0.34, 0.34]) out.push(box("lwall", 0.24, 0.42, 0.14, x, y, 0), ...[-0.1, 0.1].map((d) => rock(d > 0 ? "lleaf" : "lleafB", x, y + d, 0.18, 0.11, 0.12, 0.1, rng, 0.25, 1)));
  return out;
};
const labCore: Draw = (rng) => {
  const out = [...sand(rng), cyl("lslabB", 0.86, 0.04, 0, 0, 0.02, 24), ring("lorange", 0.8, 0, 0, 0.045, 0.02, 24), cyl("lslab", 0.74, 0.02, 0, 0, 0.05, 24), cyl("lwallC", 0.56, 0.14, 0, 0, 0.05, 20), cyl("lwater", 0.48, 0.02, 0, 0, 0.18, 20), cyl("lmetalB", 0.26, 0.2, 0, 0, 0.18, 14), cyl("lglass", 0.13, 0.9, 0, 0, 0.38, 12), cyl("lwaterB", 0.07, 0.94, 0, 0, 0.38, 8)];
  for (const z of [0.6, 0.86, 1.12]) out.push(...Array.from({ length: 16 }, (_, i): Primitive => { const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2, r = z === 0.86 ? 0.3 : 0.23; return rod([Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(b) * r, Math.sin(b) * r, z], 0.028, 0.028, z === 0.86 ? "lorange" : "lwallC", 5); }));
  for (const a of [0.55, 2.65, 4.75]) {
    const at = (r: number, z: number): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, z];
    out.push(rod(at(0.62, 0.05), at(0.66, 0.6), 0.075, 0.06, "lwallC", 6), rod(at(0.66, 0.6), at(0.5, 1.14), 0.06, 0.045, "lwallC", 6), rod(at(0.5, 1.14), at(0.24, 1.42), 0.045, 0.03, "lwallC", 6), box("lorange", 0.16, 0.16, 0.08, ...at(0.645, 0.3), a));
  }
  out.push(cyl("lwallC", 0.2, 0.09, 0, 0, 1.32, 12, 0.12), rock("lwaterB", 0, 0, 1.52, 0.09, 0.09, 0.11, () => 0.5, 0, 0));
  return out;
};
function labSpire(): Primitive[] {
  const out: Primitive[] = [cyl("lslabB", 0.46, 0.08, 0, 0, 0, 20), cyl("lmetalB", 0.3, 0.18, 0, 0, 0.08, 14), box("lmetal", 0.18, 0.06, 0.32, 0, -0.3, 0), box("lgreen", 0.14, 0.02, 0.035, 0, -0.335, 0.36), cyl("lwall", 0.21, 2.0, 0, 0, 0.2, 14, 0.14)];
  for (const a of [0.5, 2.6, 4.7]) {
    const at = (r: number, z: number): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, z];
    out.push(...face("lwallC", [at(0.16, 0.08), at(0.46, 0.08), at(0.19, 1.3)], 0.05), rod(at(0.46, 0.08), at(0.19, 1.3), 0.025, 0.02, "lorange", 5));
  }
  out.push(...[0.9, 1.5].map((z) => ring("lglass", 0.19, 0, 0, z, 0.06, 14)), cyl("lwallC", 0.2, 0.14, 0, 0, 2.12, 16, 0.42), cyl("lglass", 0.42, 0.24, 0, 0, 2.26, 16, 0.46), cyl("lwallC", 0.5, 0.08, 0, 0, 2.5, 16), ring("lorange", 0.505, 0, 0, 2.52, 0.035, 16), cyl("lwallB", 0.34, 0.14, 0, 0, 2.58, 16, 0.12));
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; out.push(rod([Math.cos(a) * 0.43, Math.sin(a) * 0.43, 2.26], [Math.cos(a) * 0.47, Math.sin(a) * 0.47, 2.5], 0.014, 0.014, "ldark", 4)); }
  out.push(rod([0, 0, 2.7], [0, 0, 3.45], 0.025, 0.01, "lmetalB", 5), ...[2.95, 3.15].map((z) => ring("lmetal", z > 3 ? 0.07 : 0.1, 0, 0, z, 0.025, 10)), rock("lorange", 0, 0, 3.47, 0.045, 0.045, 0.045, () => 0.5, 0, 1));
  return out;
}
const LAB_STYLE: OutpostStyle = {
  turret: () => labSpire(),
  soil: "lsand",
  spots: ["lsand", "sandC", "sandB", "lsand"],
  open(rng, roll, spot) {
    if (roll < 0.1) return [box("lslabB", 0.56, 0.56, 0.02, spot() * 0.3, spot() * 0.3, 0.01), ...vent(spot() * 0.3, spot() * 0.3, 0.02)];
    if (roll < 0.16) return crates(spot() * 0.5, spot() * 0.5, "lmetal", "lorange", rng);
    return roll < 0.21 ? pipe([[-0.4, spot() * 0.5, 0.09], [0.4, spot() * 0.5, 0.09]], 0.07, "lmetal") : [];
  },
  way(rng, square, spot) {
    const out: Primitive[] = [box("lslabB", 1, 1, 0.01, 0, 0, 0.004)];
    if (square) for (let i = 0; i < 4; i++) out.push(box("lslab", 0.47, 0.47, 0.012, ((i % 2) - 0.5) * 0.49, (Math.floor(i / 2) - 0.5) * 0.49, 0.012));
    else out.push(box("lslab", 0.8, 0.8, 0.012, spot() * 0.03, spot() * 0.03, 0.012), ...(rng() < 0.3 ? [flat("lsand", 0.14, 0.027, 0.003, 8, spot(), spot())] : []));
    return out;
  },
  fence(_rng, x0, x1) {
    const len = x1 - x0, mid = (x0 + x1) / 2, n = Math.max(1, Math.round(len / 0.5));
    return [box("lmetalB", len, 0.17, 0.1, mid, 0, 0), box("lwall", len, 0.12, 0.6, mid, 0, 0.1), box("lglass", len, 0.135, 0.05, mid, 0, 0.56), box("lwallC", len, 0.19, 0.07, mid, 0, 0.7), ...Array.from({ length: n }, (_, i) => box("lwallB", 0.07, 0.165, 0.6, x0 + ((i + 0.5) * len) / n, 0, 0.1))];
  },
  post: () => [box("lwallB", 0.26, 0.26, 0.84, 0, 0, 0), box("lmetalB", 0.3, 0.3, 0.06, 0, 0, 0.84), rod([0, 0, 0.9], [0, 0, 1.15], 0.025, 0.025, "lmetalB", 5), box("lorange", 0.14, 0.14, 0.1, 0, 0, 1.15), box("lwallC", 0.2, 0.2, 0.04, 0, 0, 1.25)],
  gate(rng) {
    const out = [...LAB_STYLE.fence(rng, -1, -0.8), ...LAB_STYLE.fence(rng, 0.8, 1)];
    for (const x of [-0.66, 0.66]) out.push(box("lwall", 0.34, 0.4, 1.35, x, 0, 0), box("lglass", 0.06, 0.42, 0.9, x, 0, 0.25), box("lwallC", 0.42, 0.48, 0.09, x, 0, 1.35));
    out.push(box("lmetalB", 1.0, 0.24, 0.16, 0, 0, 1.16), box("lgreen", 0.5, 0.26, 0.05, 0, 0, 1.21), box("lmetal", 0.34, 0.07, 0.62, -0.4, 0, 0), box("lmetal", 0.34, 0.07, 0.62, 0.4, 0, 0), box("lorange", 0.34, 0.085, 0.06, -0.4, 0, 0.42), box("lorange", 0.34, 0.085, 0.06, 0.4, 0, 0.42));
    return out;
  },
};

export const LATE_BLOCKS: Readonly<Record<string, Draw>> = {
  fdyOre, fdyCast, fdyBoiler, fdyHead, fdyCool, fdyRails, fdyFire,
  rlyBattery, rlyWorkshop, rlyPump, rlyDishes, rlyPines, rlyPath, rlyFire,
  labTanks, labPod, labServers, labSolar, labDish, labWalk, labCore,
};
export const LATE_STYLES = { foundry_hills: FOUNDRY_STYLE, relay_station: RELAY_STYLE, hidden_lab: LAB_STYLE };
