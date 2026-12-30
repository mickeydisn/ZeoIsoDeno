/**
 * Works, age 5: the trades that end a wing of the halls (`Body.head`), three tiles wide and four long. The front looks to
 * N; the last row joins the hall behind it, wall to wall and roof to roof. Pure.
 */
import { bay, beam, board, box, cyl, drum, dressed, flags, type Model, moved, onSide, pilasters, type Primitive, rock, rod, type Rng, sawtooth, sheet, spun, stack, steam, type Vec3 } from "./crafts5Tools.ts";

const H = 1.2, TOP = 1.62;

/** The gable wall of the hall's end: from `y0` to `y1`, its shoulders at `e`, its point at `a`. */
const gable = (role: string, y0: number, y1: number, e: number, a: number): Primitive => ({ shape: "hull", role, planes: [[0, -1, 0, -y0], [0, 1, 0, y1], [0, 0, -1, 0], [-1, 0, 0, H], [1, 0, 0, H], [(a - e) / H, 0, 1, a], [-(a - e) / H, 0, 1, a]] });
/** A round-headed face of half width `r` springing at `s`, on the plane y. */
function arch(role: string, r: number, s: number, y: number, z = 0): Primitive[] {
  const pts: Vec3[] = [[-r, y, z], [r, y, z], ...Array.from({ length: 13 }, (_, i): Vec3 => { const a = (i / 12) * Math.PI; return [Math.cos(a) * r, y, s + Math.sin(a) * r]; })];
  const p = sheet(role, pts, 0.02);
  return p ? [p] : [];
}

// ---------- the boiler shop: the hall opens its great arch, the giant boiler comes out on its rails under the crane ----------
function boiler(rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  // the hall itself: its walls, its teeth, the last one plain so that it joins
  out.push(box("red5", 2 * H, 2, TOP, 0, 1, 0));
  for (const s of [1, 3]) out.push(...onSide(s, s === 1 ? H : -H, 1, [...pilasters(2, TOP), ...bay(-0.5, 0.32, 0.52, 0.88, "lit4"), ...bay(0.5, 0.32, 0.52, 0.88, s === 1 ? "lit4" : "pane5")]));
  out.push(...sawtooth(-H, H, 0, 1, TOP, 0.66, 1, "lag5"), ...sawtooth(-H, H, 1, 2, TOP, 0.66, 1));
  out.push(box("lag5", 2 * H + 0.16, 0.14, 0.07, 0, 0.17, TOP + 0.68), ...[-H, H].flatMap((x) => [beam("lag5B", [x, 0.17, TOP + 0.72], [x, 1, TOP + 0.08], 0.1), beam("lag5B", [x, 0.01, TOP + 0.06], [x, 0.17, TOP + 0.72], 0.1)]));
  // the gable wall and its great arch, dark, the forge glowing round the boiler
  const E = 2.0, A = 2.82, R = 0.97, S = 1.02;
  out.push(gable("red5", -0.02, 0.15, E, A));
  for (const s of [-1, 1]) {
    out.push(beam("cem", [s * (H + 0.06), 0.06, E - 0.01], [0, 0.06, A + 0.04], 0.11), box("red5B", 0.22, 0.24, E - TOP + 0.18, s * (H - 0.07), 0.06, TOP - 0.04), box("cem", 0.28, 0.3, 0.06, s * (H - 0.07), 0.06, E + 0.14));
    out.push(box("red5B", 0.16, 0.08, TOP, s * (H - 0.08), -0.03, 0), box("base5", 0.2, 0.11, 0.22, s * (H - 0.08), -0.03, 0), box("cem", 0.2, 0.11, 0.06, s * (H - 0.08), -0.03, TOP * 0.66));
  }
  out.push(...arch("cem", R + 0.12, S, -0.032), ...arch("red5D", R, S, -0.044), ...arch("steel5D", R - 0.05, S, -0.055), ...arch("fireB", 0.9, S, -0.066, 0.02), ...arch("fire", 0.85, S, -0.077, 0.02), ...arch("steel5D", 0.8, S, -0.088));
  // the joints of its stones, the keystone, the fire low at both sides
  for (let i = 1; i < 12; i++) { const a = (i / 12) * Math.PI, c = Math.cos(a), s = Math.sin(a); if (i !== 6) out.push(beam("cemB", [c * R, -0.05, S + s * R], [c * (R + 0.12), -0.05, S + s * (R + 0.12)], 0.03)); }
  out.push(box("cem", 0.17, 0.1, 0.2, 0, -0.04, S + R - 0.04));
  for (const s of [-1, 1]) {
    for (let i = 1; i < 5; i++) out.push(box("cemB", 0.13, 0.02, 0.025, s * (R + 0.06), -0.045, i * 0.21));
    out.push(rock("fireB", s * 0.7, -0.14, 0.13, 0.13, 0.08, 0.13, rng, 0.25, 1), rock("fire", s * 0.67, -0.17, 0.2, 0.08, 0.06, 0.13, rng, 0.25, 1), rock("hot", s * 0.69, -0.2, 0.13, 0.05, 0.05, 0.07, rng, 0.25, 1));
  }
  // the trade's sign: its board, a little boiler in brass on it
  out.push(...moved([...board(0, 0, 0.96, 0.27, "lag5", "cem")], 0, -0.02, 2.2), ...drum([0, -0.06, A - 0.24], 0.24, 0.085, "x", "brass5", "brass5B", "brass5B", 3), cyl("brass5B", 0.035, 0.09, 0, -0.06, A - 0.18, 8));
  // the paving of the works, its two rails
  out.push(box("gro5D", 2.56, 1.92, 0.014, 0, -0.96, 0), ...flags(-1.05, 1.05, -1.9, -0.06, 8, rng));
  for (let i = 0; i < 9; i++) out.push(box("crate5D", 1.22, 0.09, 0.03, 0, -1.83 + i * 0.215, 0.015));
  for (const x of [-0.46, 0.46]) out.push(box("steel5C", 0.055, 1.9, 0.06, x, -0.96, 0.035));
  // the two cradles on their wheels
  for (const y of [-1.3, -0.42]) {
    out.push(box("steel5", 1.06, 0.34, 0.11, 0, y, 0.19), box("yel5B", 1.09, 0.36, 0.035, 0, y, 0.29), box("steel5B", 0.9, 0.24, 0.1, 0, y, 0.31));
    for (const s of [-1, 1]) out.push(beam("steel5", [s * 0.4, y, 0.36], [s * 0.64, y, 0.72], 0.16), ...[-0.13, 0.13].map((d) => rod([s * 0.42, y + d, 0.19], [s * 0.56, y + d, 0.19], 0.11, 0.11, "steel5D", 10)), rod([s * 0.55, y, 0.245], [s * 0.6, y, 0.245], 0.04, 0.04, "sig5", 8));
  }
  // the giant boiler: its plates, hoops and rivets
  const z = 1.03, r = 0.76, back = 0.0, end = -1.6;
  out.push(...drum([0, (back + end) / 2, z], back - end, r, "y", "gro5C", "lag5", "lag5", 4));
  for (const y of [-0.27, -0.77, -1.28]) for (let k = 0; k <= 12; k++) { const a = -0.35 + (k / 12) * (Math.PI + 0.7); out.push(box("cem", 0.035, 0.035, 0.035, Math.cos(a) * r * 1.06, y, z + Math.sin(a) * r * 1.06 - 0.018)); }
  // the domed end: its bolts, the hatch and its bar, the gauge
  const e = end - r * 0.16;
  out.push(rod([0, e + 0.01, z], [0, e - 0.05, z], r * 0.55, r * 0.34, "lag5B", 14));
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; out.push(box("cem", 0.05, 0.035, 0.05, Math.cos(a) * r * 0.66, e - 0.012, z + Math.sin(a) * r * 0.66 - 0.025)); }
  out.push(rod([0, e - 0.04, z], [0, e - 0.09, z], 0.22, 0.22, "steel5B", 14), rod([0, e - 0.08, z], [0, e - 0.11, z], 0.16, 0.16, "gro5C", 14), box("steel5D", 0.4, 0.03, 0.05, 0, e - 0.125, z - 0.025), rod([0, e - 0.11, z], [0, e - 0.16, z], 0.05, 0.05, "brass5", 8));
  out.push(rod([0.27, e + 0.02, z + 0.34], [0.27, e - 0.07, z + 0.34], 0.12, 0.12, "brass5", 12), rod([0.27, e - 0.06, z + 0.34], [0.27, e - 0.082, z + 0.34], 0.088, 0.088, "paper", 12), beam("sig5", [0.27, e - 0.095, z + 0.34], [0.32, e - 0.095, z + 0.39], 0.018));
  // the brass dome, the safety valve, the teal pipe back into the hall
  out.push(...spun([[0.24, z + r - 0.08], [0.24, z + r + 0.14], [0.19, z + r + 0.28], [0.07, z + r + 0.36], [0.01, z + r + 0.38]], 12, (i, k) => k === 0 ? "brass5B" : i % 3 ? "brass5" : "brass5B", 0, -0.55), cyl("brass5B", 0.27, 0.055, 0, -0.55, z + r + 0.11, 12));
  out.push(cyl("steel5", 0.08, 0.2, 0, -1.33, z + r - 0.03, 8), cyl("sig5", 0.12, 0.06, 0, -1.33, z + r + 0.16, 8), beam("sig5", [-0.19, -1.33, z + r + 0.25], [0.15, -1.33, z + r + 0.25], 0.035), cyl("steel5", 0.02, 0.06, 0, -1.33, z + r + 0.2, 6));
  // the low walls that hold the yard, the corner piers, the runway of the crane
  for (const s of [-1, 1]) {
    const x = s * 1.13;
    out.push(box("red5", 0.14, 1.72, 0.44, x, -0.86, 0), box("base5", 0.19, 1.72, 0.2, x, -0.86, 0), box("cemB", 0.18, 1.72, 0.035, x, -0.86, 0.2), box("cem", 0.22, 1.72, 0.07, x, -0.86, 0.44), box("red5B", 0.19, 0.16, 0.42, x, -0.9, 0.02), box("cem", 0.24, 0.2, 0.06, x, -0.9, 0.5));
    const px = s * 1.17, py = -1.76;
    out.push(box("base5", 0.42, 0.38, 0.24, px, py, 0), box("red5", 0.34, 0.3, TOP - 0.06, px, py, 0.02), box("cemB", 0.38, 0.34, 0.04, px, py, 0.24), box("cem", 0.39, 0.35, 0.065, px, py, TOP * 0.66), box("red5D", 0.36, 0.32, 0.05, px, py, TOP - 0.19), box("cem", 0.42, 0.38, 0.09, px, py, TOP - 0.06));
    out.push(rod([px, py - 0.14, 1.34], [px, py - 0.19, 1.34], 0.018, 0.018, "steel5", 5), cyl("steel5", 0.09, 0.05, px, py - 0.17, 1.27, 8, 0.03), rock("lit4", px, py - 0.17, 1.21, 0.065, 0.065, 0.07, () => 0.5, 0, 1), cyl("steel5", 0.045, 0.03, px, py - 0.17, 1.12, 6));
    out.push(box("steel5", 0.13, 1.82, 0.13, s * 1.19, -0.92, TOP + 0.02), box("steel5C", 0.06, 1.84, 0.035, s * 1.19, -0.92, TOP + 0.15));
    // the end carriages of the crane, their wheels
    out.push(box("yel5", 0.22, 0.56, 0.2, s * 1.19, -1.15, TOP + 0.22), box("yel5B", 0.24, 0.58, 0.035, s * 1.19, -1.15, TOP + 0.42), ...[-0.18, 0.18].map((d) => rod([s * 1.19 - 0.07, -1.15 + d, TOP + 0.25], [s * 1.19 + 0.07, -1.15 + d, TOP + 0.25], 0.08, 0.08, "steel5D", 10)), box("sig5", 0.1, 0.1, 0.07, s * 1.19, -1.15, TOP + 0.455));
  }
  // the great yellow bridge, its trolley, the plate that hangs from its hook
  out.push(box("yel5", 2.34, 0.15, 0.19, 0, -1.15, TOP + 0.45), box("yel5B", 2.36, 0.2, 0.035, 0, -1.15, TOP + 0.64), box("yel5B", 2.36, 0.2, 0.035, 0, -1.15, TOP + 0.415), ...[-0.84, -0.56, -0.28, 0, 0.28, 0.56].map((x) => box("steel5D", 0.05, 0.17, 0.18, x, -1.15, TOP + 0.458)));
  out.push(box("steel5", 0.28, 0.28, 0.13, 0.95, -1.15, TOP + 0.67), box("sig5", 0.18, 0.18, 0.08, 0.95, -1.15, TOP + 0.8), rod([0.97, -1.15, TOP + 0.7], [0.97, -1.15, 1.3], 0.016, 0.016, "steel5D", 5), box("sig5B", 0.11, 0.11, 0.11, 0.97, -1.15, 1.22), beam("steel5D", [0.97, -1.15, 1.24], [0.97, -1.33, 1.02], 0.02), beam("steel5D", [0.97, -1.15, 1.24], [0.97, -0.97, 1.02], 0.02), box("lag5", 0.07, 0.46, 0.34, 0.97, -1.15, 0.7), ...[-0.17, 0, 0.17].map((d) => box("cem", 0.085, 0.035, 0.035, 0.97, -1.15 + d, 0.97)));
  // the riveters: their brazier, the plates, a small boiler upright, the anvil
  out.push(cyl("steel5D", 0.11, 0.24, 0.84, -1.55, 0.02, 9, 0.15), rock("fire", 0.84, -1.55, 0.28, 0.11, 0.11, 0.08, rng, 0.25, 1), rock("hot", 0.81, -1.58, 0.33, 0.055, 0.055, 0.06, rng, 0.25, 1));
  out.push(...spun([[0.17, 0.08], [0.17, 0.6], [0.12, 0.7], [0.01, 0.74]], 12, (i) => i % 3 ? "gro5C" : "gro5", -0.85, -1.58), cyl("steel5", 0.19, 0.08, -0.85, -1.58, 0.01, 12), cyl("lag5", 0.182, 0.05, -0.85, -1.58, 0.22, 12), cyl("lag5", 0.182, 0.05, -0.85, -1.58, 0.47, 12), cyl("brass5", 0.05, 0.14, -0.85, -1.58, 0.7, 8));
  for (let i = 0; i < 3; i++) out.push(box(i % 2 ? "steel5B" : "zinc5", 0.34, 0.46 - i * 0.04, 0.045, -0.85, -0.86, 0.02 + 0.055 * i, i * 0.1));
  out.push(box("crate5D", 0.16, 0.16, 0.2, 0.84, -0.86, 0.01), box("steel5D", 0.13, 0.3, 0.09, 0.84, -0.86, 0.21), box("steel5B", 0.15, 0.36, 0.05, 0.84, -0.88, 0.3));
  // the tall chimney of the hall
  const cx = 0.82, cy = 0.66;
  out.push(...stack(cx, cy, TOP - 0.05, 2.35, 0.2), ...spun([[0.2, 2.72], [0.2, 2.86]], 8, () => "lag5", cx, cy), ...steam(cx, cy, TOP + 2.38, 0.75, rng));
  return out;
}
export const CRAFTS5_HEADS: Record<string, Model> = { boiler5: dressed({ w: 3, d: 4, parts: { Head: (rng) => boiler(rng) } }) };
