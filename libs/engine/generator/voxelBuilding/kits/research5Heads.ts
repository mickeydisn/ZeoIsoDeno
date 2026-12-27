/**
 * Research, age 5: what ends a wing of the study halls (`Body.head`), three tiles wide: the calculating engine, the
 * great map and the boat house. The front looks to N; the last row joins the hall behind it, wall to wall and roof to roof. Pure.
 */
import { bay } from "./crafts5Tools.ts";
import { gableY, hallRows, head } from "./headTools.ts";
import { RESEARCH5 } from "./research5.ts";
import { beam, box, cyl, drawn, type Model, moved, portal, type Primitive, Q, rock, rod, round, type Rng, sheet, slab, TAU, turned, type Vec3 } from "./electricTools.ts";
import { gable } from "./research5Halls.ts";

/** Eaves, rise and half width of the study hall. */
const Z0 = 1.9, RISE = 1.35, HW = 1.2, TOP = Z0 + RISE;
const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, () => 0.5, 0, 1);
const face = (role: string, pts: Vec3[], t = 0.02): Primitive[] => { const s = sheet(role, pts, t); return s ? [s] : []; };
/** A spoked wheel as a few solid pieces, its axle along `axis`; `teeth`: a gear. */
function gear([x, y, z]: Vec3, r: number, w: number, axis: "x" | "y", rim = "brass5", spoke = "brass5B", spokes = 6, teeth = 0): Primitive[] {
  const c = axis === "y" ? x : y, b = axis === "y" ? y : x, at = (k: number, a: number): [number, number] => [c + Math.cos(a) * k, z + Math.sin(a) * k], p = (k: number, a: number, d = 0): Vec3 => axis === "y" ? [c + Math.cos(a) * k, b + d, z + Math.sin(a) * k] : [b + d, c + Math.cos(a) * k, z + Math.sin(a) * k];
  const n = 20, out: Primitive[] = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, e = ((i + 1) / n) * TAU; return drawn(rim, [at(r, a), at(r, e), at(r * 0.76, e), at(r * 0.76, a)], axis, b - w / 2, b + w / 2); });
  for (let i = 0; i < spokes; i++) out.push(beam(spoke, p(0, 0), p(r * 0.82, (i / spokes) * TAU), r * 0.11));
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * TAU; out.push(beam(rim, p(r * 0.96, a), p(r * 1.14, a), Math.min(w, (r * 2.6) / teeth))); }
  return [...out, rod(p(0, 0, -w * 0.8), p(0, 0, w * 0.8), r * 0.18, r * 0.18, "ind6", 10)];
}

/** A column of number wheels, brass and ivory, their notches turned outward (`side`). */
function wheels(x: number, y: number, c: number, side: number): Primitive[] {
  const out: Primitive[] = [rod([x, y, 0.3], [x, y, 1.64], 0.035, 0.035, "chr6", 6)];
  for (let i = 0; i < 6; i++) {
    const z = 0.34 + i * 0.21, turn = (((c * 3 + i * 5) % 7) - 3) * 0.16;
    out.push(cyl(i % 2 ? "brass5" : "brass5B", 0.135, 0.16, x, y, z, 12), cyl("cem", 0.144, 0.07, x, y, z + 0.045, 12));
    for (const k of [-0.45, 0.25]) { const a = (side > 0 ? 0 : Math.PI) + (k + turn) * side; out.push(box("ind6B", 0.02, 0.045, 0.055, x + Math.cos(a) * 0.145, y + Math.sin(a) * 0.145, z + 0.052, a)); }
  }
  return out;
}

/** One long side of the engine, at x = s * 0.83: bed, plate, five columns, frame and lamps. */
function bench(s: number): Primitive[] {
  const out: Primitive[] = [box("base5B", 0.66, 1.56, 0.12, s * 0.75, -0.9, 0.12), box("cem", 0.6, 1.5, 0.08, s * 0.75, -0.9, 0.24)];
  // the plate behind the wheels, on the aisle: rails of brass and dials
  out.push(box("ind6", 0.07, 1.4, 1.34, s * 0.52, -0.9, 0.3), ...[0.62, 1.04, 1.44].map((z) => box("brass5", 0.04, 1.42, 0.035, s * 0.475, -0.9, z)));
  for (const y of [-1.3, -0.9, -0.5]) out.push(rod([s * 0.5, y, 0.84], [s * 0.46, y, 0.84], 0.12, 0.12, "brass5", 12), rod([s * 0.47, y, 0.84], [s * 0.45, y, 0.84], 0.09, 0.09, "cem", 12));
  for (let c = 0; c < 5; c++) out.push(...wheels(s * 0.82, -1.52 + c * 0.31, c, s));
  out.push(box("ind6B", 0.56, 1.52, 0.09, s * 0.76, -0.9, 1.64), box("brass5", 0.6, 1.56, 0.04, s * 0.76, -0.9, 1.73));
  for (const y of [-1.65, -0.14]) out.push(rod([s * 1.0, y, 0.3], [s * 1.0, y, 1.66], 0.04, 0.04, "brass5", 8));
  // the drive shaft along the foot, lamps of amber on the top
  out.push(rod([s * 1.04, -1.62, 0.34], [s * 1.04, -0.18, 0.34], 0.035, 0.035, "chr6", 8));
  for (const y of [-1.36, -0.9, -0.44]) out.push(cyl("brass5B", 0.07, 0.05, s * 0.9, y, 1.77, 8), ball("amb6", s * 0.9, y, 1.87, 0.07));
  return out;
}

/** The pavilion, y -1.85 to 0: the hall's foot, walls' height and roof, open between brick piers, glass on brass ribs. */
function pavilion(): Primitive[] {
  const out: Primitive[] = [box("base5", 2.46, 1.88, 0.12, 0, -0.94, 0)];
  for (const x of [-1.2, 1.2]) {
    for (const [y, w] of [[-1.76, 0.2], [-0.93, 0.12], [-0.09, 0.18]]) out.push(box("red5B", 0.17, w, Z0 - 0.2, x, y, 0.12), box("cem", 0.23, w + 0.05, 0.22, x, y, 0.12), box("cem", 0.21, w + 0.04, 0.07, x, y, 0.9), box("cem", 0.22, w + 0.06, 0.07, x, y, 1.63));
    // the stone band of the eaves over a course of brick, little corbels at the piers
    const i = x > 0 ? 1.145 : -1.145;
    out.push(box("red5", 0.11, 1.85, 0.12, i, -0.925, 1.7), box("cem", 0.14, 1.85, 0.08, x * 0.975, -0.925, Z0 - 0.08));
    for (const [y, k] of [[-1.62, 1], [-1.02, -1], [-0.84, 1], [-0.21, -1]]) out.push(beam("cem", [i, y, 1.52], [i, y + k * 0.18, 1.71], 0.06));
    // the stone sill of the bed, between the piers
    out.push(box("cem", 0.12, 1.66, 0.07, x * 0.98, -0.92, 0.12));
  }
  return out;
}

/** The roof of glass: full panes under thin brass ribs, one flap raised at the ridge of each side, and over it a gear. */
function glassRoof(): Primitive[] {
  const out: Primitive[] = [], ys = [-1.74, -1.32, -0.9, -0.48, -0.02], ks = [0.02, 0.36, 0.7, 0.99];
  for (const s of [-1, 1]) {
    const at = (k: number, y: number, up = 0.02): Vec3 => [s * HW * (1 - k), y, Z0 + RISE * k + up];
    // a face given by its corners (y, k, up), turned up on either side
    const quad = (role: string, c: [number, number, number][]) => { const pts = c.map(([y, k, up]) => at(k, y, up)); return face(role, s > 0 ? pts : pts.reverse()); };
    const open = s < 0 ? 1 : 2;
    for (const y of ys) out.push(beam("brass5", at(0, y), at(1, y), 0.035));
    for (const k of ks.slice(0, 3)) out.push(beam("brass5B", at(k, -1.78), at(k, 0), 0.035));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const a = ys[i] + 0.01, b = ys[i + 1] - 0.01, k0 = ks[j] + 0.006, k1 = ks[j + 1] - 0.006, role = (i + j * 2 + (s > 0 ? 1 : 0)) % 3 ? "sky5" : "sky5B";
      if (j === 2 && i === open) {
        // the flap, hinged at the ridge, its frame and two stays
        out.push(...quad(role, [[a, k0, 0.2], [b, k0, 0.2], [b, k1, 0.02], [a, k1, 0.02]]), beam("brass5", at(k0, a, 0.2), at(k0, b, 0.2), 0.035));
        for (const y of [a, b]) out.push(beam("brass5", at(k0, y, 0.2), at(k1, y, 0.02), 0.035), beam("steel5", at(k0, y, 0), at(k0, y, 0.2), 0.022));
        continue;
      }
      out.push(...quad(role, [[a, k0, 0.013], [b, k0, 0.013], [b, k1, 0.013], [a, k1, 0.013]]));
      // glints: a narrow diagonal on a few panes
      if ((i === 0 && j === 1) || (i === 3 && j === 0) || (i === 1 && j === 1 && s < 0)) out.push(...quad("cem", [[a + 0.06, k0 + 0.04, 0.028], [a + 0.12, k0 + 0.04, 0.028], [b - 0.08, k1 - 0.04, 0.028], [b - 0.14, k1 - 0.04, 0.028]]));
    }
  }
  out.push(beam("steel5", [0, -1.86, TOP + 0.02], [0, 0.02, TOP + 0.02], 0.08));
  out.push(cyl("steel5", 0.13, 0.12, 0, -0.9, TOP, 8), rod([0, -0.9, TOP + 0.05], [0, -0.9, TOP + 0.62], 0.05, 0.04, "brass5B", 8), ...gear([0, -0.9, TOP + 0.68], 0.4, 0.1, "y", "brass5", "brass5B", 5, 14), ball("amb6", 0, -0.9, TOP + 1.2, 0.085));
  return out;
}

/** The front gable: a wall of brick from the lintel up, its great wheel before an indigo plate like a rose window. */
function front(): Primitive[] {
  const out: Primitive[] = [drawn("red5", [[-HW, 1.44], [HW, 1.44], [HW, Z0], [0, TOP], [-HW, Z0]], "y", -1.85, -1.71)];
  out.push(box("cem", 2.52, 0.2, 0.12, 0, -1.78, 1.34), box("cem", 0.5, 0.18, 0.08, -0.97, -1.79, Z0 - 0.08), box("cem", 0.5, 0.18, 0.08, 0.97, -1.79, Z0 - 0.08));
  for (const s of [-1, 1]) out.push(beam("cem", [s * 1.24, -1.79, Z0], [0, -1.79, TOP + 0.04], 0.1));
  out.push(ball("brass5", 0, -1.8, TOP + 0.13, 0.08));
  const c: Vec3 = [0, -1.915, 2.14];
  out.push(rod([0, -1.875, c[2]], [0, -1.83, c[2]], 0.77, 0.77, "cem", 24), rod([0, -1.89, c[2]], [0, -1.86, c[2]], 0.71, 0.71, "ind6B", 24));
  out.push(...gear(c, 0.65, 0.06, "y", "brass5", "brass5B", 8, 24), ...gear(c, 0.3, 0.05, "y", "brass5B", "brass5", 4));
  out.push(...gear([0.86, -1.9, 1.63], 0.21, 0.07, "y", "brass5B", "brass5", 5, 10));
  // the way in: two brass posts under the lintel, the step
  for (const x of [-0.33, 0.33]) out.push(box("base5", 0.11, 0.11, 0.2, x, -1.8, 0), rod([x, -1.8, 0.2], [x, -1.8, 1.36], 0.035, 0.035, "brass5", 8), ball("amb6", x, -1.88, 1.22, 0.06));
  out.push(box("cem", 0.56, 0.12, 0.05, 0, -1.88, 0));
  // the crank and its wheel, at the left of the way in
  out.push(box("base5", 0.3, 0.2, 0.34, -0.72, -1.76, 0.12), ...gear([-0.72, -1.89, 0.66], 0.27, 0.07, "y", "brass5", "brass5B", 4, 10), beam("steel5", [-0.72, -1.93, 0.66], [-0.56, -1.93, 0.8], 0.05), rod([-0.56, -1.95, 0.8], [-0.56, -1.86, 0.8], 0.04, 0.04, "red5", 8));
  // the printing table and its strip of numbers
  out.push(box("base5", 0.4, 0.2, 0.44, 0.74, -1.75, 0.12), box("brass5", 0.52, 0.28, 0.05, 0.74, -1.76, 0.56), box("ind6", 0.3, 0.14, 0.14, 0.74, -1.72, 0.61), rod([0.6, -1.78, 0.77], [0.88, -1.78, 0.77], 0.06, 0.06, "cem", 10));
  const tape: Vec3[] = [[0.74, -1.79, 0.78], [0.74, -1.91, 0.62], [0.74, -1.93, 0.14], [0.6, -1.94, 0.05], [0.42, -1.92, 0.05]];
  tape.slice(1).forEach((b, i) => {
    const a = tape[i], w = i < 2 ? [0.1, 0] : [0.01, 0.07];
    out.push(...face("shell6C", [[a[0] - w[0], a[1] - w[1], a[2]], [a[0] + w[0], a[1] + w[1], a[2]], [b[0] + w[0], b[1] + w[1], b[2]], [b[0] - w[0], b[1] - w[1], b[2]]]));
    out.push(box("ind6B", 0.04, 0.025, 0.02, (a[0] + b[0]) / 2 + (i % 2 ? 0.035 : -0.035), (a[1] + b[1]) / 2 - 0.015, (a[2] + b[2]) / 2));
  });
  return out;
}

/** The dial board at the end of the aisle, against the hall. */
function board(): Primitive[] {
  const out: Primitive[] = [box("ind6", 0.94, 0.08, 1.5, 0, -0.08, 0.12), box("brass5", 0.98, 0.1, 0.05, 0, -0.08, 1.62), slab("cemB", round([-0.4, 0.4, -1.72, -0.1], 0.05), 0.12, 0.135)];
  for (const [x, z, r] of [[0, 1.15, 0.2], [-0.24, 0.62, 0.11], [0.24, 0.62, 0.11]]) out.push(rod([x, -0.11, z], [x, -0.15, z], r, r, "brass5", 14), rod([x, -0.14, z], [x, -0.165, z], r * 0.76, r * 0.76, "cem", 14), beam("ind6B", [x, -0.175, z], [x + r * 0.45, -0.175, z + r * 0.4], 0.025));
  return out;
}

function calc(_rng: Rng): Primitive[] {
  // behind the engine, the hall's own two rows
  return [...hallRows(RESEARCH5.study5, [2, 0], 0), ...pavilion(), ...board(), ...bench(-1), ...bench(1), ...front(), ...glassRoof()];
}
// ---------- press5: the great map ----------
/** The map on the flat quad o + u + v, its layers stepping out to the front: sea, lands, grid, route, compass rose. */
function chart(o: Vec3, u: Vec3, v: Vec3): Primitive[] {
  const at = (a: number, b: number, up: number): Vec3 => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b - up, o[2] + u[2] * a + v[2] * b];
  const q = (role: string, pts: [number, number][], up: number) => face(role, pts.map(([a, b]) => at(a, b, up)), 0.012);
  const out: Primitive[] = [...q("cem", [[0, 0], [1, 0], [1, 1], [0, 1]], 0), ...q("sky5B", [[0.05, 0.05], [0.95, 0.05], [0.95, 0.95], [0.05, 0.95]], 0.013)];
  const land = (role: string, pts: [number, number][]) => out.push(...q(role, pts, 0.026));
  land("och6", [[0.1, 0.58], [0.2, 0.84], [0.38, 0.9], [0.46, 0.68], [0.3, 0.46]]);
  land("och6", [[0.27, 0.42], [0.43, 0.44], [0.4, 0.12], [0.3, 0.2]]);
  land("och6B", [[0.55, 0.62], [0.62, 0.88], [0.9, 0.82], [0.87, 0.6], [0.69, 0.5]]);
  land("gre6", [[0.64, 0.15], [0.61, 0.36], [0.8, 0.43], [0.9, 0.2]]);
  for (const a of [0.2, 0.4, 0.6, 0.8]) out.push(beam("ind6C", at(a, 0.05, 0.034), at(a, 0.95, 0.034), 0.01));
  for (const b of [0.25, 0.5, 0.75]) out.push(beam("ind6C", at(0.05, b, 0.034), at(0.95, b, 0.034), 0.01));
  const route: [number, number][] = [[0.2, 0.72], [0.4, 0.5], [0.55, 0.57], [0.66, 0.36], [0.76, 0.26]];
  route.slice(1).forEach(([a, b], i) => out.push(beam("red5", at(route[i][0], route[i][1], 0.046), at(a, b, 0.046), 0.022)));
  for (const [a, b] of [route[0], route[4]]) out.push(ball("red5", ...at(a, b, 0.04), 0.035));
  // the compass rose, low and east
  const c: [number, number] = [0.83, 0.68], pt = (k: number, i: number): [number, number] => [c[0] + Math.cos((i / 8) * TAU) * k / 1.56, c[1] + Math.sin((i / 8) * TAU) * k / 1.28];
  for (let i = 0; i < 8; i += 2) out.push(...q("brass5", [c, pt(0.04, i - 1), pt(0.15, i), pt(0.04, i + 1)], 0.05), ...q("red5", [c, pt(0.025, i), pt(0.09, i + 1), pt(0.025, i + 2)], 0.064));
  return out;
}

/** A roller along x: indigo drum, brass bands and flanges. */
function roller(x0: number, x1: number, y: number, z: number): Primitive[] {
  const ring = (x: number, w: number, r: number, role: string) => rod([x - w / 2, y, z], [x + w / 2, y, z], r, r, role, 16);
  return [rod([x0, y, z], [x1, y, z], 0.185, 0.185, "ind6", 16), ring(x0 + 0.017, 0.06, 0.2, "brass5"), ring(x1 - 0.017, 0.06, 0.2, "brass5"), ring(x0 + 0.13, 0.03, 0.195, "brass5B"), ring(x1 - 0.13, 0.03, 0.195, "brass5B")];
}

/** The body of the study hall going on to the open gable: side walls with their windows, the roof. */
function pressBody(): Primitive[] {
  const out: Primitive[] = [box("base5", 2.46, 1.62, 0.12, 0, -0.3, 0), box("cemB", 2.1, 1.5, 0.015, 0, -0.35, 0.12)];
  for (const s of [-1, 1]) {
    out.push(box("red5", 0.14, 1.53, Z0 - 0.14, s * 1.13, -0.265, 0.12), box("cem", 0.14, 1.53, 0.07, s * 1.16, -0.265, 0.9), box("cem", 0.14, 1.53, 0.08, s * 1.17, -0.265, Z0 - 0.08));
    for (const y of [-0.68, 0.08]) out.push(...turned([...moved(bay(-s * y, 0.22, 0.42, 0.56, "lit4"), 0, -HW), ...moved(bay(-s * y, 1.1, 0.42, 0.6, "sky5"), 0, -HW)], (s > 0 ? 1 : 3) * Q));
  }
  out.push(...gable({ rect: [-HW, HW, -1.1, 0.5], z0: Z0, rise: RISE, ridge: "y", roof: "ind6", cap: "red5", c0: false, c1: false, glass: false }));
  // inside, a lit wall with its shelves, seen beside the map
  out.push(box("lit4", 2.12, 0.08, Z0 - 0.14, 0, -0.56, 0.13), ...[0.55, 1.0, 1.45].map((z) => box("crate5D", 2.12, 0.06, 0.04, 0, -0.62, z)));
  return out;
}

/** The front gable, open on two storeys: brick piers, the stone band, the brick triangle with its compass. */
function pressFront(): Primitive[] {
  const out: Primitive[] = [];
  for (const x of [-1.08, 1.08]) out.push(box("red5", 0.24, 0.14, 1.99, x, -1.1, 0), box("cem", 0.28, 0.18, 0.2, x, -1.1, 0), box("cem", 0.28, 0.18, 0.07, x, -1.1, 0.9), box("cem", 0.28, 0.18, 0.07, x, -1.1, 1.62));
  out.push(drawn("red5", [[-1.11, 2.02], [1.11, 2.02], [0, TOP]], "y", -1.17, -1.04), box("cem", 2.5, 0.2, 0.1, 0, -1.11, 1.96));
  for (const s of [-1, 1]) out.push(beam("cem", [s * 1.24, -1.19, Z0], [0, -1.19, TOP + 0.04], 0.1));
  out.push(ball("brass5", 0, -1.19, TOP + 0.13, 0.08));
  out.push(rod([0, -1.2, 2.5], [0, -1.16, 2.5], 0.32, 0.32, "cem", 20), rod([0, -1.215, 2.5], [0, -1.19, 2.5], 0.27, 0.27, "ind6B", 20), ...gear([0, -1.23, 2.5], 0.27, 0.035, "y", "brass5", "brass5B", 8));
  return out;
}

/** The two rollers, their gears at the west end, the map coming down and curling out on its low table. */
function pressMachine(): Primitive[] {
  const out: Primitive[] = [...roller(-0.95, 0.95, -1.14, 1.78), ...roller(-0.95, 0.68, -1.19, 0.45), ...chart([-0.9, -1.4, 0.48], [1.56, 0, 0], [0, 0.055, 1.28])];
  // the gear train, on stub axles from the west pier
  for (let i = 0; i < 4; i++) {
    const y = -1.19 + (0.05 * i) / 3, z = 0.45 + (1.33 * i) / 3;
    out.push(...gear([-1.28, y, z], 0.21, 0.07, "x", i % 2 ? "brass5B" : "brass5", i % 2 ? "brass5" : "brass5B", 4, 10), rod([-1.3, y, z], [i === 0 || i === 3 ? -0.93 : -1.15, y, z], 0.035, 0.035, "chr6", 8));
  }
  // the east bearing of the low roller, on its post
  out.push(box("steel5", 0.07, 0.14, 0.52, 0.73, -1.19, 0), rod([0.66, -1.19, 0.45], [0.8, -1.19, 0.45], 0.06, 0.06, "brass5", 10));
  // the low table, the end of the map and its curl
  out.push(box("crate5", 1.62, 0.32, 0.05, -0.14, -1.28, 0.11), ...[-0.91, 0.63].flatMap((x) => [-1.4, -1.17].map((y) => box("crate5D", 0.06, 0.06, 0.11, x, y, 0))));
  out.push(...face("cem", [[-0.9, -1.4, 0.175], [0.66, -1.4, 0.175], [0.66, -1.2, 0.265], [-0.9, -1.2, 0.265]]), rod([-0.9, -1.4, 0.205], [0.66, -1.4, 0.205], 0.046, 0.046, "cemB", 10));
  for (const x of [-0.91, 0.67]) out.push(rod([x - 0.012, -1.4, 0.205], [x + 0.012, -1.4, 0.205], 0.028, 0.028, "red5", 8));
  // the way in, east of the roller: step, brass posts, a lamp
  out.push(box("cem", 0.28, 0.26, 0.05, 0.82, -1.26, 0), rod([0.93, -1.2, 0], [0.93, -1.2, 1.3], 0.025, 0.025, "brass5", 8), ball("amb6", 0.93, -1.23, 1.34, 0.065));
  return out;
}

/** Rolled maps in a low rack at the foot of the west wall. */
function rack(): Primitive[] {
  const out: Primitive[] = [];
  for (const y of [-0.78, -0.22, 0.34]) out.push(box("crate5D", 0.22, 0.05, 0.05, -1.31, y, 0.04), box("crate5D", 0.04, 0.05, 0.46, -1.4, y, 0));
  for (let l = 0; l < 2; l++) for (let i = 0; i < 2; i++) {
    const x = -1.35 + i * 0.1 - l * 0.02, z = 0.14 + l * 0.17 + i * 0.03;
    out.push(rod([x, -0.86, z], [x, 0.42, z], 0.065, 0.065, ["cem", "sky5B", "cemB"][(l + i) % 3], 8), rod([x, -0.885, z], [x, -0.86, z], 0.04, 0.04, ["ind6", "red5", "brass5"][(l + 2 * i) % 3], 8));
  }
  return out;
}

/** The great globe on the front of the ridge: lands, a brass meridian and equator, its stand. */
function globe(): Primitive[] {
  const c: Vec3 = [0, -0.78, TOP + 0.55], R = 0.33, on = (lon: number, lat: number, r = R): Vec3 => [c[0] + Math.cos(lat) * Math.cos(lon) * r, c[1] + Math.cos(lat) * Math.sin(lon) * r, c[2] + Math.sin(lat) * r];
  const out: Primitive[] = [cyl("steel5", 0.16, 0.08, 0, c[1], TOP - 0.01, 10), rod([0, c[1], TOP], [0, c[1], c[2] - R], 0.06, 0.045, "brass5B", 8), ball("blue5", ...c, R)];
  for (const [lon, lat, r, role] of [[-2.2, 0.35, 0.13, "gre6"], [-1.9, -0.2, 0.1, "och6"], [-1.2, 0.55, 0.11, "och6"], [-0.6, 0.05, 0.13, "gre6"], [0.5, 0.4, 0.12, "och6"], [1.6, -0.1, 0.13, "gre6"], [2.7, 0.2, 0.12, "och6"], [-2.9, -0.5, 0.09, "gre6"]] as const) out.push(ball(role, ...on(lon, lat, R - r * 0.65), r));
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU, b = ((i + 1) / 20) * TAU, m = (t: number): Vec3 => [c[0] + Math.cos(t) * (R + 0.06), c[1], c[2] + Math.sin(t) * (R + 0.06)];
    out.push(beam("brass5", m(a), m(b), 0.035), beam("brass5B", on(a, 0, R + 0.012), on(b, 0, R + 0.012), 0.025));
  }
  return [...out, ball("amb6", c[0], c[1], c[2] + R + 0.12, 0.055)];
}

function press(_rng: Rng): Primitive[] {
  return [...hallRows(RESEARCH5.study5, [0], 0.5), ...pressBody(), ...pressFront(), ...pressMachine(), ...rack(), ...globe()];
}

// ---------- basin5: the boat house ----------
const path = (role: string, pts: Vec3[], w: number): Primitive[] => pts.slice(1).map((p, i) => beam(role, pts[i], p, w));

/** The test basin, out into the open: brick sides in the hall's wall line, stone copings, water with white waves. */
function tank(): Primitive[] {
  const out: Primitive[] = [box("blue5", 2.2, 2.68, 0.4, 0, -0.44, 0)];
  for (const s of [-1, 1]) {
    out.push(box("red5", 0.16, 2.8, 0.5, s * 1.17, -0.46, 0), box("cem", 0.22, 2.84, 0.07, s * 1.17, -0.48, 0.5));
    for (let i = 0; i <= 8; i++) out.push(box("cemB", 0.05, 0.09, 0.5, s * 1.26, -1.8 + i * 0.335, 0));
    out.push(box("base5", 0.05, 2.8, 0.1, s * 1.265, -0.46, 0), box("steel5", 0.04, 2.6, 0.035, s * 1.17, -0.46, 0.57));
  }
  out.push(box("red5", 2.18, 0.16, 0.5, 0, -1.85, 0), box("cem", 2.56, 0.2, 0.072, 0, -1.85, 0.5));
  for (let i = 0; i <= 6; i++) out.push(box("cemB", 0.09, 0.05, 0.5, -1.02 + i * 0.34, -1.93, 0));
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) {
    const x = -0.82 + j * 0.4 + (i % 2) * 0.12, y = -1.65 + i * 0.33;
    if (Math.abs(x) > 0.34 || y > -0.3) out.push(...path((i + j) % 3 ? "cem" : "sky5B", [[x - 0.1, y, 0.405], [x, y + 0.06, 0.42], [x + 0.1, y, 0.405]], 0.022));
  }
  return out;
}

/** The model ship in the basin, bow to the front: hull, deck, two masts with their sails and rigging. */
function ship(): Primitive[] {
  const hull = (role: string, k: number, z0: number, z1: number) => slab(role, [[0, -1.65 - 0.02 * k], [0.28 * k, -1.37], [0.25 * k, -0.49], [0.14 * k, -0.31], [-0.14 * k, -0.31], [-0.25 * k, -0.49], [-0.28 * k, -1.37]], z0, z1);
  const out: Primitive[] = [hull("red5", 0.8, 0.38, 0.52), hull("ind6", 1, 0.52, 0.66), hull("brass5", 1.05, 0.66, 0.69), hull("crate5", 0.88, 0.69, 0.71), box("cem", 0.26, 0.22, 0.15, 0, -0.5, 0.71), box("ind6", 0.3, 0.26, 0.03, 0, -0.5, 0.86)];
  // the white foam along the hull
  for (const s of [-1, 1]) out.push(...path("cem", [[0, -1.73, 0.41], [s * 0.34, -1.37, 0.41], [s * 0.3, -0.49, 0.41], [s * 0.18, -0.26, 0.41]], 0.025));
  for (const s of [-1, 1]) for (const y of [-1.3, -1.08, -0.86, -0.64]) out.push(rod([s * 0.255, y, 0.59], [s * 0.29, y, 0.59], 0.033, 0.033, "brass5B", 8));
  for (const [y, h] of [[-1.25, 1.66], [-0.76, 1.92]]) {
    out.push(rod([0, y, 0.69], [0, y, h], 0.028, 0.018, "crate5D", 6), ball("red5", 0, y, h + 0.03, 0.04), ...face("red5", [[0, y, h - 0.02], [0, y + 0.2, h - 0.07], [0, y, h - 0.12]]), ...face("red5", [[0, y, h - 0.12], [0, y + 0.2, h - 0.07], [0, y, h - 0.02]]));
    for (const [z, w, t] of [[0.84, 0.36, 0.4], [1.3, 0.28, h - 1.45]]) {
      out.push(drawn("cem", [[-w, z], [w, z], [w * 0.8, z + t], [-w * 0.8, z + t]], "y", y - 0.07, y - 0.035), rod([-w, y - 0.05, z + t], [w, y - 0.05, z + t], 0.02, 0.02, "crate5D", 5), rod([-w - 0.02, y - 0.05, z], [w + 0.02, y - 0.05, z], 0.016, 0.016, "crate5D", 5));
    }
    for (const s of [-1, 1]) out.push(beam("steel5D", [0, y, h - 0.06], [s * 0.24, y + 0.1, 0.71], 0.01));
  }
  out.push(beam("crate5D", [0, -1.55, 0.69], [0, -1.92, 0.95], 0.035), beam("steel5D", [0, -1.9, 0.94], [0, -1.25, 1.66], 0.01), beam("steel5D", [0, -1.25, 1.66], [0, -0.76, 1.92], 0.01));
  return out;
}

/** The carriage of brass on its rails: a low bridge, its box of instruments, the arm that holds the stern. */
function carriage(): Primitive[] {
  const out: Primitive[] = [], Y = -0.33;
  for (const s of [-1, 1]) {
    for (const dy of [-0.11, 0.11]) out.push(beam("brass5", [s * 1.17, Y + dy, 0.66], [s * 1.17, Y + dy * 0.6, 1.16], 0.065), rod([s * 1.13, Y + dy, 0.67], [s * 1.21, Y + dy, 0.67], 0.07, 0.07, "steel5", 10));
    out.push(box("brass5B", 0.1, 0.34, 0.07, s * 1.17, Y, 0.72));
  }
  for (const dy of [-0.07, 0.07]) {
    out.push(beam("brass5", [-1.2, Y + dy, 1.18], [1.2, Y + dy, 1.18], 0.07), beam("brass5B", [-1.17, Y + dy, 0.99], [1.17, Y + dy, 0.99], 0.035));
    for (let i = 0; i < 8; i++) out.push(beam("brass5B", [-1.17 + i * 0.2925, Y + dy, i % 2 ? 1.17 : 0.99], [-1.17 + (i + 1) * 0.2925, Y + dy, i % 2 ? 0.99 : 1.17], 0.025));
  }
  out.push(box("ind6", 0.46, 0.22, 0.24, 0, Y, 1.2), box("brass5", 0.5, 0.26, 0.04, 0, Y, 1.44), rod([0, Y - 0.11, 1.32], [0, Y - 0.14, 1.32], 0.085, 0.085, "cem", 12), beam("red5", [0, Y - 0.15, 1.32], [0.05, Y - 0.15, 1.37], 0.018));
  out.push(beam("steel5", [0, Y + 0.04, 1.2], [0, Y + 0.02, 0.8], 0.06), box("brass5", 0.18, 0.1, 0.08, 0, -0.31, 0.74), ...[-0.15, 0.15].map((x) => ball("amb6", x, Y, 1.53, 0.055)));
  return out;
}

/** The boat house behind: brick piers on the copings, the hall's roof, an open truss with its anchor, the back wall. */
function boathouse(): Primitive[] {
  const out: Primitive[] = [];
  for (const s of [-1, 1]) {
    for (const [y, w] of [[-0.1, 0.18], [0.9, 0.18]]) out.push(box("red5B", 0.17, w, Z0 - 0.62, s * 1.17, y, 0.57), box("cem", 0.23, w + 0.04, 0.12, s * 1.17, y, 0.57), box("cem", 0.22, w + 0.04, 0.07, s * 1.17, y, 1.55));
    out.push(box("cem", 0.2, 1.2, 0.09, s * 1.16, 0.4, Z0 - 0.1), beam("cem", [s * 1.17, -0.02, 1.55], [s * 1.17, 0.22, Z0 - 0.09], 0.06), beam("cem", [s * 1.17, 0.82, 1.55], [s * 1.17, 0.58, Z0 - 0.09], 0.06));
    // the roof: a slope of slate, its brass edge
    out.push(drawn("ind6", [[s * HW, Z0], [0, TOP], [0, TOP - 0.08], [s * HW, Z0 - 0.06]], "y", -0.2, 1.0), beam("brass5B", [s * 1.22, -0.2, Z0], [s * 1.22, 1, Z0], 0.05));
    // the truss
    out.push(beam("brass5", [s * 1.2, -0.23, Z0 - 0.02], [0, -0.23, TOP - 0.02], 0.08), beam("steel5", [s * 0.6, -0.19, Z0], [s * 0.6, -0.19, Z0 + RISE / 2], 0.05), beam("steel5", [s * 0.6, -0.19, Z0], [0, -0.19, Z0 + RISE / 2], 0.04), beam("steel5", [s * 0.6, -0.19, Z0 + RISE / 2], [s * 0.95, -0.19, Z0], 0.035));
    out.push(ball("amb6", s * 1.16, -0.25, 1.68, 0.06));
  }
  out.push(beam("brass5", [-1.22, -0.21, Z0 - 0.04], [1.22, -0.21, Z0 - 0.04], 0.08), beam("steel5", [0, -0.19, Z0], [0, -0.19, TOP], 0.05), beam("steel5", [0, -0.22, TOP + 0.02], [0, 1.02, TOP + 0.02], 0.08), ball("brass5", 0, -0.24, TOP + 0.08, 0.075));
  // the anchor: ring, stock, shank, two arms and their flukes
  const y = -0.29, z = 2.08;
  out.push(beam("brass5", [0, y, z], [0, y, z + 0.66], 0.08), beam("brass5B", [-0.22, y, z + 0.52], [0.22, y, z + 0.52], 0.055), ...[-0.22, 0.22].map((x) => ball("brass5B", x, y, z + 0.52, 0.045)));
  for (let i = 0; i < 12; i++) { const p = (k: number): Vec3 => [Math.cos((k / 12) * TAU) * 0.09, y, z + 0.75 + Math.sin((k / 12) * TAU) * 0.09]; out.push(beam("brass5", p(i), p(i + 1), 0.035)); }
  for (const s of [-1, 1]) out.push(...path("brass5", [[0, y, z], [s * 0.2, y, z + 0.04], [s * 0.34, y, z + 0.18]], 0.075), drawn("brass5B", [[s * 0.27, z + 0.16], [s * 0.45, z + 0.16], [s * 0.38, z + 0.32]], "y", y - 0.03, y + 0.03), beam("steel5", [0, -0.2, z + 0.5], [s * 0.01, y, z + 0.5], 0.03));
  // the wall against the hall, its door and windows
  out.push(gableY("red5", HW - 0.02, 0.96, 1.06, Z0 - 0.04, TOP - 0.09), box("cem", 2.36, 0.04, 0.07, 0, 0.95, 0.9), box("cem", 2.36, 0.04, 0.08, 0, 0.95, Z0 - 0.08));
  for (const x of [-0.68, 0.68]) out.push(...moved([...bay(x, 0.45, 0.42, 0.4, "lit4"), ...bay(x, 1.1, 0.42, 0.55, "sky5")], 0, 0.96));
  out.push(...moved(portal(0, -0.02, 0.44, 0.76, "brass5"), 0, 0.96), rod([0, 0.93, 2.45], [0, 0.97, 2.45], 0.26, 0.26, "cem", 18), rod([0, 0.91, 2.45], [0, 0.94, 2.45], 0.2, 0.2, "sky5", 18), box("steel5D", 0.4, 0.02, 0.025, 0, 0.9, 2.44), box("steel5D", 0.025, 0.02, 0.4, 0, 0.9, 2.25));
  return out;
}

/** At the front end of the basin: the depth gauge and the sluice wheel on the stone rim. */
function rim(): Primitive[] {
  const out: Primitive[] = [box("cem", 0.11, 0.05, 0.68, -0.82, -1.86, 0.57), box("brass5", 0.15, 0.09, 0.05, -0.82, -1.86, 1.25), ball("amb6", -0.82, -1.86, 1.36, 0.06)];
  for (let i = 0; i < 6; i++) out.push(box(i % 2 ? "red5" : "ind6", i % 2 ? 0.08 : 0.05, 0.02, 0.028, -0.82, -1.895, 0.66 + i * 0.1));
  out.push(box("base5", 0.22, 0.16, 0.16, 0.75, -1.83, 0.57), rod([0.75, -1.83, 0.72], [0.75, -1.83, 0.92], 0.035, 0.035, "steel5", 8), ...gear([0.75, -1.88, 0.92], 0.21, 0.05, "y", "red5", "brass5", 5), rod([0.75, -1.88, 0.92], [0.75, -1.83, 0.92], 0.03, 0.03, "chr6", 6));
  for (const x of [-1.17, 1.17]) out.push(cyl("cem", 0.085, 0.12, x, -1.85, 0.57, 8), ball("brass5", x, -1.85, 0.75, 0.07));
  return out;
}

/** The brass ship on the ridge, the weather vane. */
function vane(): Primitive[] {
  const y = 0.34, z = TOP + 0.24;
  return [cyl("steel5", 0.09, 0.07, 0, y, TOP, 8), rod([0, y, TOP], [0, y, z + 0.34], 0.025, 0.018, "brass5B", 6), beam("steel5", [0, y - 0.3, TOP + 0.14], [0, y + 0.3, TOP + 0.14], 0.025),
    drawn("brass5", [[y - 0.3, z + 0.1], [y + 0.28, z + 0.1], [y + 0.18, z - 0.03], [y - 0.16, z - 0.03]], "x", -0.03, 0.03),
    drawn("brass5B", [[y - 0.25, z + 0.13], [y - 0.02, z + 0.13], [y - 0.02, z + 0.34]], "x", -0.02, 0.02), drawn("brass5B", [[y + 0.02, z + 0.13], [y + 0.24, z + 0.13], [y + 0.02, z + 0.3]], "x", -0.02, 0.02), ball("amb6", 0, y, z + 0.38, 0.045)];
}

function basin(_rng: Rng): Primitive[] {
  return [...hallRows(RESEARCH5.study5, [0], 1), ...boathouse(), ...tank(), ...ship(), ...carriage(), ...rim(), ...vane()];
}

export const RESEARCH5_HEADS: Record<string, Model> = { calc5: head(4, calc), press5: head(3, press), basin5: head(4, basin) };
