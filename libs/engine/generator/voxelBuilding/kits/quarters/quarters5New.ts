/**
 * The research and the stores of age 5 redrawn (documents/refonte-ages/kits-age5.html): passages under the very roof of the
 * rows they go through, one with its clock tower, one with its hoist; the porters' relay with its carts ready to leave;
 * the covered quay with carts at it; a cart on the weighbridge. Pure.
 */
import { crate, flywheel } from "../crafts/age5/crafts5Tools.ts";
import { beam, box, type Model, moved, type Primitive, Q, rod, type Rng, sheet, turned, type Vec3 } from "./electricTools.ts";
import { gableY, hallRows, head } from "../drawing/headTools.ts";
import { slated } from "../research/age56/labs6New.ts";
import { above, seen, without } from "./redraw6Tools.ts";
import { RESEARCH5 } from "../research/age56/research5.ts";
import { roller, STORE5 } from "../stores/age56/store5.ts";
import { brickEnd } from "../stores/age56/store5Heads.ts";
import { DOCK5 } from "../stores/age56/store5Halls.ts";
import { ball, barrel, post } from "../stores/age56/store5Old.ts";

const TAU = Math.PI * 2;
/** The foot of a passage: what it has under `z`. */
const foot = (m: Model, rng: Rng, z: number): Primitive[] => without(m.parts.Line(rng), (s) => s.high > z);

// ---------- the clock gate ----------
/** A dial on N at y: a ring, a white face, hours, two hands. */
const dial = (y: number, z: number, r: number): Primitive[] => {
  const p = (a: number, k: number): Vec3 => [Math.sin(a) * k, y - 0.075, z + Math.cos(a) * k];
  return [rod([0, y + 0.02, z], [0, y - 0.04, z], r + 0.06, r + 0.06, "brass5", 20), rod([0, y, z], [0, y - 0.065, z], r, r, "cem", 20), ...Array.from({ length: 12 }, (_, i) => beam("steel5D", p((i / 12) * TAU, r * 0.76), p((i / 12) * TAU, r * 0.92), i % 3 ? 0.022 : 0.045)), beam("steel5D", p(0, 0), p(0, r * 0.68), 0.04), beam("steel5D", p(0, 0), p(2.1, r * 0.48), 0.05), rod([0, y, z], [0, y - 0.1, z], 0.045, 0.045, "brass5", 8)];
};
function clockGate(rng: Rng): Primitive[] {
  const E = 1.9, out: Primitive[] = [...foot(RESEARCH5.gate5, rng, 1.6), box("red5", 2.4, 3, E - 1.3, 0, 0, 1.3), box("cem", 2.48, 3, 0.08, 0, 0, E - 0.08)];
  // the slate of the halls runs on over it, plain, without their chimney
  out.push(...slated(without(above(RESEARCH5.study5.parts.Line(rng), E), (s) => /^(red5B|cem)$/.test(s.role) && s.x < -0.5 && s.y > 0.4 || (Math.hypot(s.x, s.y) < 1 && s.high - s.low < 0.6 && (s.role !== "sky5" || s.high - s.low < 0.3) && s.role !== "cem"))));
  // the tower, whole over the arch: its piers, its dials on four sides, its bell under a pointed roof
  const T = 4.35;
  out.push(box("red5", 1.12, 1.12, T - E, 0, 0, E), box("cem", 1.22, 1.22, 0.08, 0, 0, 3.12), box("cem", 1.26, 1.26, 0.1, 0, 0, T - 0.06));
  for (let d = 0; d < 4; d++) out.push(...turned([...[-1, 1].map((s) => box("red5B", 0.16, 0.06, T - E, s * 0.5, -0.57, E)), ...dial(-0.57, 3.72, 0.38)], d * Q));
  out.push({ shape: "hull", role: "zinc5B", planes: [[0, 0, -1, -T], [1.5, 0, 1, T + 0.98], [-1.5, 0, 1, T + 0.98], [0, 1.5, 1, T + 0.98], [0, -1.5, 1, T + 0.98]] });
  return [...out, rod([0, 0, T + 0.92], [0, 0, T + 1.24], 0.03, 0.012, "brass5", 6), ball("brass5", 0, 0, T + 1.26, 0.07)];
}

// ---------- the hoist gate ----------
function hoistGate(rng: Rng): Primitive[] {
  const E = 1.8, out: Primitive[] = [...foot(STORE5.gate5, rng, 1.34), box("red5", 2.4, 3, E - 1.28, 0, 0, 1.28), box("cem", 2.48, 3, 0.08, 0, 0, E - 0.08), ...above(DOCK5.parts.Line(rng), E)];
  // on each street a tall gable with the door of the loft; from its beam the crate hangs over the way
  for (const d of [1, 3]) {
    const G = 2.62, one: Primitive[] = [box("red5", 1.24, 0.9, G - 1.3, 0, -0.77, 1.3), ...[-1, 1].map((s) => box("red5B", 0.14, 0.06, G - 1.3, s * 0.55, -1.23, 1.3)), gableY("red5", 0.62, -1.22, -0.3, G, G + 0.5, G - 0.05), ...moved(roller(0, 0, 0.56, 0.72, 0), 0, -1.23, 1.72)];
    for (const s of [-1, 1]) { const p = sheet("zinc5C", [[0, -1.36, G + 0.57], [s * 0.76, -1.36, G - 0.05], [s * 0.76, -0.2, G - 0.05], [0, -0.2, G + 0.57]], 0.06); if (p) one.push(p); one.push(beam("cem", [0, -1.36, G + 0.55], [s * 0.76, -1.36, G - 0.07], 0.06)); }
    // the beam, its wheel, the rope, the crate
    one.push(box("och6", 0.13, 0.9, 0.14, 0, -1.15, G + 0.02), beam("och6B", [0, -1.24, G - 0.3], [0, -1.48, G + 0.03], 0.07), ...flywheel([0, -1.42, G - 0.1], 0.15, 0.08, "x", "sig5", "sig5B", 4), rod([0, -1.42, G - 0.2], [0, -1.42, 2.12], 0.018, 0.018, "steel5D", 5), ...[-1, 1].map((s) => rod([0, -1.42, 2.14], [s * 0.13, -1.42, 1.9], 0.014, 0.014, "steel5D", 4)), ...crate(0, -1.42, 1.6, 0.34, 0.3));
    out.push(...turned(one.map((p) => p), d * Q));
  }
  return out;
}

// ---------- carts ----------
/** A spoked wheel of wood about an axle along x. */
const wheel = (x: number, y: number, r: number): Primitive[] => flywheel([x, y, r + 0.03], r, 0.06, "x", "crate5D", "crate5", 6);
/** A handcart on two wheels, its shafts toward -y, resting on its leg; `load` fills it. */
const hand = (x: number, y: number, load: Primitive[]): Primitive[] => moved([box("gre6", 0.42, 0.66, 0.05, 0, 0, 0.3), ...[-1, 1].flatMap((s) => [box("gre6B", 0.035, 0.66, 0.14, s * 0.2, 0, 0.34), ...wheel(s * 0.27, 0.1, 0.23), beam("crate5D", [s * 0.17, -0.3, 0.33], [s * 0.17, -0.72, 0.42], 0.045)]), box("crate5D", 0.38, 0.045, 0.045, 0, -0.72, 0.41), box("crate5D", 0.05, 0.05, 0.3, 0, -0.28, 0), ...moved(load, 0, 0, 0.36)], x, y);
/** A dray on four wheels, along y, its load on it. */
const dray = (x: number, y: number, role: string, load: Primitive[]): Primitive[] => moved([box("crate5D", 0.56, 1.12, 0.07, 0, 0, 0.42), box(role, 0.62, 1.12, 0.06, 0, 0, 0.49), ...[-1, 1].flatMap((s) => [box(role, 0.04, 1.12, 0.16, s * 0.3, 0, 0.54), ...wheel(s * 0.36, -0.34, 0.2), ...wheel(s * 0.36, 0.32, 0.25)]), box(role, 0.62, 0.04, 0.16, 0, -0.55, 0.54), beam("crate5D", [0, -0.5, 0.4], [0, -0.92, 0.14], 0.055), ...moved(load, 0, 0, 0.55)], x, y);

// ---------- the porters' relay: an open porch on the end of the warehouse, three carts under it, each before its bay ----------
function relay(): Primitive[] {
  const out: Primitive[] = [box("och6", 2.94, 1.98, 0.014, 0, -0.5, 0), box("slab6", 2.84, 1.9, 0.026, 0, -0.5, 0), ...hallRows(DOCK5, [1], 0.5), ...brickEnd(0.46)];
  const X = [-0.82, 0, 0.82], F = -0.56;
  // the roof of zinc and glass on its iron posts, its board of ochre with an arrow
  const z = (y: number) => 1.36 + (y - F) * 0.2, n = 6;
  for (let i = 0; i < n; i++) { const a = -1.3 + (2.6 * i) / n, b = a + 2.6 / n, s = sheet(i % 2 ? "zinc5C" : "zinc5", [[a, F - 0.14, z(F - 0.14)], [b, F - 0.14, z(F - 0.14)], [b, 0.47, z(0.47)], [a, 0.47, z(0.47)]], 0.05); if (s) out.push(s); }
  for (const x of [-1.24, -0.41, 0.41, 1.24]) out.push(box("base5", 0.17, 0.17, 0.12, x, F, 0), rod([x, F, 0.1], [x, F, 1.28], 0.045, 0.04, "steel5", 8), ...[-1, 1].filter((s) => Math.abs(x + s * 0.2) < 1.25).map((s) => beam("steel5", [x, F, 1.02], [x + s * 0.2, F, 1.24], 0.035)));
  out.push(box("steel5", 2.6, 0.08, 0.09, 0, F, 1.24), box("gre6", 1.5, 0.05, 0.3, 0, F - 0.17, 1.3), box("och6", 1.56, 0.03, 0.36, 0, F - 0.15, 1.27));
  for (const x of X) { const u = x * 0.55; out.push(box("cem", 0.2, 0.02, 0.05, u - 0.05, F - 0.205, 1.425), beam("cem", [u, F - 0.205, 1.53], [u + 0.13, F - 0.205, 1.45], 0.05), beam("cem", [u, F - 0.205, 1.37], [u + 0.13, F - 0.205, 1.45], 0.05)); }
  // three doors, three carts: crates, barrels, sacks of post
  const loads: Primitive[][] = [[...crate(0, 0.12, 0, 0.32, 0.26), ...crate(0, -0.17, 0, 0.24, 0.2), ...crate(0, 0.1, 0.27, 0.22, 0.18)], [...barrel(0, 0.16, 0, 0.15, 0.34), ...barrel(0, -0.15, 0, 0.13, 0.28, "gre6")], [...[[0, 0.16, 0.16], [0.02, -0.12, 0.14], [0, 0.03, 0.12]].map(([x, y, r], i) => ball(i ? "cemB" : "cem", x, y, r + (i === 2 ? 0.22 : 0), r))]];
  X.forEach((x, i) => out.push(...roller(x, 0.43, 0.42, 0.72, 0.06), ...hand(x, -0.72 - (i % 2) * 0.06, loads[i])));
  // where they rest: a bench against a post, a lamp
  return [...out, box("crate5", 0.16, 0.62, 0.05, 1.28, 0.05, 0.24), ...[-0.2, 0.28].map((y) => box("crate5D", 0.13, 0.06, 0.24, 1.28, y, 0)), ...post(-1.34, -1.3, 0.95), ...post(1.34, -1.3, 0.95)];
}

// ---------- the loading quay: a covered platform out of the warehouse, two drays drawn up to it ----------
function quay(): Primitive[] {
  const out: Primitive[] = [box("och6", 2.94, 2.96, 0.014, 0, -0.5, 0), box("slab6B", 2.84, 2.88, 0.026, 0, -0.5, 0), ...hallRows(DOCK5, [1], 1), ...brickEnd(0.96)];
  const P0 = -0.45, h = 0.5;
  // the platform and its edge of ochre, steps on its side
  out.push(box("base5", 2.5, 0.98 - P0, h, 0, (0.98 + P0) / 2, 0), box("cem", 2.56, 1.0 - P0, 0.06, 0, (0.98 + P0) / 2, h), box("och6", 2.56, 0.06, 0.07, 0, P0, h), ...[0, 1, 2].map((i) => box("cemB", 0.18, 0.5, h * (1 - i / 3) - 0.04, -1.33 - i * 0, 0.45 - i * 0.24, 0)));
  // the roof goes out over the carts: trusses, zinc and glass, on posts of iron
  const top = 2.06, F = -1.5, slope = (x: number) => top + 0.42 - Math.abs(x) * 0.32;
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = F + ((0.98 - F) * i) / 6, b = F + ((0.98 - F) * (i + 1)) / 6, p = sheet(i % 3 === 1 ? "sky5" : i % 2 ? "zinc5C" : "zinc5", s < 0 ? [[-1.4, a, slope(1.4)], [0, a, slope(0)], [0, b, slope(0)], [-1.4, b, slope(1.4)]] : [[0, a, slope(0)], [1.4, a, slope(1.4)], [1.4, b, slope(1.4)], [0, b, slope(0)]], 0.05); if (p) out.push(p); }
  out.push(box("och6", 0.1, 0.98 - F, 0.07, 0, (0.98 + F) / 2, slope(0)));
  for (const y of [-1.38, P0 + 0.12, 0.8]) {
    for (const s of [-1, 1]) out.push(box("base5", 0.2, 0.2, y < P0 ? 0.14 : 0.1, s * 1.22, y, y < P0 ? 0 : h + 0.05), rod([s * 1.22, y, y < P0 ? 0.1 : h], [s * 1.22, y, slope(1.22)], 0.055, 0.05, "steel5", 8), beam("steel5", [s * 1.36, y, slope(1.4) - 0.04], [0, y, slope(0) - 0.05], 0.06), beam("steel5", [s * 1.22, y, 1.62], [s * 0.8, y, 2.04], 0.04));
    out.push(beam("steel5", [-1.3, y, 2.04], [1.3, y, 2.04], 0.06), beam("steel5", [0, y, 2.04], [0, y, slope(0)], 0.045));
  }
  out.push(box("gre6", 0.96, 0.05, 0.24, 0, F - 0.02, 2.02), box("och6", 0.5, 0.02, 0.06, 0, F - 0.05, 2.11));
  // the doors of the warehouse, what waits on the platform
  out.push(...moved([...roller(-0.62, 0, 0.62, 0.9, 0), ...roller(0.62, 0, 0.62, 0.9, 0)], 0, 0.93, h + 0.06));
  const z = h + 0.06;
  out.push(...crate(-1.0, 0.1, z, 0.36, 0.3), ...crate(-1.0, 0.1, z + 0.3, 0.28, 0.24, 0.3), ...crate(-0.62, 0.3, z, 0.3, 0.26), ...barrel(0.95, 0.3, z, 0.15, 0.36), ...barrel(0.95, -0.05, z, 0.15, 0.36, "gre6"), ...crate(0.1, 0.4, z, 0.34, 0.28), ball("cemB", 0.45, 0.1, z + 0.15, 0.16));
  // the drays
  out.push(...dray(-0.62, -1.06, "sig5", [...crate(-0.1, 0.25, 0, 0.36, 0.3), ...crate(0.12, -0.2, 0, 0.3, 0.26), ...crate(-0.05, 0.2, 0.31, 0.27, 0.23)]), ...dray(0.62, -1.06, "blue5", [...barrel(-0.13, 0.3, 0, 0.14, 0.32), ...barrel(0.15, 0.3, 0, 0.14, 0.32), ...barrel(0, -0.05, 0, 0.14, 0.32, "gre6")]));
  return out;
}

// ---------- the weighbridge: a cart on its plate ----------
function weigh(rng: Rng): Primitive[] {
  const out = without(STORE5.scale5.parts.Lone(rng), (s) => s.low > 0.125 && s.y < 0.06 && s.y > -0.75 && s.x < 0.6 && s.high < 0.9);
  const small = turned([...dray(0, 0, "sig5", [...crate(0, 0.28, 0, 0.36, 0.3), ...crate(0, -0.16, 0, 0.36, 0.3), ...crate(0, 0.06, 0.31, 0.3, 0.25)])], Q).filter((p) => seen(p).x > -2);
  return [...out, ...moved(small, 0.02, -0.34, 0.1)];
}
const gateOf = (m: Model, Line: (rng: Rng) => Primitive[]): Model => ({ ...m, parts: { ...m.parts, Line } });
export const RESEARCH5_REDRAWN: Record<string, Model> = { gate5: gateOf(RESEARCH5.gate5, clockGate) };
export const STORES5_NEW: Record<string, Model> = { gate5: gateOf(STORE5.gate5, hoistGate), relay5: head(3, relay), load5: head(4, quay), scale5: { w: 2, d: 2, parts: { Lone: weigh } } };
