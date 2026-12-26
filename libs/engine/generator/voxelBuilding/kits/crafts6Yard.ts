/**
 * The court and the yard of the works, age 6: the loop of the railcar, the gallery, the transformer, the canteen, the
 * signal cabin, small things, the sign and the plants. Pure.
 */
import { beam, box, cable, coil, cyl, disc, drawn, insulator, lamp, type Model, moved, one, planter, portal, type Primitive, ribbon, rock, rod, round, type Rng, sheet, slab, TAU, turned, type Vec3, vault } from "./electricTools.ts";

/** A flat shape seen from both sides. */
const leaf = (role: string, pts: Vec3[], t = 0.02): Primitive[] => [sheet(role, pts, t), sheet(role, [...pts].reverse(), t)].filter((p): p is Primitive => !!p);
const pt = (r: number, a: number, z = 0): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, z];
const DEG = Math.PI / 180;

// ---------- the central square ----------
/** A piece of the ring from angle a to b (degrees), between two radii. */
const arc = (role: string, a: number, b: number, r0: number, r1: number, z0: number, z1: number): Primitive => slab(role, [[r0, a], [r1, a], [r1, b], [r0, b]].map(([r, t]): [number, number] => [Math.cos(t * DEG) * r, Math.sin(t * DEG) * r]), z0, z1);
/** The streamlined railcar, bent along the track between angles a and b. */
function railcar(a: number, b: number): Primitive[] {
  const out: Primitive[] = [], n = 7, d = (b - a) / n, R = 1.05;
  for (let i = 0; i < n; i++) {
    const t0 = a + i * d, t1 = t0 + d, w = i === 0 || i === n - 1 ? 0.13 : 0.2, low = i === 0 || i === n - 1 ? 0.08 : 0, l = (r: string, k: number, z0: number, z1: number) => out.push(arc(r, t0, t1, R - k, R + k, z0, z1));
    l("nav6", w * 0.85, 0.12, 0.2), l("cor6", w, 0.2, 0.42), l("shell6C", w + 0.006, 0.36, 0.4), l(i % 3 === 2 ? "glass6B" : "lit6", w - 0.012, 0.42, 0.65 - low), l("shell6C", w, 0.65 - low, 0.73 - low), l("cor6B", w * 0.6, 0.73 - low, 0.79 - low);
    out.push(arc("chr6", t0 - 0.6, t0 + 0.6, R - w - 0.004, R + w + 0.004, 0.42, 0.65 - low));
  }
  for (const t of [a, b]) out.push(rock("glow6", Math.cos(t * DEG) * R, Math.sin(t * DEG) * R, 0.3, 0.055, 0.055, 0.055, () => 0.5, 0, 1));
  const m = (a + b) / 2 * DEG;
  return [...out, ...coil(Math.cos(m) * R, Math.sin(m) * R, 0.79, 0.06, 0.18)];
}
/** A disc that faces the front corner, its twin behind. */
const signal = (x: number, y: number, z: number, r: number, role: string): Primitive[] => [-1, 1].flatMap((s) => { const at = (t: number): Vec3 => [x + s * t, y + s * t, z]; return [rod([x, y, z], at(0.035), r, r, "nav6", 14), rod(at(0.035), at(0.052), r * 0.78, r * 0.78, role, 14), rod(at(0.052), at(0.062), r * 0.3, r * 0.3, "shell6C", 8)]; });
function loop(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", disc(2.5, 0, 0, 36), 0, 0.012)];
  // the paving in rings, circles of light set in it
  for (const [r, role, z] of [[2.42, "glow6", 0.016], [2.37, "slab6", 0.022], [1.92, "slab6B", 0.026], [1.6, "glow6", 0.03], [1.55, "slab6C", 0.034], [0.72, "glow6", 0.038], [0.67, "slab6B", 0.042]] as const) out.push(slab(role, disc(r, 0, 0, 36), 0, z));
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; out.push(beam("slab6D", pt(1.63, a, 0.03), pt(2.34, a, 0.03), 0.018)); }
  // the circle of track
  for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU, b = ((i + 1) / 36) * TAU; out.push(box("nav6", 0.36, 0.07, 0.02, ...pt(1.05, a).slice(0, 2) as [number, number], 0.042, a), beam("chr6B", pt(0.93, a, 0.085), pt(0.93, b, 0.085), 0.035), beam("chr6B", pt(1.17, a, 0.085), pt(1.17, b, 0.085), 0.035)); }
  out.push(...railcar(188, 266));
  // the signal mast in the middle: its foot, coil, clock ring and discs
  out.push(cyl("shell6B", 0.44, 0.14, 0, 0, 0.04, 16), cyl("glow6", 0.4, 0.03, 0, 0, 0.18, 16), cyl("shell6C", 0.34, 0.08, 0, 0, 0.21, 16), ...coil(0, 0, 0.29, 0.2, 0.55), cyl("chr6", 0.065, 1.95, 0, 0, 0.84, 10, 0.045));
  for (const s of [-1, 1]) {
    const at = (t: number, u = 0, z = 1.5): Vec3 => [s * t + u, s * t - u, z];
    out.push(rod([0, 0, 1.5], at(0.07), 0.34, 0.34, "cop6", 18), rod(at(0.07), at(0.09), 0.27, 0.27, "shell6C", 18), beam("nav6", at(0.1), at(0.1, 0, 1.72), 0.03), beam("nav6", at(0.1), at(0.1, -s * 0.15), 0.035));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, p = at(0.092, Math.cos(a) * 0.155, 1.485 + Math.sin(a) * 0.22); out.push(box("nav6", 0.025, 0.025, 0.035, p[0], p[1], p[2])); }
  }
  out.push(beam("chr6", [-0.42, 0.42, 2.25], [0.42, -0.42, 2.25], 0.05), ...signal(-0.38, 0.38, 2.25, 0.17, "red6"), ...signal(0.38, -0.38, 2.25, 0.17, "gre6"), ...signal(0, -0.02, 2.6, 0.17, "och6"), cyl("shell6C", 0.11, 0.05, 0, 0, 2.79, 12), rock("glow6", 0, 0, 2.93, 0.09, 0.09, 0.09, rng, 0, 1));
  for (const [x, y] of [[-1.3, 0.35], [0.35, -1.3], [1.25, 0.6], [0.6, 1.25]] as const) out.push(cyl("shell6B", 0.08, 0.28, x, y, 0, 8, 0.06), cyl("amb6", 0.065, 0.07, x, y, 0.28, 8), cyl("chr6", 0.085, 0.03, x, y, 0.35, 8));
  return out;
}

// ---------- the covered way ----------
function gallery(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", round([-0.5, 0.5, -0.5, 0.5], 0.14), 0, 0.012), slab("glow6", round([-0.46, 0.46, -0.46, 0.46], 0.12), 0, 0.02), slab("slab6C", round([-0.43, 0.43, -0.43, 0.43], 0.1), 0, 0.028)];
  for (const x of [-0.4, 0.4]) for (const y of [-0.4, 0.4]) out.push(cyl("shell6B", 0.065, 0.1, x, y, 0, 8), rod([x, y, 0], [x, y, 0.95], 0.028, 0.024, "chr6", 7), cyl("cop6", 0.045, 0.05, x, y, 0.86, 8));
  for (const x of [-0.4, 0.4]) out.push(box("shell6C", 0.07, 0.92, 0.07, x, 0, 0.91), box("glow6", 0.03, 0.8, 0.025, x, 0, 0.885));
  out.push(...vault({ half: 0.44, z: 0.97, rise: 0.27, b0: -0.47, b1: 0.47, axis: "y", ribs: 2 }), box("lit6", 0.16, 0.16, 0.025, 0, 0, 0.945), rock("glow6", 0, -0.47, 1.34, 0.04, 0.04, 0.04, rng, 0, 1));
  return out;
}

// ---------- the transformer ----------
function power(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", round([-0.95, 0.95, -0.95, 0.95], 0.35), 0, 0.012), slab("glow6", round([-0.88, 0.88, -0.88, 0.88], 0.3), 0, 0.02), slab("slab6", round([-0.84, 0.84, -0.84, 0.84], 0.27), 0, 0.028)];
  // the block, its cooling fins on three sides, its ivory lid
  out.push(slab("nav6", round([-0.5, 0.5, -0.25, 0.45], 0.14), 0.03, 0.62), slab("shell6C", round([-0.54, 0.54, -0.29, 0.49], 0.16), 0.62, 0.7), slab("amb6", round([-0.515, 0.515, -0.265, 0.465], 0.15), 0.52, 0.555));
  for (let i = 0; i < 5; i++) { const y = -0.12 + i * 0.11, x = -0.3 + i * 0.15; out.push(box("chr6", 0.12, 0.045, 0.36, -0.55, y, 0.1), box("chr6", 0.12, 0.045, 0.36, 0.55, y, 0.1), box("chr6", 0.045, 0.12, 0.36, x, 0.5, 0.1)); }
  for (const x of [-0.32, 0, 0.32]) out.push(...insulator(x, 0.2, 0.7, 1.9, "amb6"));
  out.push(...cable([-0.32, 0.2, 1.4], [0, 0.2, 1.4], 0.1, "cop6"), ...cable([0, 0.2, 1.4], [0.32, 0.2, 1.4], 0.1, "cop6"));
  // two coils in front, a dial between them
  out.push(...coil(-0.36, -0.55, 0.03, 0.18, 0.52), ...coil(0.36, -0.55, 0.03, 0.18, 0.52), box("shell6B", 0.24, 0.08, 0.3, 0, -0.29, 0.14), box("lit6", 0.16, 0.02, 0.12, 0, -0.335, 0.27), rock("amb6", -0.36, -0.55, 0.62, 0.065, 0.065, 0.065, rng, 0, 1), rock("amb6", 0.36, -0.55, 0.62, 0.065, 0.065, 0.065, rng, 0, 1), ...cable([-0.36, -0.55, 0.6], [-0.32, 0.2, 1.3], 0.05), ...cable([0.36, -0.55, 0.6], [0.32, 0.2, 1.3], 0.05));
  // the pole with its wires
  out.push(cyl("shell6B", 0.11, 0.1, 0.68, 0.68, 0, 8), rod([0.68, 0.68, 0], [0.68, 0.68, 1.95], 0.045, 0.032, "chr6", 8), box("cop6", 0.5, 0.06, 0.06, 0.68, 0.68, 1.75, -0.785));
  for (const k of [-0.2, 0.2]) out.push(rock("shell6C", 0.68 + k * 0.707, 0.68 - k * 0.707, 1.86, 0.05, 0.05, 0.06, rng, 0, 1), ...cable([0.68 + k * 0.707, 0.68 - k * 0.707, 1.88], [k < 0 ? 0 : 0.32, 0.2, 1.42], 0.12));
  out.push(rock("amb6", 0.68, 0.68, 2.02, 0.07, 0.07, 0.07, rng, 0, 1));
  return out;
}

// ---------- the canteen ----------
function canteen(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", round([-0.97, 0.97, -0.97, 0.97], 0.4), 0, 0.012), slab("glow6", round([-0.9, 0.9, -0.9, 0.9], 0.36), 0, 0.02), slab("slab6C", round([-0.86, 0.86, -0.86, 0.86], 0.33), 0, 0.028)];
  // the silver trailer, round at both ends
  const body = (role: string, g: number, z0: number, z1: number) => slab(role, round([-0.76, 0.76, 0.24, 0.8], 0.27, g), z0, z1);
  out.push(body("chr6B", -0.02, 0.16, 0.34), body("cor6", 0.008, 0.34, 0.41), body("chr6", 0, 0.41, 0.92), body("chr6B", 0.01, 0.92, 0.95), body("chr6", -0.03, 0.95, 1.03), body("shell6C", -0.1, 1.03, 1.09), body("chr6", -0.18, 1.09, 1.13));
  for (const x of [-0.42, 0.42]) out.push(rod([x, 0.21, 0.19], [x, 0.3, 0.19], 0.18, 0.18, "nav6", 12), rod([x, 0.195, 0.19], [x, 0.21, 0.19], 0.08, 0.08, "chr6", 8), rod([x, 0.74, 0.19], [x, 0.83, 0.19], 0.18, 0.18, "nav6", 12));
  // the glowing counter and its awning, ribbons at the back
  out.push(box("lit6", 0.8, 0.02, 0.34, 0, 0.23, 0.66), box("cop6", 0.92, 0.12, 0.05, 0, 0.19, 0.62), ...[-0.2, 0.2].map((x) => box("chr6", 0.03, 0.03, 0.34, x, 0.215, 0.66)), ...turned(ribbon(-0.42, 0.42, -0.815, 0.69, 0.26, 0.21, 0.5, 2), Math.PI));
  for (let i = 0; i < 7; i++) out.push(...leaf(i % 2 ? "shell6C" : "cor6", [[-0.49 + i * 0.14, 0.23, 1.1], [-0.35 + i * 0.14, 0.23, 1.1], [-0.35 + i * 0.14, 0.0, 1.02], [-0.49 + i * 0.14, 0.0, 1.02]]));
  // the seams of its silver, the menu, what is on the counter, a string of lights
  for (const x of [-0.56, 0.56]) out.push(...[0.228, 0.812].map((y) => box("chr6B", 0.025, 0.012, 0.5, x, y, 0.56)));
  out.push(box("nav6", 0.2, 0.02, 0.3, -0.6, 0.22, 0.66), ...[0, 1, 2, 3].map((i) => box(i % 2 ? "amb6" : "shell6C", 0.13 - (i % 3) * 0.02, 0.008, 0.02, -0.6, 0.205, 0.89 - i * 0.06)));
  for (let i = 0; i < 5; i++) out.push(cyl(["cor6", "min6", "och6"][i % 3], 0.025, 0.09 + (i % 2) * 0.03, -0.3 + i * 0.15, 0.17, 0.67, 6), cyl("shell6C", 0.015, 0.025, -0.3 + i * 0.15, 0.17, 0.76 + (i % 2) * 0.03, 6));
  for (const x of [-0.86, 0.86]) out.push(rod([x, -0.02, 0], [x, -0.02, 1.2], 0.018, 0.015, "chr6", 6));
  out.push(...cable([-0.86, -0.02, 1.2], [0.86, -0.02, 1.2], 0.1, "nav6", 0.008, 10), ...Array.from({ length: 9 }, (_, i) => { const t = (i + 1) / 10; return rock(i % 2 ? "amb6" : "lit6", -0.86 + 1.72 * t, -0.02, 1.17 - 0.4 * t * (1 - t), 0.028, 0.028, 0.035, rng, 0, 0); }));
  // the sign on the roof: a steaming cup
  out.push(cyl("cor6", 0.11, 0.18, 0.3, 0.52, 1.27, 12, 0.15), cyl("shell6C", 0.155, 0.03, 0.3, 0.52, 1.44, 12), cyl("wood6B", 0.12, 0.012, 0.3, 0.52, 1.47, 12), beam("cor6", [0.42, 0.46, 1.41], [0.5, 0.42, 1.36], 0.035), beam("cor6", [0.5, 0.42, 1.36], [0.4, 0.47, 1.31], 0.035), rock("steam", 0.28, 0.52, 1.57, 0.05, 0.05, 0.06, rng, 0.1, 1), rock("steam", 0.33, 0.52, 1.69, 0.07, 0.07, 0.07, rng, 0.1, 1));
  // three round tables, their stools, their parasols
  for (const [x, y, role] of [[-0.62, -0.35, "min6"], [-0.02, -0.66, "cor6"], [0.6, -0.4, "och6"]] as const) {
    out.push(cyl("chr6", 0.045, 0.02, x - 0.07, y - 0.06, 0.305, 8), cyl("cor6", 0.022, 0.06, x - 0.02, y + 0.09, 0.305, 6), rod([x, y, 0], [x, y, 0.68], 0.018, 0.018, "chr6", 6), cyl("shell6C", 0.17, 0.035, x, y, 0.27, 12), cyl("chr6B", 0.08, 0.02, x, y, 0.02, 8), cyl(role, 0.23, 0.06, x, y, 0.62, 14, 0.13), cyl("shell6C", 0.13, 0.04, x, y, 0.68, 14, 0.025), cyl("nav6", 0.04, 0.05, x + 0.07, y - 0.03, 0.305, 8));
    for (const [a, b] of [[-0.22, 0.08], [0.12, -0.21]]) out.push(rod([x + a, y + b, 0], [x + a, y + b, 0.16], 0.018, 0.018, "chr6", 5), cyl(role, 0.075, 0.045, x + a, y + b, 0.16, 10));
  }
  out.push(...planter(-0.75, 0.75, 0, 0.12, rng), ...planter(0.86, 0.6, 0, 0.11, rng, "yellow"));
  return out;
}

// ---------- the signal cabin ----------
/** A slim control tower: an ivory shaft with rings of enamel, a glass room near its top, a lamp on the cap; `h` high. */
const controlTower = (x: number, y: number, h: number): Primitive[] => [cyl("slab6D", 0.26, 0.08, x, y, 0, 12), cyl("shell6", 0.18, h - 0.7, x, y, 0.08, 12), ...[1.2, 2.4, 3.6].map((z) => cyl("tea6", 0.2, 0.08, x, y, z, 12)), cyl("shell6C", 0.25, 0.1, x, y, h - 0.9, 12), cyl("glass6", 0.24, 0.5, x, y, h - 0.8, 12), cyl("glow6", 0.25, 0.04, x, y, h - 0.8, 12), cyl("shell6C", 0.22, 0.1, x, y, h - 0.3, 12), rod([x, y, h - 0.2], [x, y, h + 0.15], 0.02, 0.015, "cop6", 5), rock("amb6", x, y, h + 0.17, 0.07, 0.07, 0.07, () => 0.5, 0, 1)];
function signalCabin(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", round([-0.97, 0.97, -0.97, 0.97], 0.4), 0, 0.012), slab("slab6", round([-0.9, 0.9, -0.9, 0.9], 0.36), 0, 0.022)];
  // the rails at the front
  for (let x = -0.78; x < 0.8; x += 0.2) out.push(box("nav6", 0.08, 0.34, 0.02, x, -0.7, 0.02));
  for (const d of [-0.11, 0.11]) out.push(box("chr6B", 1.66, 0.035, 0.045, 0, -0.7 + d, 0.03));
  // the round cabin on its stem, glass all round
  const [x, y] = [0.18, 0.18];
  out.push(cyl("slab6D", 0.4, 0.1, x, y, 0, 16), cyl("shell6", 0.26, 1.1, x, y, 0.1, 14, 0.2), cyl("tea6", 0.27, 0.09, x, y, 0.42, 14), cyl("shell6C", 0.3, 0.16, x, y, 1.1, 16, 0.62), cyl("shell6B", 0.66, 0.1, x, y, 1.26, 18), cyl("glass6", 0.56, 0.5, x, y, 1.36, 18), cyl("glow6", 0.58, 0.03, x, y, 1.36, 18), cyl("shell6C", 0.68, 0.09, x, y, 1.86, 18), cyl("tea6", 0.62, 0.1, x, y, 1.95, 18, 0.4), cyl("shell6", 0.4, 0.09, x, y, 2.05, 18, 0.16), rod([x, y, 2.14], [x, y, 2.42], 0.02, 0.015, "cop6", 6), rock("amb6", x, y, 2.46, 0.07, 0.07, 0.07, rng, 0, 1));
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; out.push(box("chr6", 0.035, 0.035, 0.5, x + Math.cos(a) * 0.565, y + Math.sin(a) * 0.565, 1.36, a)); if (i % 3 === 0) out.push(box("lit6", 0.02, 0.2, 0.44, x + Math.cos(a + TAU / 28) * 0.555, y + Math.sin(a + TAU / 28) * 0.555, 1.38, a + TAU / 28)); }
  out.push(...moved(portal(0, 0, 0.24, 0.42), x, y - 0.27));
  for (let i = 0; i < 20; i++) { const at = (j: number, z: number): Vec3 => [x + Math.cos((j / 20) * TAU) * 0.64, y + Math.sin((j / 20) * TAU) * 0.64, z]; out.push(rod(at(i, 1.36), at(i, 1.56), 0.012, 0.012, "cop6", 4), beam("cop6", at(i, 1.56), at(i + 1, 1.56), 0.022)); }
  // the levers of the points
  out.push(box("nav6", 0.5, 0.16, 0.07, -0.18, -0.38, 0.02));
  for (let i = 0; i < 4; i++) { const lx = -0.36 + i * 0.12, t = i % 2 ? 0.07 : -0.07; out.push(rod([lx, -0.38, 0.08], [lx, -0.38 + t, 0.4], 0.016, 0.014, "chr6", 5), rock(["red6", "amb6", "glow6", "och6"][i], lx, -0.38 + t, 0.41, 0.035, 0.035, 0.035, rng, 0, 0)); }
  out.push(...lamp(-0.72, 0.62, 1.0, 0.2));
  // a control tower of 5.5 behind the cabin, at the back right
  out.push(...controlTower(0.78, 0.8, 5.5));
  // the ladder
  for (const d of [-0.09, 0.09]) out.push(rod([x - 0.66, y + d, 0], [x - 0.6, y + d, 1.42], 0.018, 0.018, "chr6", 5));
  for (let z = 0.14; z < 1.3; z += 0.16) out.push(box("chr6B", 0.03, 0.18, 0.025, x - 0.66 + z * 0.042, y, z));
  // the semaphore: two arms and their lights
  const [sx, sy] = [-0.68, -0.33];
  out.push(cyl("shell6B", 0.11, 0.12, sx, sy, 0, 8), rod([sx, sy, 0], [sx, sy, 2.3], 0.042, 0.032, "nav6", 8), rock("cop6", sx, sy, 2.34, 0.06, 0.06, 0.06, rng, 0, 1));
  for (const [z, up, side] of [[2.12, 0.3, 1], [1.62, -0.04, 1]] as const) {
    const at = (t: number): Vec3 => [sx + side * t * 0.56, sy - 0.05 - t * 0.2, z + up * t];
    for (let i = 0; i < 4; i++) out.push(beam(i === 2 ? "shell6C" : "red6", at(i / 4), at((i + 1) / 4), 0.14));
    out.push(rod([sx, sy - 0.02, z], [sx - 0.02, sy - 0.09, z], 0.09, 0.09, "cop6", 10), rod([sx - 0.02, sy - 0.09, z], [sx - 0.028, sy - 0.11, z], 0.055, 0.055, z > 2 ? "glow6" : "amb6", 10));
  }
  out.push(box("nav6", 0.14, 0.12, 0.2, 0.7, -0.42, 0.02), rock("amb6", 0.7, -0.42, 0.28, 0.065, 0.065, 0.065, rng, 0, 1), ...planter(0.72, 0.72, 0, 0.14, rng));
  return out;
}

// ---------- small things ----------
/** A lamp of one disc on its stem, a bench by it. */
function thingA(_rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("shell6B", 0.11, 0.08, 0.2, 0.18, 0, 10), rod([0.2, 0.18, 0], [0.2, 0.18, 1.15], 0.03, 0.025, "chr6", 7), cyl("shell6C", 0.1, 0.05, 0.2, 0.18, 1.12, 14, 0.27), cyl("lit6", 0.25, 0.025, 0.2, 0.18, 1.17, 14), cyl("shell6C", 0.28, 0.05, 0.2, 0.18, 1.195, 14, 0.1), rock("glow6", 0.2, 0.18, 1.28, 0.05, 0.05, 0.05, () => 0.5, 0, 1)];
  for (const x of [-0.3, 0.14]) out.push(box("chr6", 0.04, 0.22, 0.16, x, -0.18, 0));
  for (let i = 0; i < 3; i++) out.push(box(i % 2 ? "wood6B" : "wood6", 0.58, 0.07, 0.035, -0.08, -0.26 + i * 0.08, 0.16), box(i % 2 ? "wood6B" : "wood6", 0.58, 0.035, 0.05, -0.08, -0.05, 0.22 + i * 0.065));
  return out;
}
/** A spool of copper wire and crates of parts. */
function thingB(rng: Rng): Primitive[] {
  const [x, y] = [-0.15, -0.1], out: Primitive[] = [cyl("wood6", 0.23, 0.05, x, y, 0, 14), cyl("cop6D", 0.06, 0.3, x, y, 0.05, 8), ...coil(x, y, 0.05, 0.17, 0.26), cyl("wood6", 0.23, 0.05, x, y, 0.31, 14), cyl("nav6", 0.05, 0.02, x, y, 0.36, 8), ...cable([x + 0.17, y, 0.2], [x + 0.3, y - 0.28, 0.02], 0.03, "cop6")];
  for (const [cx, cy, z, k, role] of [[0.22, 0.14, 0, 0.3, "azu6"], [0.24, 0.16, 0.2, 0.22, "cor6"], [-0.14, 0.3, 0, 0.24, "min6"]] as const) out.push(box(role, k, k, k * 0.66, cx, cy, z), box("shell6C", k + 0.015, k + 0.015, 0.025, cx, cy, z + k * 0.66 - 0.025));
  for (let i = 0; i < 5; i++) out.push(rock(i % 2 ? "chr6" : "cop6C", 0.16 + i * 0.035, 0.12 + (i % 2) * 0.08, 0.43, 0.035, 0.035, 0.035, rng, 0.2, 0));
  return out;
}
/** A bollard with its screen, arrows on a signpost by it. */
function thingC(rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("shell6B", 0.14, 0.08, -0.14, -0.08, 0, 12), cyl("shell6C", 0.08, 0.46, -0.14, -0.08, 0.08, 10, 0.07), cyl("glow6", 0.084, 0.03, -0.14, -0.08, 0.36, 10), box("shell6", 0.34, 0.09, 0.27, -0.14, -0.08, 0.53), box("nav6", 0.28, 0.01, 0.21, -0.14, -0.128, 0.56)];
  for (let i = 0; i < 3; i++) out.push(box(i === 1 ? "amb6" : "glow6", 0.2 - i * 0.05, 0.008, 0.025, -0.16, -0.136, 0.71 - i * 0.06));
  out.push(rod([0.24, 0.2, 0], [0.24, 0.2, 0.95], 0.025, 0.022, "chr6", 7), rock("amb6", 0.24, 0.2, 0.99, 0.05, 0.05, 0.05, rng, 0, 1));
  for (const [z, s, role] of [[0.8, 1, "cor6"], [0.63, -1, "tea6"]] as const) out.push(drawn(role, [[0.24 - s * 0.1, z], [0.24 + s * 0.17, z], [0.24 + s * 0.24, z + 0.06], [0.24 + s * 0.17, z + 0.12], [0.24 - s * 0.1, z + 0.12]], "y", 0.15, 0.19));
  return out;
}
const thing6: Model = { w: 1, d: 1, parts: { A: thingA, B: thingB, C: thingC } };

// ---------- the sign at the gate ----------
function sign(rng: Rng): Primitive[] {
  const arch = (half: number, z0: number, spring: number): [number, number][] => [[-half, z0], [half, z0], ...Array.from({ length: 11 }, (_, i): [number, number] => [Math.cos((i / 10) * Math.PI) * half, spring + Math.sin((i / 10) * Math.PI) * half])];
  const out: Primitive[] = [slab("slab6D", round([-0.48, 0.48, -0.25, 0.25], 0.14), 0, 0.03), slab("shell6B", round([-0.44, 0.44, -0.14, 0.14], 0.1), 0, 0.12), drawn("cop6", arch(0.4, 0.1, 0.78), "y", -0.05, 0.05), drawn("shell6C", arch(0.36, 0.12, 0.78), "y", -0.085, 0.085)];
  // on both faces: the line of light and the bolt of copper
  for (const s of [-1, 1]) {
    const y = s * 0.095, line = arch(0.28, 0.2, 0.78), bolt = (role: string, pts: [number, number][], b: number) => drawn(role, pts.map(([a, u]): [number, number] => [a * -s, u]), "y", Math.min(y, y + s * b), Math.max(y, y + s * b));
    for (let i = 0; i < line.length; i++) { const p = line[i], q = line[(i + 1) % line.length]; out.push(beam("glow6", [p[0], y, p[1]], [q[0], y, q[1]], 0.028)); }
    out.push(bolt("cop6", [[0.02, 1.02], [0.17, 1.02], [0.02, 0.62], [-0.12, 0.62]], 0.03), bolt("cop6B", [[-0.12, 0.62], [0.13, 0.67], [0.11, 0.73], [-0.08, 0.72]], 0.034), bolt("cop6C", [[0.03, 0.68], [0.14, 0.68], [-0.14, 0.27]], 0.032));
  }
  out.push(rock("amb6", 0, 0, 1.23, 0.07, 0.07, 0.07, rng, 0, 1), ...[-0.42, 0.42].flatMap((x) => [cyl("chr6", 0.035, 0.22, x, -0.14, 0, 8), rock("glow6", x, -0.14, 0.26, 0.045, 0.045, 0.045, rng, 0, 1)]));
  return out;
}

// ---------- plants ----------
function plantA(rng: Rng): Primitive[] {
  return [slab("slab6D", disc(0.38), 0, 0.02), ...planter(0, 0, 0.02, 0.3, rng), ...[0, 1, 2, 3, 4].map((i) => rock(i % 2 ? "leafB" : "leaf", Math.cos(i * 1.3) * 0.14, Math.sin(i * 1.3) * 0.14, 0.42 + (i % 3) * 0.04, 0.14, 0.14, 0.14, rng, 0.2, 0))];
}
function plantB(rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("shell6B", 0.45, 0.1, 0, 0, 0, 18), cyl("shell6C", 0.46, 0.025, 0, 0, 0.1, 18), cyl("glow6", 0.38, 0.008, 0, 0, 0.125, 18), cyl("soil6", 0.35, 0.02, 0, 0, 0.125, 18)];
  for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.31 * Math.sqrt((i + 0.5) / 46), x = Math.cos(a) * r, y = Math.sin(a) * r, h = 0.16 + rng() * 0.22; out.push(rod([x, y, 0.13], [x + (rng() - 0.5) * 0.14, y + (rng() - 0.5) * 0.14, 0.13 + h], 0.022, 0.003, ["leaf", "leafC", "leafB"][i % 3], 4)); }
  for (let i = 0; i < 7; i++) { const a = i * 0.9; out.push(rock(i % 2 ? "rose" : "yellow", Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0.22, 0.045, 0.045, 0.045, rng, 0, 0)); }
  return out;
}
function plantC(rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("slab6", 0.42, 0.03, 0, 0, 0, 18), cyl("chr6", 0.33, 0.14, 0, 0, 0.02, 18), cyl("soil6", 0.28, 0.01, 0, 0, 0.16, 16), cyl("chr6B", 0.345, 0.025, 0, 0, 0.14, 18), rod([0, 0, 0.14], [0, 0, 0.66], 0.05, 0.035, "wood6B", 7)];
  out.push(rock("leaf", 0, 0, 0.86, 0.33, 0.33, 0.3, rng, 0.12, 1), rock("leafC", -0.12, -0.14, 0.98, 0.18, 0.18, 0.16, rng, 0.15, 1), rock("leafB", 0.15, 0.08, 0.74, 0.2, 0.2, 0.17, rng, 0.15, 1));
  return out;
}

export const CRAFTS6_YARD: Record<string, Model> = {
  loop: one(5, 5, loop), gallery6: one(1, 1, gallery), power6: one(2, 2, power), canteen6: one(2, 2, canteen), signal6: one(2, 2, signalCabin),
  thing6, sign6: one(1, 1, sign), plants6: { w: 1, d: 1, parts: { A: plantA, B: plantB, C: plantC } },
};
