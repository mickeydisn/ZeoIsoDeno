/**
 * Storage, ages 5 and 6: the central square and its crane, the covered way, the sign and the plants. Ochre enamel and
 * green on every piece; stone, brick, zinc and wood, seen from age 5 on. Pure.
 */
import { beam, box, crate, curve, cyl, disc, drawn, type Model, one, type Primitive, Q, rock, rod, round, type Rng, slab, spun, TAU, turned, type Vec3, vault } from "./electricTools.ts";

const even = () => 0.5;
const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, even, 0, 1);
/** A barrel of staves and its two hoops. */
const barrel = (x: number, y: number, z: number, r: number, h: number, hoop = "steel5"): Primitive[] => [...spun([[r * 0.82, z], [r, z + h * 0.3], [r, z + h * 0.7], [r * 0.82, z + h]], 8, (i) => i % 2 ? "crate5" : "crate5B", x, y), cyl("cem", r * 0.8, 0.02, x, y, z + h - 0.01, 8), ...[0.17, 0.77].map((t) => cyl(hoop, r, h * 0.07, x, y, z + h * t, 8))];
/** A digit of seven bars lying on the ground, read from -y. */
function mark(n: number, x: number, y: number, z: number, h: number): Primitive[] {
  const SEG = ["abcdef", "bc", "abged", "abgcd", "fgbc"][n], w = h * 0.55, t = h * 0.14;
  const at: Record<string, [number, number, number, number]> = { a: [0, h / 2, w, t], g: [0, 0, w, t], d: [0, -h / 2, w, t], f: [-w / 2, h / 4, t, h / 2], b: [w / 2, h / 4, t, h / 2], e: [-w / 2, -h / 4, t, h / 2], c: [w / 2, -h / 4, t, h / 2] };
  return [...SEG].map((k) => box("och6", at[k][2], at[k][3], 0.01, x + at[k][0], y + at[k][1], z));
}

// ---------- depot: the square, its island and its revolving crane ----------
function depot(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("base5B", round([-2.5, 2.5, -2.5, 2.5], 0.5), 0, 0.01), slab("cemB", round([-2.5, 2.5, -2.5, 2.5], 0.5, -0.07), 0, 0.016), slab("cem", disc(1.95, 0, 0, 32), 0, 0.02), slab("cemB", disc(1.85, 0, 0, 32), 0, 0.022)];
  // the lanes of ochre to the four sides, their numbers, a ring round the island
  for (let d = 0; d < 4; d++) out.push(...turned([...[-0.34, 0.34].map((x) => box("och6", 0.06, 1.5, 0.006, x, -1.72, 0.022)), ...[0, 1, 2, 3].map((i) => box("cem", 0.07, 0.2, 0.006, 0, -1.2 - i * 0.34, 0.022)), ...mark(d + 1, 0.68, -2.04, 0.024, 0.42), box("gre6", 0.62, 0.05, 0.006, 0, -2.42, 0.022)], d * Q));
  out.push(slab("och6", disc(1.04, 0, 0, 28), 0, 0.03), slab("cemB", disc(0.96, 0, 0, 28), 0, 0.034));
  // the raised island of stone and brick
  out.push(slab("base5", disc(0.76), 0, 0.09), slab("red5", disc(0.71), 0.09, 0.24), slab("cem", disc(0.75), 0.24, 0.31), slab("och6", disc(0.55), 0.31, 0.34));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; out.push(box("red5B", 0.08, 0.1, 0.15, Math.cos(a) * 0.71, Math.sin(a) * 0.71, 0.09, a + Q)); }
  // the crane: its turning drum, the ochre mast, the clock of four faces
  out.push(cyl("steel5", 0.36, 0.12, 0, 0, 0.34, 16), cyl("gre6", 0.27, 0.36, 0, 0, 0.46, 14), cyl("och6", 0.3, 0.06, 0, 0, 0.82, 14));
  for (const s of [-1, 1]) for (const t of [-1, 1]) out.push(beam("och6", [s * 0.17, t * 0.17, 0.86], [s * 0.1, t * 0.1, 2.2], 0.065));
  for (let d = 0; d < 4; d++) out.push(...turned([beam("och6B", [-0.16, -0.16, 0.95], [0.12, -0.12, 1.4], 0.035), beam("och6B", [0.14, -0.14, 1.12], [-0.13, -0.13, 1.45], 0.035)], d * Q));
  out.push(box("och6", 0.42, 0.42, 0.4, 0, 0, 1.52), box("zinc5C", 0.5, 0.5, 0.06, 0, 0, 1.92), box("cem", 0.48, 0.48, 0.05, 0, 0, 1.48));
  for (let d = 0; d < 4; d++) out.push(...turned([rod([0, -0.21, 1.72], [0, -0.235, 1.72], 0.17, 0.17, "brass5", 14), rod([0, -0.235, 1.72], [0, -0.247, 1.72], 0.135, 0.135, "cem", 14), beam("steel5D", [0, -0.255, 1.72], [0, -0.255, 1.83], 0.022), beam("steel5D", [0, -0.255, 1.72], [0.07, -0.255, 1.7], 0.022)], d * Q));
  // the short curved jib, its counterweight, the hook with a crate: turned so that one sees it from the side
  const arm: Primitive[] = [];
  const J: Vec3[] = [[0, 0, 2.15], [-0.28, -0.28, 2.72], [-0.6, -0.6, 2.94], [-0.87, -0.87, 2.8]];
  arm.push(...J.slice(1).map((p, i) => beam(i % 2 ? "och6B" : "och6", J[i], p, 0.19 - i * 0.028)), ...J.slice(1, 3).map((p) => ball("gre6", p[0], p[1], p[2], 0.085)));
  arm.push(cyl("och6", 0.12, 0.28, 0, 0, 2.14, 8), cyl("zinc5C", 0.18, 0.16, 0, 0, 2.42, 8, 0.02), ball("sig5", 0, 0, 2.62, 0.055));
  arm.push(beam("och6", [0, 0, 2.2], [0.5, 0.5, 2.2], 0.11), box("base5", 0.36, 0.36, 0.34, 0.54, 0.54, 1.96, Q / 2), box("gre6", 0.38, 0.38, 0.07, 0.54, 0.54, 2.1, Q / 2), rod([0.52, 0.52, 2.3], [0, 0, 2.62], 0.012, 0.012, "steel5D", 4), rod([0, 0, 2.6], [-0.87, -0.87, 2.8], 0.012, 0.012, "steel5D", 4));
  arm.push(cyl("steel5", 0.08, 0.08, -0.87, -0.87, 2.7, 8), rod([-0.87, -0.87, 2.74], [-0.87, -0.87, 1.45], 0.012, 0.012, "steel5D", 4), ...[[-0.16, -0.16], [0.16, -0.16], [0.16, 0.16], [-0.16, 0.16]].map(([a, b]) => rod([-0.87, -0.87, 1.45], [-0.87 + a, -0.87 + b, 1.18], 0.008, 0.008, "steel5D", 4)), ...crate(-0.87, -0.87, 0.84, 0.34), box("och6", 0.36, 0.07, 0.35, -0.87, -0.87, 0.84));
  out.push(...turned(arm, -1.13));
  // crates, barrels and sacks round it, all within reach
  out.push(...crate(0.98, -0.55, 0.02, 0.4), ...crate(1.02, -0.14, 0.02, 0.3), ...crate(0.98, -0.52, 0.42, 0.27), box("och6", 0.31, 0.07, 0.31, 1.02, -0.14, 0.02));
  out.push(...barrel(-1.05, 0.45, 0.02, 0.16, 0.38), ...barrel(-0.82, 0.8, 0.02, 0.16, 0.38, "gre6"), ...barrel(-1.18, 0.82, 0.02, 0.15, 0.34), ...barrel(-1.02, 0.66, 0.4, 0.13, 0.3, "och6"));
  out.push(...crate(0.55, 1.1, 0.02, 0.36), ...crate(0.16, 1.18, 0.02, 0.28), ...crate(0.53, 1.1, 0.38, 0.22), ...barrel(1.12, 0.42, 0.02, 0.15, 0.36, "gre6"));
  for (const [x, y, z, r] of [[-0.45, -1.14, 0.02, 0.16], [-0.14, -1.18, 0.02, 0.14], [-0.3, -1.12, 0.24, 0.12], [0.6, -1.1, 0.02, 0.13]]) out.push(rock("cemB", x, y, z + r * 0.8, r, r * 0.9, r * 0.95, rng, 0.14, 0), cyl("och6", r * 0.3, r * 0.14, x, y, z + r * 1.6, 6));
  // the porter's trolley and the little board of the lanes
  out.push(box("gre6", 0.3, 0.44, 0.06, -1.14, -0.3, 0.13), box("crate5", 0.22, 0.24, 0.2, -1.14, -0.24, 0.19), ...[-1, 1].flatMap((s) => [-0.14, 0.14].map((d) => rod([-1.14 + s * 0.13, -0.3 + d, 0.09], [-1.14 + s * 0.18, -0.3 + d, 0.09], 0.075, 0.075, "steel5D", 8))), beam("och6", [-1.14, -0.52, 0.16], [-1.14, -0.66, 0.5], 0.03));
  return out;
}

// ---------- gallery5: the covered way ----------
function gallery(_rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("cemB", round([-0.5, 0.5, -0.5, 0.5], 0), 0, 0.012), box("cem", 0.6, 1.0, 0.018, 0, 0, 0), ...[-0.34, 0.34].map((x) => box("och6", 0.05, 1.0, 0.022, x, 0, 0))];
  for (const x of [-0.42, 0.42]) {
    for (const y of [-0.4, 0.4]) out.push(box("base5", 0.13, 0.13, 0.12, x, y, 0), box("och6", 0.065, 0.065, 0.96, x, y, 0.1), box("gre6", 0.09, 0.09, 0.07, x, y, 0.82), beam("och6B", [x, y, 0.82], [x * 0.55, y, 1.04], 0.035));
    out.push(box("och6", 0.08, 0.96, 0.08, x, 0, 1.02), box("gre6", 0.09, 0.9, 0.035, x, 0, 1.0));
  }
  out.push(...vault({ half: 0.47, z: 1.09, rise: 0.34, b0: -0.47, b1: 0.47, axis: "y", role: "zinc5C", rib: "och6", stripe: "cem" }));
  for (const y of [-0.49, 0.47]) out.push(ball("och6", 0, y + 0.01, 1.47, 0.045));
  out.push(box("cem", 0.22, 0.03, 0.14, 0, -0.5, 1.12), box("gre6", 0.17, 0.035, 0.09, 0, -0.505, 1.145));
  return out;
}

// ---------- sign5: an arch of brick and stone with the mark of the crate ----------
function sign(_rng: Rng): Primitive[] {
  const out: Primitive[] = [box("base5", 0.92, 0.32, 0.09, 0, 0, 0), box("cem", 0.82, 0.24, 0.06, 0, 0, 0.09)];
  out.push(box("red5", 0.68, 0.14, 0.56, 0, 0, 0.15), drawn("red5", curve(0.34, 0.71, 0.36, 12), "y", -0.07, 0.07));
  const o = curve(0.4, 0.71, 0.43, 12), n = curve(0.32, 0.71, 0.34, 12);
  for (let i = 0; i < 12; i++) out.push(drawn(i % 2 ? "cem" : "cemB", [o[i], o[i + 1], n[i + 1], n[i]], "y", -0.09, 0.09));
  for (const s of [-1, 1]) out.push(box("cem", 0.09, 0.18, 0.56, s * 0.36, 0, 0.15), box("och6", 0.11, 0.2, 0.05, s * 0.36, 0, 0.68));
  // the crate, on both faces
  for (const d of [0, 2]) out.push(...turned([
    box("gre6", 0.46, 0.025, 0.46, 0, -0.08, 0.3), box("och6", 0.36, 0.03, 0.36, 0, -0.09, 0.35), box("och6B", 0.28, 0.035, 0.28, 0, -0.092, 0.39),
    ...[0.35, 0.67].map((z) => box("och6", 0.36, 0.045, 0.045, 0, -0.098, z)), ...[-0.158, 0.158].map((x) => box("och6", 0.045, 0.045, 0.36, x, -0.098, 0.35)), beam("och6", [-0.14, -0.11, 0.39], [0.14, -0.11, 0.67], 0.045),
    box("gre6", 0.2, 0.02, 0.07, 0, -0.08, 0.83), box("och6", 0.11, 0.03, 0.025, 0, -0.085, 0.853),
  ], d * Q));
  out.push(cyl("zinc5C", 0.08, 0.06, 0, 0, 1.12, 8), ball("och6", 0, 0, 1.23, 0.06));
  return out;
}

// ---------- plants5 ----------
/** Half a barrel with its shrub. */
const plantA = (rng: Rng): Primitive[] => [cyl("crate5", 0.25, 0.3, 0, 0, 0, 12, 0.3), cyl("gre6", 0.275, 0.045, 0, 0, 0.05, 12), cyl("och6", 0.31, 0.05, 0, 0, 0.23, 12), cyl("crate5D", 0.27, 0.02, 0, 0, 0.29, 12), rock("leaf", 0, 0, 0.5, 0.27, 0.27, 0.23, rng, 0.2, 1), rock("leafC", -0.11, -0.1, 0.6, 0.14, 0.14, 0.13, rng, 0.2, 0), rock("leafB", 0.13, 0.05, 0.56, 0.13, 0.13, 0.12, rng, 0.2, 0), ...[0, 1, 2, 3].map((i) => ball("yel5", Math.cos(i * 1.7 + 2.8) * 0.2, Math.sin(i * 1.7 + 2.8) * 0.2, 0.62 + (i % 2) * 0.07, 0.04))];
/** A crate of flowers on two feet. */
const plantB = (rng: Rng): Primitive[] => {
  const out: Primitive[] = [...[-0.27, 0.27].map((x) => box("gre6", 0.1, 0.42, 0.06, x, 0, 0)), box("crate5", 0.76, 0.4, 0.22, 0, 0, 0.06), box("crate5D", 0.7, 0.34, 0.02, 0, 0, 0.27), box("och6", 0.78, 0.42, 0.045, 0, 0, 0.15), ...[-0.36, 0.36].flatMap((x) => [-0.18, 0.18].map((y) => box("crate5D", 0.06, 0.06, 0.25, x, y, 0.06)))];
  for (let i = 0; i < 10; i++) { const x = -0.27 + (i % 5) * 0.135, y = i < 5 ? -0.08 : 0.08; out.push(rock(i % 2 ? "leaf" : "leafC", x, y, 0.33, 0.085, 0.085, 0.07, rng, 0.2, 0), ball(["rose", "yel5", "sig5", "cem"][i % 4], x + (rng() - 0.5) * 0.05, y - 0.02, 0.41 + rng() * 0.04, 0.042)); }
  return out;
};
/** A small tree in its ring of ochre. */
const plantC = (rng: Rng): Primitive[] => [cyl("base5", 0.36, 0.06, 0, 0, 0, 14), cyl("och6", 0.33, 0.12, 0, 0, 0.05, 14), cyl("soil6", 0.27, 0.02, 0, 0, 0.16, 14), cyl("gre6", 0.34, 0.025, 0, 0, 0.1, 14), rod([0, 0, 0.16], [0, 0, 0.72], 0.05, 0.035, "crate5D", 7), rock("leaf", 0, 0, 0.93, 0.31, 0.31, 0.29, rng, 0.16, 1), rock("leafC", -0.13, -0.11, 1.07, 0.16, 0.16, 0.15, rng, 0.2, 0), rock("leafB", 0.17, 0.09, 0.9, 0.15, 0.15, 0.14, rng, 0.2, 0), ...[0, 1, 2, 3].map((i) => ball("ora5", Math.cos(i * 1.6 + 2.6) * 0.27, Math.sin(i * 1.6 + 2.6) * 0.27, 0.86 + (i % 3) * 0.1, 0.045))];

export const STORE5_YARD: Record<string, Model> = {
  depot: one(5, 5, depot), gallery5: one(1, 1, gallery), sign5: one(1, 1, sign),
  plants5: { w: 1, d: 1, parts: { A: plantA, B: plantB, C: plantC } },
};
