/**
 * The yard of the quarter of research (seen from age 5 on): the great orrery of the central square, a covered way, the
 * sign, planters. Stone and brass, indigo, a little light. Pure.
 */
import { beam, box, cyl, disc, dome, curve, drawn, lamp, type Model, moved, one, type Primitive, rock, rod, round, type Rng, sheet, slab, spun, TAU, turned, type Vec3, vault } from "./electricTools.ts";

const even = () => 0.5;
const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, even, 0, 1);
/** A ring of brass about an upright axis, leaning by `tilt` toward the angle `to`. */
const orbit = (r: number, z: number, w: number, tilt = 0, to = 0, n = 32, role = "brass5"): Primitive[] => {
  const at = (i: number): Vec3 => { const a = (i / n) * TAU; return [Math.cos(a) * r, Math.sin(a) * r, z + Math.cos(a - to) * tilt]; };
  return Array.from({ length: n }, (_, i) => beam(role, at(i), at(i + 1), w));
};

// ---------- the great orrery: nothing standing beyond 1.42 ----------
function orrery(rng: Rng): Primitive[] {
  // the paving: rings of stone and indigo, the zodiac in lines of brass
  const out: Primitive[] = [slab("base5B", disc(2.48, 0, 0, 40), 0, 0.01), slab("cem", disc(2.4, 0, 0, 40), 0, 0.016), slab("ind6", disc(2.12, 0, 0, 40), 0, 0.02), slab("brass5", disc(1.82, 0, 0, 40), 0, 0.024), slab("slab6", disc(1.76, 0, 0, 40), 0, 0.028), slab("ind6C", disc(1.0, 0, 0, 32), 0, 0.031), slab("slab6C", disc(0.92, 0, 0, 32), 0, 0.034)];
  const flat = (role: string, x0: number, y0: number, x1: number, y1: number, w = 0.035) => beam(role, [x0, y0, 0.03], [x1, y1, 0.03], w);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, b = a + TAU / 24, c = Math.cos(a), s = Math.sin(a), x = Math.cos(b) * 1.97, y = Math.sin(b) * 1.97;
    out.push(flat("brass5", c * 1.0, s * 1.0, c * 2.38, s * 2.38));
    // a sign of its own in each house: dots and strokes of brass
    for (let j = 0; j <= i % 3; j++) out.push(cyl("brass5", 0.045, 0.012, x + Math.cos(b + 1.57) * (j - (i % 3) / 2) * 0.13, y + Math.sin(b + 1.57) * (j - (i % 3) / 2) * 0.13, 0.018, 8));
    if (i % 4 > 1) out.push(flat("cem", x - c * 0.09, y - s * 0.09, x + c * 0.09, y + s * 0.09, 0.025));
  }
  // the stepped foot and its column
  out.push(cyl("base5", 0.6, 0.12, 0, 0, 0.03, 24), cyl("cem", 0.48, 0.12, 0, 0, 0.15, 24), cyl("ind6", 0.36, 0.14, 0, 0, 0.27, 24, 0.28), cyl("brass5", 0.3, 0.05, 0, 0, 0.41, 24));
  for (let i = 0; i < 8; i++) out.push(box("brass5", 0.1, 0.02, 0.07, Math.cos((i / 8) * TAU) * 0.33, Math.sin((i / 8) * TAU) * 0.33, 0.3, (i / 8) * TAU + TAU / 4));
  out.push(rod([0, 0, 0.45], [0, 0, 1.32], 0.085, 0.055, "brass5B", 10), ...[0.6, 0.74, 0.88].map((z) => cyl("brass5", 0.14, 0.035, 0, 0, z, 16)));
  // the sun of amber, its rays
  const Z = 1.56;
  out.push(ball("amb6", 0, 0, Z, 0.3), ball("lit6", -0.06, -0.08, Z + 0.06, 0.24));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; out.push(beam("brass5", [Math.cos(a) * 0.32, Math.sin(a) * 0.32, Z], [Math.cos(a) * (i % 2 ? 0.4 : 0.47), Math.sin(a) * (i % 2 ? 0.4 : 0.47), Z], 0.035)); }
  // the arms and their planets
  for (const [r, a, z, role, k] of [[0.62, 4.1, 0.72, "cor6", 0.085], [0.86, 0.6, 0.9, "min6", 0.11], [1.08, 2.7, 1.14, "azu6", 0.14], [1.24, 5.4, 1.36, "red6", 0.11], [0.98, 3.55, 1.82, "ros6", 0.09]] as const) {
    const x = Math.cos(a) * r, y = Math.sin(a) * r, base = Math.min(z - 0.14, 1.26);
    out.push(beam("brass5", [0, 0, base], [x, y, base], 0.04), rod([x, y, base], [x, y, z], 0.022, 0.022, "brass5B", 6), ball(role, x, y, z, k * 1.35));
    if (role === "azu6") out.push(ball("shell6C", x + 0.2, y + 0.06, z + 0.1, 0.05), beam("brass5B", [x, y, z], [x + 0.2, y + 0.06, z + 0.1], 0.015), rock("gre6", x - 0.05, y - 0.08, z + 0.04, 0.09, 0.07, 0.07, rng, 0.3, 0));
    if (role === "red6") out.push(...moved(orbit(0.23, 0, 0.035, 0.06, 1, 16, "och6"), x, y, z));
  }
  // the great rings of the sphere
  out.push(...orbit(1.3, 1.02, 0.06, 0.24, 0.9, 40), ...orbit(1.3, 1.02, 0.028, 0.02, 0, 40, "ind6"), ...orbit(0.56, Z, 0.04, 0.36, 3.6, 28));
  for (const a of [1.9, 3.55, 5.75]) out.push(rod([Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0.03], [Math.cos(a) * 1.3, Math.sin(a) * 1.3, 1.02 + Math.cos(a - 0.9) * 0.24], 0.035, 0.028, "brass5", 8), cyl("ind6", 0.085, 0.09, Math.cos(a) * 1.29, Math.sin(a) * 1.29, 0.02, 10));
  // two curved benches
  for (const a0 of [0.35, 3.45]) {
    for (let i = 0; i < 6; i++) {
      const a = a0 + i * 0.16 + (a0 > 1 ? 0.65 : 0), c = Math.cos(a), s = Math.sin(a);
      out.push(box("crate5", 0.17, 0.22, 0.05, c * 1.28, s * 1.28, 0.2, a), box("crate5B", 0.05, 0.22, 0.18, c * 1.37, s * 1.37, 0.28, a));
      if (i % 5 === 0) out.push(box("ind6", 0.2, 0.08, 0.2, c * 1.29, s * 1.29, 0, a));
    }
  }
  return out;
}

// ---------- the covered way ----------
function gallery(_rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("base5B", round([-0.5, 0.5, -0.5, 0.5], 0), 0, 0.012), slab("brass5", round([-0.44, 0.44, -0.5, 0.5], 0), 0, 0.018), slab("slab6", round([-0.4, 0.4, -0.5, 0.5], 0), 0, 0.024), box("ind6C", 0.34, 0.34, 0.028, 0, 0, 0, TAU / 8), box("slab6C", 0.24, 0.24, 0.032, 0, 0, 0, TAU / 8)];
  for (const x of [-0.4, 0.4]) for (const y of [-0.4, 0.4]) out.push(cyl("cem", 0.07, 0.14, x, y, 0, 8), rod([x, y, 0.12], [x, y, 0.98], 0.032, 0.028, "brass5", 8), cyl("brass5B", 0.055, 0.05, x, y, 0.93, 8));
  for (const x of [-0.4, 0.4]) out.push(box("cem", 0.1, 0.94, 0.08, x, 0, 0.98), box("brass5", 0.11, 0.96, 0.025, x, 0, 1.06));
  out.push(...vault({ half: 0.46, z: 1.08, rise: 0.36, b0: -0.5, b1: 0.5, axis: "y", role: "ind6", rib: "brass5", stripe: "cem", glass: false }));
  return [...out, rod([0, 0, 1.44], [0, 0, 1.56], 0.02, 0.014, "brass5", 6), ball("brass5", 0, 0, 1.58, 0.055), rod([0, 0, 1.08], [0, 0, 0.92], 0.012, 0.012, "brass5B", 5), ball("amb6", 0, 0, 0.88, 0.065)];
}

// ---------- the sign at the gate: an arch of stone with its globe ----------
function sign(rng: Rng): Primitive[] {
  const arch = (role: string, half: number, z: number, rise: number, b0: number, b1: number) => drawn(role, [[half, 0], ...[...curve(half, z, rise, 12)].reverse(), [-half, 0]], "y", b0, b1);
  const out: Primitive[] = [box("base5", 0.86, 0.34, 0.1, 0, 0, 0), box("cem", 0.78, 0.28, 0.07, 0, 0, 0.1), arch("cem", 0.34, 0.72, 0.42, -0.08, 0.08), arch("ind6", 0.26, 0.7, 0.34, -0.1, 0.1)];
  for (const s of [-1, 1]) out.push(box("red5", 0.11, 0.2, 0.62, s * 0.34, 0, 0.1), box("cemB", 0.15, 0.24, 0.07, s * 0.34, 0, 0.72), ball("brass5", s * 0.34, 0, 0.86, 0.055));
  // the globe of brass on both faces
  for (const s of [-1, 1]) {
    const y = s * 0.13, z = 0.68, p = (i: number, kx: number): Vec3 => [Math.cos((i / 12) * TAU) * 0.18 * kx, y, z + Math.sin((i / 12) * TAU) * 0.18];
    for (let i = 0; i < 12; i++) out.push(beam("brass5", p(i, 1), p(i + 1, 1), 0.03), beam("brass5", p(i, 0.45), p(i + 1, 0.45), 0.018));
    out.push(beam("brass5", [-0.18, y, z], [0.18, y, z], 0.02), beam("brass5", [0, y, z - 0.18], [0, y, z + 0.18], 0.02), beam("brass5B", [-0.1, y, 0.36], [0.1, y, 0.36], 0.03), beam("brass5B", [0, y, 0.36], [0, y, 0.5], 0.03), ...[0, 1, 2, 3].map((i) => box("brass5", 0.06, 0.02, 0.04, -0.13 + i * 0.087, y, 0.22)));
  }
  out.push(rod([0, 0, 1.12], [0, 0, 1.24], 0.022, 0.016, "brass5", 6), ball("amb6", 0, 0, 1.28, 0.065), rock("leafC", -0.42, -0.2, 0.08, 0.09, 0.09, 0.08, rng, 0.2, 0), rock("leaf", 0.42, -0.19, 0.07, 0.08, 0.08, 0.07, rng, 0.2, 0));
  return out;
}

// ---------- planters ----------
const pot = (r: number, h: number): Primitive[] => [cyl("base5", r * 0.92, 0.05, 0, 0, 0, 12), cyl("cem", r * 0.8, h, 0, 0, 0.04, 12, r), cyl("brass5", r * 1.04, 0.035, 0, 0, h, 12), cyl("soil6", r * 0.9, 0.02, 0, 0, h + 0.035, 12), cyl("ind6", r * 0.92, 0.05, 0, 0, h * 0.45, 12, r * 0.95)];
function plantA(rng: Rng): Primitive[] {
  return [...pot(0.3, 0.26), rock("leaf", 0, 0, 0.48, 0.28, 0.28, 0.24, rng, 0.22, 1), rock("leafC", -0.08, -0.1, 0.62, 0.14, 0.14, 0.13, rng, 0.2, 0), ...[0, 1, 2, 3, 4].map((i) => ball("cem", Math.cos(i * 1.3 + 2.8) * 0.23, Math.sin(i * 1.3 + 2.8) * 0.23, 0.52 + (i % 2) * 0.1, 0.035))];
}
function plantB(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("base5", round([-0.44, 0.44, -0.27, 0.27], 0.18), 0, 0.05), slab("cem", round([-0.42, 0.42, -0.25, 0.25], 0.17), 0.05, 0.17), slab("brass5", round([-0.42, 0.42, -0.25, 0.25], 0.17, 0.012), 0.15, 0.19), slab("soil6", round([-0.37, 0.37, -0.2, 0.2], 0.13), 0.19, 0.2)];
  for (let i = 0; i < 21; i++) {
    const x = -0.3 + (i % 7) * 0.1 + (rng() - 0.5) * 0.05, y = -0.12 + Math.floor(i / 7) * 0.12, h = 0.36 + rng() * 0.14;
    out.push(beam("leafB", [x, y, 0.19], [x + (rng() - 0.5) * 0.07, y, h], 0.018), rock(i % 3 ? "ind6C" : "ind6", x, y, h + 0.02, 0.035, 0.035, 0.07, rng, 0.2, 0));
    if (i % 3 === 0) out.push(rock("leafC", x, y, 0.23, 0.07, 0.07, 0.05, rng, 0.2, 0));
  }
  return out;
}
function plantC(rng: Rng): Primitive[] {
  return [...pot(0.25, 0.22), rod([0, 0, 0.24], [0, 0, 0.56], 0.04, 0.032, "bark", 6), rock("leafB", 0, 0, 0.78, 0.26, 0.26, 0.28, rng, 0.06, 1), ...spun([[0.265, 0.77], [0.265, 0.8]], 12, () => "leaf", 0, 0), rock("leaf", 0, 0, 1.1, 0.13, 0.13, 0.13, rng, 0.06, 1), ball("brass5", 0, 0, 1.25, 0.035)];
}

export const RESEARCH5_YARD: Record<string, Model> = {
  orrery: one(5, 5, orrery), gallery5: one(1, 1, gallery), sign5: one(1, 1, sign),
  plants5: { w: 1, d: 1, parts: { A: plantA, B: plantB, C: plantC } },
};
