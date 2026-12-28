/**
 * Research, age 6: the thinking machine as the end of a wing of the laboratory (`Body.head`, `brain6`). The tower comes
 * down with its rounded front; before it a low glass hall holds the computer cabinets, and the giant sphere sits in the
 * round opening of its roof. Pure.
 */
import { beam, box, bush, cable, cyl, moved, planter, portal, type Primitive, rock, rod, type Rng, round, type Plan, slab, spun, TAU, turned, type Vec3, Q } from "./electricTools.ts";
import { head, hallRows } from "./headTools.ts";
import type { Model } from "./researchTools.ts";
import { RESEARCH5 } from "./research5.ts";

/** The middle of the sphere, along y. */
const C = -1.0;
/** The outline of the glass hall, grown by `g`: its front corners round. */
const outline = (g: number): Plan => round([-1.2, 1.2, -1.9, 0.4], [0.5, 0.05, 0.05, 0.5], g);
/** A band along the walls of the hall: the front and the two sides. */
const course = (role: string, z0: number, z1: number, g: number, deep = 0.09): Primitive[] => {
  const a = outline(g), b = outline(g - deep);
  return a.flatMap((p, i) => {
    const j = (i + 1) % a.length, q = a[j];
    if (p[1] > 0.3 && q[1] > 0.3 || Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.01) return [];
    return [slab(role, [p, q, b[j], b[i]], z0, z1)];
  });
};

/** A computer cabinet facing N, 1.45 high: lamps, its screen with a green wave, two reels, vents. */
function cabinet(w: number, seed: number): Primitive[] {
  const r: [number, number, number, number] = [-w / 2, w / 2, -0.22, 0.22], h = 1.39;
  const out: Primitive[] = [slab("nav6", round(r, 0.08), 0, 0.09), slab("shell6", round(r, 0.1, -0.012), 0.09, h), slab("brass5", round(r, 0.1, 0.012), h - 0.11, h - 0.075), slab("shell6C", round(r, 0.08, -0.04), h, h + 0.06), box("ind6", w - 0.08, 0.03, h - 0.3, 0, -0.222, 0.15)];
  // the two reels
  for (const x of [-0.09, 0.09]) out.push(rod([x, -0.23, 1.1], [x, -0.258, 1.1], 0.078, 0.078, "chr6", 10), rod([x, -0.255, 1.1], [x, -0.272, 1.1], 0.027, 0.027, "nav6", 8), beam("nav6", [x - 0.05, -0.264, 1.07], [x + 0.05, -0.264, 1.13], 0.012));
  // the dark screen and its wave
  out.push(box("chr6", w - 0.1, 0.03, 0.34, 0, -0.245, 0.64), box("nav6", w - 0.15, 0.025, 0.29, 0, -0.264, 0.665));
  const at = (i: number): Vec3 => [-(w - 0.2) / 2 + (i * (w - 0.2)) / 6, -0.285, 0.81 + Math.sin(i * 1.9 + seed) * 0.085];
  for (let i = 0; i < 6; i++) out.push(beam("min6", at(i), at(i + 1), 0.022));
  // rows of lamps, the slots below
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) out.push(box(["amb6", "glow6", "min6", "cor6", "lit6"][(i * 3 + j * 2 + seed) % 5], 0.045, 0.025, 0.045, -0.12 + i * 0.08, -0.246, 0.44 + j * 0.09));
  out.push(...[0, 1, 2].map((i) => box("chr6B", w - 0.14, 0.025, 0.028, 0, -0.246, 0.2 + i * 0.065)));
  return out;
}

/** The giant sphere: a net of cyan about a bright heart, rings of brass. */
function sphere(rng: Rng): Primitive[] {
  const R = 0.62, Z = 2.75, p = (a: number, t: number): Vec3 => [Math.cos(a) * Math.cos(t) * R, C + Math.sin(a) * Math.cos(t) * R, Z + Math.sin(t) * R];
  const hoop = (role: string, z: number, r: number, w: number, n = 20) => Array.from({ length: n }, (_, i) => beam(role, [Math.cos((i / n) * TAU) * r, C + Math.sin((i / n) * TAU) * r, z], [Math.cos(((i + 1) / n) * TAU) * r, C + Math.sin(((i + 1) / n) * TAU) * r, z], w));
  const out: Primitive[] = [];
  for (let i = 0; i < 10; i++) for (let j = 0; j < 7; j++) out.push(beam(i % 2 ? "glow6" : "glass6", p((i / 10) * TAU, -1.4 + j * 0.4), p((i / 10) * TAU, -1.0 + j * 0.4), 0.025));
  for (const t of [-0.9, -0.45, 0.45, 0.9]) out.push(...hoop("glass6C", Z + Math.sin(t) * R, Math.cos(t) * R, 0.02, 16));
  out.push(...hoop("brass5", Z, R + 0.025, 0.065, 24), rock("glass6C", 0, C, Z, 0.34, 0.34, 0.36, rng, 0.35, 1), rock("lit6", 0, C - 0.27, Z + 0.1, 0.13, 0.13, 0.13, rng, 0.2, 1), rock("glow6", 0.24, C - 0.2, Z - 0.14, 0.12, 0.12, 0.12, rng, 0.2, 1));
  out.push(cyl("brass5", 0.14, 0.07, 0, C, Z + R - 0.03, 10), rod([0, C, Z + R], [0, C, Z + R + 0.34], 0.025, 0.012, "brass5", 6), rock("amb6", 0, C, Z + R + 0.37, 0.065, 0.065, 0.065, rng, 0, 1), cyl("brass5", 0.16, 0.08, 0, C, Z - R - 0.04, 10));
  // the collar of indigo in the roof, the struts that hold the sphere
  out.push(...spun([[0.68, 1.93], [0.56, 2.2]], 20, (i) => i % 2 ? "ind6" : "ind6C", 0, C), ...hoop("brass5", 2.2, 0.56, 0.05), ...hoop("glow6", 2.0, 0.672, 0.025));
  for (let i = 0; i < 4; i++) { const a = Q / 2 + i * Q; out.push(beam("brass5", [Math.cos(a) * 0.55, C + Math.sin(a) * 0.55, 2.18], p(a, -0.02), 0.045)); }
  return out;
}

/** The flat roof round the opening of the sphere, its rim of ivory edged with cyan. */
function roof(): Primitive[] {
  const o = outline(0), n = 32, hole = 0.6;
  /** Where the ray from the middle of the opening at angle a meets the outline. */
  const edge = (a: number): [number, number] => {
    const dx = Math.cos(a), dy = Math.sin(a);
    let best = 9;
    o.forEach((p, i) => {
      const q = o[(i + 1) % o.length], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) return;
      const t = (p[0] * ey - (p[1] - C) * ex) / den, u = (p[0] * dy - (p[1] - C) * dx) / den;
      if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.min(best, t);
    });
    return [dx * best, C + dy * best];
  };
  const inner = (a: number): [number, number] => [Math.cos(a) * hole, C + Math.sin(a) * hole];
  return [...Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; return slab("shell6B", [inner(a), edge(a), edge(b), inner(b)], 1.81, 1.9); }),
    ...course("shell6C", 1.8, 1.95, 0.03, 0.14), ...course("glow6", 1.95, 1.985, 0.045, 0.06), box("shell6C", 2.34, 0.12, 0.15, 0, 0.322, 1.8)];
}

export function brain(rng: Rng, LAB: Model = RESEARCH5.lab6): Primitive[] {
  const out: Primitive[] = [...hallRows(LAB, [0], 0, "End"), ...hallRows(LAB, [0], 1)];
  // the plinth and the lit floor
  out.push(slab("ind6B", outline(0.05), 0, 0.1), slab("shell6", outline(0), 0.1, 0.24), box("slab6C", 0.8, 1.9, 0.012, 0, -0.75, 0.24), ...[-0.4, 0.4].map((x) => box("glow6", 0.04, 1.9, 0.02, x, -0.75, 0.245)), ...[0, 1, 2, 3].map((i) => box("lit6", 0.34, 0.1, 0.018, 0, -1.45 + i * 0.47, 0.25)));
  // thin posts, the cyan line and the indigo lintel that run on from the tower's floors
  const posts: [number, number][] = [[-0.36, -1.87], [0.36, -1.87], [-0.72, -1.87], [0.72, -1.87], [-1.05, -1.75], [1.05, -1.75]];
  for (const s of [-1, 1]) for (const y of [-1.39, -0.73, -0.27, 0.32]) posts.push([s * 1.165, y]);
  out.push(...posts.flatMap(([x, y]) => [box("shell6C", 0.06, 0.06, 1.58, x, y, 0.23), box("brass5", 0.08, 0.08, 0.05, x, y, 0.24)]));
  out.push(...course("glow6", 0.99, 1.025, 0.012, 0.035), ...course("ind6", 1.66, 1.72, 0.012, 0.07), ...course("shell6C", 1.72, 1.8, 0.02), ...course("glow6", 1.77, 1.805, 0.035, 0.04));
  // the piers that close the notch against the round corners of the tower
  for (const s of [-1, 1]) out.push(box("ind6B", 0.18, 0.34, 0.1, s * 1.12, 0.52, 0), box("shell6", 0.14, 0.32, 1.85, s * 1.11, 0.5, 0.1), box("glow6", 0.15, 0.33, 0.035, s * 1.11, 0.5, 0.99));
  // the cabinets, two rows along y, turned outward
  const ys = [-1.45, -0.98, -0.51, -0.04];
  ys.forEach((y, i) => {
    for (const s of [-1, 1]) out.push(...moved(turned(cabinet(0.42, i * 2 + (s > 0 ? 1 : 0)), s * Q), s * 0.77, y, 0.24));
  });
  // the first two show a screen to the front as well
  for (const s of [-1, 1]) out.push(...moved(cabinet(0.42, 5 + s), s * 0.77, ys[0], 0.243));
  // the glowing threads from the sphere down to them
  for (const s of [-1, 1]) ys.forEach((y) => {
    const m: Vec3 = [s * 0.34, C + (y - C) * 0.35, 1.76];
    out.push(beam("glow6", [s * 0.1, C + (y - C) * 0.1, 2.16], m, 0.022), beam("glow6", m, [s * 0.66, y, 1.66], 0.022), box("brass5", 0.08, 0.08, 0.05, s * 0.66, y, 1.63));
  });
  // the way in, at the front
  out.push(...portal(0, -1.87, 0.46, 1.1, "ind6").slice(0, -1), box("slab6C", 0.62, 0.1, 0.06, 0, -1.91, 0));
  out.push(...roof(), ...sphere(rng));
  // two copper cables back into the tower, on their sockets
  for (const s of [-1, 1]) out.push(...cable([s * 0.55, C + 0.28, 2.9], [s * 0.5, 0.38, 3.0], 0.16, "cop6D", 0.04, 8), rod([s * 0.5, 0.26, 3.0], [s * 0.5, 0.42, 3.0], 0.09, 0.09, "brass5", 8), rod([s * 0.52, C + 0.32, 2.88], [s * 0.6, C + 0.25, 2.92], 0.07, 0.07, "brass5", 8));
  // behind the sphere: two cooling boxes and their fans, a few plants
  for (const s of [-1, 1]) {
    const x = s * 0.78, y = 0.02;
    out.push(box("shell6", 0.46, 0.4, 0.28, x, y, 1.89), box("ind6", 0.48, 0.42, 0.04, x, y, 2.17), cyl("chr6B", 0.15, 0.04, x, y, 2.21, 12), ...[0, 1].map((i) => box("nav6", 0.26, 0.035, 0.015, x, y, 2.25, i * Q + 0.4)), ...[0, 1, 2].map((i) => box("nav6", 0.02, 0.28, 0.035, x + s * 0.235, y, 1.95 + i * 0.065)));
    out.push(...planter(s * 0.95, -0.42, 1.9, 0.12, rng), ...planter(s * 0.86, -1.5, 1.9, 0.1, rng, "yel5"));
  }
  out.push(...planter(0, 0.08, 1.9, 0.15, rng), ...bush(-0.3, 0.16, 1.89, 0.11, rng), ...bush(0.3, 0.16, 1.89, 0.11, rng));
  return out;
}

export const RESEARCH6_HEADS: Record<string, Model> = { brain6: head(4, (rng) => brain(rng)) };
