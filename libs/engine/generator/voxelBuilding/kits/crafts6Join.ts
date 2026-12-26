/**
 * Joined trades of age 6: each one keeps its single building's object, big and in front, beside a shell of ivory that
 * the passage joins to the hall behind. Pure.
 */
import { apron, beam, box, cable, coil, curve, cyl, disc, drawn, fan, flywheel, insulator, lamp, type Model, moved, neck6, one, planter, portal, type Primitive, Q, ribbon, rock, rod, round, roundHouse, type Rng, shellHouse, slab, spun, TAU, turned, type Vec3 } from "./electricTools.ts";

const even = () => 0.5;
const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, even, 0, 1);
/** A path of straight pieces through `pts`. */
const path = (role: string, pts: Vec3[], w: number): Primitive[] => pts.slice(1).map((p, i) => beam(role, pts[i], p, w));
/** A wheel on an axle along x or y: its tyre, its hub. */
const wheel = (x: number, y: number, z: number, r: number, axis: "x" | "y", w = 0.07): Primitive[] => {
  const p = (d: number): Vec3 => axis === "x" ? [x + d, y, z] : [x, y + d, z];
  return [rod(p(-w / 2), p(w / 2), r, r, "nav6", 12), rod(p(-w / 2 - 0.012), p(w / 2 + 0.012), r * 0.66, r * 0.66, "chr6", 12), rod(p(-w / 2 - 0.028), p(w / 2 + 0.028), r * 0.22, r * 0.22, "nav6B", 8)];
};
/** Rails along x or y from a to b, their middle at c, on sleepers. */
const rails = (a: number, b: number, c: number, axis: "x" | "y", gauge = 0.5): Primitive[] => {
  const n = Math.round((b - a) / 0.24), at = (u: number, v: number): [number, number] => axis === "x" ? [u, v] : [v, u];
  return [
    ...Array.from({ length: n }, (_, i) => box("slab6D", ...at(0.09, gauge + 0.24), 0.03, ...at(a + ((i + 0.5) * (b - a)) / n, c), 0.028)),
    ...[-1, 1].map((s) => box("chr6B", ...at(b - a, 0.05), 0.05, ...at((a + b) / 2, c + (s * gauge) / 2), 0.055)),
  ];
};

/** A steel lattice tower on four legs, cross bars and a platform on each step, tapering up; `w` its half width at the foot. */
const lattice = (x: number, y: number, h: number, w: number, role = "chr6", step = 0.7): Primitive[] => {
  const out: Primitive[] = [], at = (z: number) => w * (1 - (0.4 * z) / h);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([x + a * w, y + b * w, 0], [x + a * w * 0.6, y + b * w * 0.6, h], 0.04, 0.03, role, 6));
  for (let z = step; z < h - 0.2; z += step) {
    const k = at(z);
    out.push(box("chr6B", 2 * k + 0.08, 2 * k + 0.08, 0.04, x, y, z), beam("chr6B", [x - k, y - k, z], [x + k, y - k, z], 0.025), beam("chr6B", [x + k, y - k, z], [x + k, y + k, z], 0.025), beam("chr6B", [x + k, y + k, z], [x - k, y + k, z], 0.025), beam("chr6B", [x - k, y + k, z], [x - k, y - k, z], 0.025));
  }
  return out;
};
/** A tower of copper coil on its foot, bands of enamel, a glow on its top. */
const coilTower = (x: number, y: number, h: number): Primitive[] => {
  const out: Primitive[] = [cyl("nav6", 0.36, 0.1, x, y, 0, 14), cyl("cop6", 0.27, h - 0.2, x, y, 0.1, 14)];
  for (let i = 0; 0.5 + i * 0.4 < h - 0.3; i++) out.push(cyl(i % 2 ? "och6" : "cop6C", 0.31, 0.07, x, y, 0.5 + i * 0.4, 14));
  return [...out, cyl("chr6", 0.3, 0.1, x, y, h - 0.1, 14), ball("glow6", x, y, h + 0.04, 0.08)];
};
/** A block of two storeys with round corners, ribbons of glass and a flat roof with copper ducts; x, y its middle. */
const block2 = (x: number, y: number, w: number, d: number, r: string): Primitive[] => {
  const R: [number, number, number, number] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2];
  const out: Primitive[] = [slab("slab6D", round([R[0] - 0.04, R[1] + 0.04, R[2] - 0.04, R[3] + 0.04], 0.3), 0, 0.08), slab(r, round(R, 0.3), 0.08, 0.7), slab("shell6C", round(R, 0.3), 0.7, 0.76), slab(r, round(R, 0.3), 0.76, 1.3), slab("shell6C", round(R, 0.3), 1.3, 1.36)];
  for (const z of [0.2, 0.9]) out.push(box("glass6", w - 0.6, 0.03, 0.4, x, R[2] - 0.01, z), box("glass6", w - 0.6, 0.03, 0.4, x, R[3] + 0.01, z), box("glass6", 0.03, d - 0.6, 0.4, R[0] - 0.01, y, z), box("glass6", 0.03, d - 0.6, 0.4, R[1] + 0.01, y, z));
  // the ducts on the roof, a pipe between two of them
  out.push(cyl("cop6", 0.09, 0.6, x - w * 0.3, y, 1.36, 10), cyl("chr6", 0.11, 0.06, x - w * 0.3, y, 1.96, 10), cyl("cop6", 0.08, 0.45, x + w * 0.22, y + d * 0.15, 1.36, 10), rod([x - w * 0.3, y - d * 0.2, 1.5], [x + w * 0.22, y - d * 0.2, 1.5], 0.07, 0.07, "cop6", 8));
  return out;
};
/** A half cylinder lying on its side along y: its round top, its flat foot on z, a pane of glass at its front end. */
const halfCyl = (x: number, y0: number, y1: number, z: number, r: number, role: string): Primitive[] => {
  const arc = (rr: number): [number, number][] => Array.from({ length: 13 }, (_, i): [number, number] => [x - Math.cos((i / 12) * Math.PI) * rr, z + Math.sin((i / 12) * Math.PI) * rr]);
  return [drawn(role, arc(r), "y", y0, y1), drawn("glass6", arc(r - 0.12), "y", y0 - 0.03, y0 + 0.02), ...[0.3, 0.6, 0.9].map((t) => drawn("chr6", arc(r + 0.03), "y", y0 + (y1 - y0) * t, y0 + (y1 - y0) * t + 0.035))];
};
/** A block of one storey with round corners and a roof of glass sloping up towards +y; x, y its middle. */
const slanted = (x: number, y: number, w: number, d: number, r: string): Primitive[] => {
  const R: [number, number, number, number] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2];
  return [slab("slab6D", round([R[0] - 0.04, R[1] + 0.04, R[2] - 0.04, R[3] + 0.04], 0.3), 0, 0.08), slab(r, round(R, 0.3), 0.08, 1.0), drawn("glass6", [[R[2], 1.0], [R[3], 1.5], [R[3], 1.58], [R[2], 1.08]], "x", R[0], R[1]), beam("chr6", [R[0], R[2], 1.04], [R[0], R[3], 1.54], 0.03), beam("chr6", [R[1], R[2], 1.04], [R[1], R[3], 1.54], 0.03), box("glass6", w - 0.6, 0.03, 0.5, x, R[2] - 0.01, 0.3), cyl("cop6", 0.08, 0.4, x + w * 0.3, y, 1.0, 10)];
};
/** A tall cell of teal on a foot, rings of glow, a copper cap with a lamp on it. */
const tallCell = (x: number, y: number, h: number): Primitive[] => [cyl("nav6", 0.22, 0.1, x, y, 0, 12), cyl("tea6", 0.19, h - 0.3, x, y, 0.1, 12), ...[0.9, 1.8, 2.7].map((z) => cyl("glow6", 0.2, 0.05, x, y, z, 12)), cyl("cop6", 0.17, 0.12, x, y, h - 0.2, 12), ball("amb6", x, y, h, 0.08)];
/** A row of giant cans stacked up a tower of `n` cans, a lamp on top. */
const canTower = (x: number, y: number, n: number): Primitive[] => [...Array.from({ length: n }, (_, i) => [cyl("chr6", 0.34, 0.52, x, y, i * 0.6, 14), cyl("cor6", 0.35, 0.06, x, y, i * 0.6 + 0.24, 14), cyl("chr6B", 0.36, 0.03, x, y, i * 0.6 + 0.52, 14)]).flat(), ball("amb6", x, y, n * 0.6 + 0.1, 0.08)];

// ---------- loco6: a streamlined locomotive half out of a tall open shell ----------
/** A hollow shell along y: the strips of its arch, one by one, so that one sees inside. */
function hollow(c: number, half: number, z: number, rise: number, b0: number, b1: number, role: (i: number) => string, t = 0.09): Primitive[] {
  const o = curve(half, z, rise, 12, c), n = curve(half - t, z, rise - t, 12, c);
  return Array.from({ length: 12 }, (_, i) => drawn(role(i), [o[i], o[i + 1], n[i + 1], n[i]], "y", b0, b1));
}
function loco(rng: Rng): Primitive[] {
  const C = 0.3, W = 0.55, RISE = 1.6, Y0 = -0.15, Y1 = 1.6, out: Primitive[] = [...apron([-2.46, 2.46, -1.96, 1.96], 0.7), ...rails(-1.96, 1.5, C, "y", 0.6)];
  // the shed: low walls with ribbons, the hollow arch with a blue back, copper ribs, its red foot
  for (const s of [-1, 1]) {
    const x = C + s * 1.2;
    out.push(box("red6", 0.14, Y1 - Y0, 0.16, x, (Y0 + Y1) / 2, 0), box("glass6B", 0.08, Y1 - Y0, W - 0.26, x, (Y0 + Y1) / 2, 0.16), box("shell6C", 0.15, Y1 - Y0, 0.1, x, (Y0 + Y1) / 2, W - 0.1));
    out.push(...moved(turned(ribbon(Y0 + 0.04, Y1 - 0.04, 0, 0.16, W - 0.26, 0.25, 0.45, s + 3), s * Q), x + s * 0.05, 0));
  }
  out.push(...hollow(C, 1.26, W, RISE, Y0, Y1, (i) => i > 3 && i < 8 ? (i % 2 ? "azu6" : "azu6B") : i % 2 ? "shell6" : "shell6C"));
  for (const y of [Y0, 0.72, Y1 - 0.06]) out.push(...hollow(C, 1.32, W - 0.02, RISE + 0.07, y - 0.04, y + 0.06, () => "cop6", 0.13));
  // the mouth of light, the red stripe under the springing
  out.push(...hollow(C, 1.16, W, RISE - 0.1, Y0 - 0.025, Y0 + 0.01, () => "glow6", 0.05));
  for (const s of [-1, 1]) out.push(box("red6", 0.04, Y1 - Y0, 0.08, C + s * 1.275, (Y0 + Y1) / 2, W), box("red6", 0.22, 0.16, W, C + s * 1.2, Y0, 0), ball("amb6", C + s * 1.2, Y0 - 0.1, W + 0.02, 0.07));
  // the far end: a fan of glass, seen from behind and through the mouth
  out.push(drawn("shell6", curve(1.2, W, RISE - 0.05, 12, C), "y", Y1 - 0.12, Y1 - 0.04), box("shell6B", 2.4, 0.08, W, C, Y1 - 0.08, 0));
  out.push(...moved(turned(fan(1.22, W, RISE - 0.04, 0), 2 * Q), C, Y1 - 0.01), ...moved(turned(ribbon(-1.1, 1.1, 0, 0.16, W - 0.26, 0.27, 0.4, 2), 2 * Q), C, Y1));

  // the locomotive: its bogies, its rounded nose stepping back as it rises
  const body = (role: string, hw: number, y0: number, z0: number, z1: number, r = 0.34) => slab(role, round([C - hw, C + hw, y0, 0.75], [r, 0.08, 0.08, r]), z0, z1);
  for (const y of [-1.35, -1.02, -0.3, 0.03]) for (const s of [-1, 1]) out.push(...wheel(C + s * 0.3, y, 0.25, 0.16, "x", 0.08));
  out.push(body("nav6", 0.36, -1.6, 0.25, 0.37), body("red6B", 0.44, -1.76, 0.34, 0.44), body("red6", 0.46, -1.82, 0.44, 0.68), body("shell6C", 0.475, -1.8, 0.68, 0.79), body("red6", 0.46, -1.74, 0.79, 0.88));
  out.push(body("pane6", 0.42, -1.56, 0.88, 1.11, 0.3), body("red6", 0.44, -1.46, 1.11, 1.2, 0.3), body("shell6B", 0.34, -1.24, 1.2, 1.27, 0.26));
  for (const y of [-1.0, -0.62, -0.24, 0.14, 0.52]) for (const s of [-1, 1]) out.push(box("red6", 0.04, 0.07, 0.24, C + s * 0.425, y, 0.88), box("chr6", 0.03, 0.2, 0.1, C + s * 0.465, y + 0.19, 0.5));
  out.push(box("chr6", 0.03, 0.06, 0.23, C, -1.565, 0.88), ...[-1, 1].map((s) => box("chr6", 0.025, 0.04, 0.23, C + s * 0.24, -1.54, 0.88, s * 0.3)));
  // headlamp, buffers, a bright line along the nose
  out.push(rod([C, -1.8, 0.62], [C, -1.87, 0.62], 0.14, 0.13, "chr6", 12), rod([C, -1.85, 0.62], [C, -1.9, 0.62], 0.095, 0.08, "lit6", 12));
  for (const s of [-1, 1]) out.push(rod([C + s * 0.26, -1.7, 0.39], [C + s * 0.26, -1.9, 0.39], 0.035, 0.035, "chr6B", 8), rod([C + s * 0.26, -1.9, 0.39], [C + s * 0.26, -1.93, 0.39], 0.075, 0.075, "chr6", 10), ball("amb6", C + s * 0.28, -1.76, 0.56, 0.045));
  // the pantograph under the wire
  for (const s of [-1, 1]) out.push(...path("nav6", [[C + s * 0.16, -0.7, 1.27], [C + s * 0.16, -0.98, 1.46], [C + s * 0.16, -0.74, 1.66]], 0.035));
  out.push(box("nav6", 0.6, 0.06, 0.035, C, -0.74, 1.65), box("cop6", 0.34, 0.3, 0.04, C, -0.7, 1.26));
  out.push(beam("nav6", [C, -1.82, 1.72], [C, Y0, 1.72], 0.022));
  // the two masts of the line
  for (const s of [-1, 1]) {
    const x = C + s * 0.98;
    out.push(cyl("shell6B", 0.11, 0.1, x, -1.66, 0, 10), rod([x, -1.66, 0.08], [x, -1.66, 1.98], 0.045, 0.032, "chr6", 8), beam("chr6", [x, -1.66, 1.88], [C, -1.66, 1.88], 0.03), beam("chr6B", [x, -1.66, 1.55], [C + s * 0.5, -1.66, 1.88], 0.022), ball("amb6", x, -1.66, 2.02, 0.06));
  }
  out.push(beam("nav6", [C, -1.66, 1.88], [C, -1.66, 1.72], 0.02));
  // wheelsets on their own bit of rail, spare parts
  out.push(...rails(-2.34, -1.14, -1.0, "x", 0.56));
  for (const x of [-2.06, -1.44]) out.push(rod([x, -1.34, 0.31], [x, -0.66, 0.31], 0.045, 0.045, "chr6", 8), ...wheel(x, -1.28, 0.31, 0.23, "y", 0.09), ...wheel(x, -0.72, 0.31, 0.23, "y", 0.09));
  out.push(...wheel(-2.2, -0.14, 0.27, 0.22, "x"), ...wheel(-2.06, -0.14, 0.27, 0.22, "x"), ...coil(-1.35, -0.1, 0, 0.2, 0.34, "cop6", 2), ...lamp(-2.2, -1.68, 1.1), ...planter(-1.2, -1.74, 0, 0.13, rng));
  // a round office by the shed, the drum of sand
  out.push(...roundHouse(-1.66, 1.16, 0.56, 2, "red6"), ...moved(roundHouse(0, 0, 0.36, 1, "azu6", true), 2.04, 0.5), ...coil(2.05, -0.5, 0, 0.22, 0.45, "cop6", 3), ...planter(2.05, -1.25, 0, 0.2, rng));
  // the gantry tower at the back, 4.2 high, and its bridge to the top of the shed
  return [...out, ...lattice(2.0, 1.3, 4.2, 0.3), ball("amb6", 2.0, 1.3, 4.3, 0.07), beam("chr6", [2.0, 1.3, 3.6], [0.3, 1.3, 2.2], 0.05), ...neck6(0, Y1 - 0.05, 4)];
}

// ---------- wagon6: a yellow arch gantry lifting a round-ended wagon over its bogies ----------
function wagon(rng: Rng): Primitive[] {
  const Y = -0.6, out: Primitive[] = [...apron([-2.46, 2.46, -1.46, 1.46], 0.6), ...rails(-1.9, 1.9, Y, "x", 0.56)];
  for (const c of [-0.72, 0.72]) {
    for (const s of [-1, 1]) for (const d of [-0.19, 0.19]) out.push(...wheel(c + d, Y + s * 0.28, 0.24, 0.15, "y"));
    out.push(box("nav6", 0.66, 0.44, 0.09, c, Y, 0.27), box("azu6", 0.56, 0.58, 0.06, c, Y, 0.34), cyl("chr6", 0.12, 0.08, c, Y, 0.4, 12));
  }
  // the body, lifted
  const b = (role: string, l: number, hw: number, z0: number, z1: number, r = 0.3) => slab(role, round([-l, l, Y - hw, Y + hw], r), z0, z1);
  out.push(b("nav6", 1.18, 0.33, 0.76, 0.84), b("red6", 1.3, 0.4, 0.84, 1.1), b("shell6C", 1.315, 0.415, 1.1, 1.17), b("glass6B", 1.27, 0.37, 1.17, 1.42), b("shell6C", 1.31, 0.41, 1.42, 1.5), b("red6", 1.22, 0.34, 1.5, 1.57), b("shell6", 1.0, 0.24, 1.57, 1.66, 0.22));
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    const x = -0.96 + i * 0.32;
    out.push(box("red6", 0.06, 0.03, 0.26, x, Y + s * 0.375, 1.16));
    if (i < 6 && (i + s) % 3) out.push(box("lit6", 0.22, 0.02, 0.2, x + 0.16, Y + s * 0.374, 1.19));
  }
  // the gantry: two yellow arches across the rails, a beam along their tops, hooks and cables
  const top = 3.2;
  for (const x of [-0.92, 0.92]) {
    const k = curve(0.78, 0.8, top - 0.8, 12, Y), n = curve(0.64, 0.8, top - 0.94, 12, Y);
    for (let i = 0; i < 12; i++) out.push(drawn(i % 2 ? "och6" : "och6B", [k[i], k[i + 1], n[i + 1], n[i]], "x", x - 0.08, x + 0.08));
    for (const s of [-1, 1]) out.push(box("och6", 0.16, 0.14, 0.8, x, Y + s * 0.71, 0), box("nav6", 0.24, 0.22, 0.08, x, Y + s * 0.71, 0), box("glow6", 0.18, 0.16, 0.03, x, Y + s * 0.71, 0.62));
    out.push(...cable([x, Y, top - 0.16], [x * 0.9, Y, 1.62], 0, "nav6", 0.018, 1), box("chr6", 0.1, 0.5, 0.05, x * 0.9, Y, 1.62));
  }
  out.push(box("och6", 2.14, 0.16, 0.14, 0, Y, top - 0.04), box("nav6", 0.34, 0.26, 0.14, 0, Y, top + 0.1), ball("amb6", 0, Y, top + 0.3, 0.08));
  // the grey flywheel on its bed, west
  out.push(box("slab6D", 0.4, 0.8, 0.14, -2.04, -0.45, 0), ...flywheel([-2.04, -0.45, 0.66], 0.52, 0.14, "x", "chr6B", "chr6", 6), rod([-2.22, -0.45, 0.66], [-1.82, -0.45, 0.66], 0.08, 0.08, "nav6", 10));
  for (const s of [-1, 1]) out.push(box("chr6B", 0.12, 0.09, 0.66, -1.86, -0.45 + s * 0.12, 0.1));
  // the teal machine, east
  out.push(slab("tea6B", round([1.78, 2.3, -0.9, -0.2], 0.14), 0, 0.14), slab("tea6", round([1.82, 2.26, -0.86, -0.24], 0.16), 0.14, 0.72), slab("shell6C", round([1.82, 2.26, -0.86, -0.24], 0.16, 0.02), 0.72, 0.8), ...coil(2.04, -0.55, 0.8, 0.15, 0.3), box("lit6", 0.26, 0.03, 0.14, 2.04, -0.875, 0.42), ...[0, 1, 2].map((i) => ball(["amb6", "glow6", "red6"][i], 1.92 + i * 0.12, -0.88, 0.28, 0.035)), rod([2.04, -0.24, 0.5], [2.04, 0.15, 0.5], 0.07, 0.07, "cop6", 8), rod([2.04, 0.15, 0], [2.04, 0.15, 0.55], 0.07, 0.07, "cop6", 8));
  // spare wheels, a lamp
  out.push(...wheel(-1.56, -1.22, 0.2, 0.19, "y"), ...wheel(-1.5, -1.12, 0.2, 0.19, "y"), ...wheel(1.52, -1.24, 0.2, 0.19, "y"), ...lamp(2.15, -1.22, 1.05, -0.24), ...planter(-2.14, 0.9, 0, 0.2, rng), ...planter(2.1, 0.9, 0, 0.2, rng));
  out.push(...block2(0, 0.62, 2.9, 0.94, "och6"));
  return [...out, ...neck6(0, 1.05, 3)];
}

// ---------- dynamo6: the giant drum of copper in its blue yoke ----------
function dynamo(rng: Rng): Primitive[] {
  const Y = -0.72, Z = 1.04, R = 0.66, out: Primitive[] = [...apron([-1.96, 1.96, -1.96, 1.96], 0.7)];
  out.push(slab("slab6D", round([-1.52, 1.52, -1.5, 0.08], 0.3), 0, 0.14), slab("azu6B", round([-1.34, 1.34, -1.28, -0.16], 0.2), 0.14, 0.3), slab("glow6", round([-1.34, 1.34, -1.28, -0.16], 0.2, 0.012), 0.24, 0.265));
  // the drum, its bars, its glow in the gap between the gold rings
  const x = (a: number, r: number): Vec3 => [a, Y, Z + r];
  out.push(rod(x(-0.78, 0), x(0.78, 0), R - 0.07, R - 0.07, "cop6D", 18), rod(x(-0.06, 0), x(0.06, 0), R - 0.02, R - 0.02, "glow6", 18));
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU, y = Y + Math.cos(a) * (R - 0.05), z = Z + Math.sin(a) * (R - 0.05);
    for (const s of [-1, 1]) out.push(beam(i % 2 ? "cop6" : "cop6C", [s * 0.1, y, z], [s * 0.66, y, z], 0.13));
  }
  for (const s of [-1, 1]) {
    out.push(rod(x(s * 0.66, 0), x(s * 0.86, 0), R + 0.08, R + 0.08, "och6", 18), rod(x(s * 0.7, 0), x(s * 0.82, 0), R + 0.11, R + 0.11, "och6B", 18), rod(x(s * 0.86, 0), x(s * 0.94, 0), R - 0.16, R - 0.2, "chr6", 18));
    // the yoke: a round-headed block of blue at each end, the axle through it
    const k = curve(0.56, 0.7, Z - 0.34, 12, Y);
    out.push(drawn("azu6", [[Y - 0.56, 0.14], [Y + 0.56, 0.14], ...[...k].reverse()], "x", s > 0 ? 0.98 : -1.26, s > 0 ? 1.26 : -0.98));
    out.push(rod(x(s * 0.9, 0), x(s * 1.36, 0), 0.17, 0.17, "chr6", 12), rod(x(s * 1.36, 0), x(s * 1.42, 0), 0.1, 0.07, "amb6", 10));
    out.push(...[-0.36, 0.36].map((d) => box("chr6", 0.06, 0.06, 0.06, s * 1.27, Y + d, 0.3)));
    // insulators and cables
    out.push(...insulator(s * 1.66, -1.46, 0.02, 1.35, "amb6"), ...cable([s * 1.66, -1.46, 0.52], [s * 1.12, Y - 0.1, 1.4], 0.2, "cop6D", 0.022, 8), ...insulator(s * 1.66, -0.1, 0.02, 1.2), ...cable([s * 1.66, -0.1, 0.46], [s * 1.66, -1.46, 0.52], 0.18));
  }
  out.push(...coil(-1.62, 0.62, 0, 0.22, 0.7, "cop6", 4), ...coil(1.62, 0.62, 0, 0.22, 0.7, "cop6", 4), ...planter(0.3, -1.72, 0, 0.14, rng), ...planter(-0.3, -1.72, 0, 0.14, rng));
  // a half cylinder on its side behind the drum, two coil towers of 4.5 at the back
  out.push(...halfCyl(0, 0.45, 1.5, 0.2, 0.75, "azu6"), ...coilTower(-1.4, 1.55, 4.5), ...coilTower(1.4, 1.55, 4.5));
  return [...out, ...neck6(0.5, 1.55, 4)];
}

// ---------- wire6: the big blue reel drawing copper wire onto a row of spools ----------
function wire(rng: Rng): Primitive[] {
  const X = -0.98, Y = -0.45, Z = 1.02, R = 0.84, out: Primitive[] = [...apron([-1.96, 1.96, -1.46, 1.46], 0.6)];
  // the reel: two spoked wheels, the wire wound between them
  for (const d of [-0.2, 0.2]) out.push(...flywheel([X, Y + d, Z], R, 0.09, "y", "azu6", "azu6B", 8));
  const y = (d: number): Vec3 => [X, Y + d, Z];
  out.push(rod(y(-0.18), y(0.18), 0.5, 0.5, "cop6B", 18), ...[-0.13, -0.05, 0.03, 0.11].map((d) => rod(y(d), y(d + 0.04), 0.53, 0.53, "cop6C", 18)), rod(y(-0.34), y(0.34), 0.1, 0.1, "chr6", 10), rod(y(-0.37), y(-0.33), 0.06, 0.04, "amb6", 8));
  for (const d of [-0.3, 0.3]) for (const s of [-1, 1]) out.push(beam("nav6", [X + s * 0.55, Y + d, 0.03], [X, Y + d, Z], 0.09));
  out.push(box("slab6D", 1.3, 0.8, 0.07, X, Y, 0));
  // a post of pulleys, the wires from the reel over them down to the spools
  // a lattice wire tower of 4.5 at the back of the reel
  out.push(cyl("shell6B", 0.13, 0.12, 0.12, 0.02, 0, 10), ...lattice(0.12, 0.02, 4.5, 0.16, "chr6", 0.6), beam("chr6", [0.12, 0.02, 1.8], [0.12, -0.9, 1.8], 0.04), ball("amb6", 0.12, 0.02, 4.6, 0.07));
  const spools = [0.14, 0.58, 1.02, 1.46], pulleys = [-0.78, -0.52, -0.26];
  for (const p of pulleys) out.push(rod([0.08, p, 1.72], [0.16, p, 1.72], 0.11, 0.11, "azu6", 10), rod([0.06, p, 1.72], [0.18, p, 1.72], 0.04, 0.04, "chr6", 8));
  pulleys.forEach((p, i) => out.push(...path("cop6C", [[X + 0.1 * i, Y - 0.15 + 0.15 * i, Z + 0.53], [0.12, p, 1.84], [spools[i + 1], -1.02, 0.62]], 0.022)));
  out.push(...path("cop6C", [[X, Y - 0.2, Z - 0.53], [spools[0], -1.02, 0.62]], 0.022));
  // the row of spools, copper on white flanges
  out.push(slab("slab6D", round([-0.14, 1.74, -1.24, -0.8], 0.16), 0, 0.09));
  for (const s of spools) out.push(cyl("shell6C", 0.2, 0.06, s, -1.02, 0.09, 14), cyl("cop6", 0.14, 0.36, s, -1.02, 0.15, 14), ...[0.23, 0.33, 0.43].map((z) => cyl("cop6C", 0.148, 0.035, s, -1.02, z, 14)), cyl("shell6C", 0.2, 0.06, s, -1.02, 0.51, 14), cyl("azu6", 0.06, 0.05, s, -1.02, 0.57, 8));
  out.push(...[-1.6, -1.2, -0.8].flatMap((s) => coil(s, -1.2, 0, 0.14, 0.2, "cop6", 2)), ...lamp(1.76, -0.42, 1.0, -0.24), ...planter(-1.7, 0.75, 0, 0.19, rng));
  out.push(...slanted(0.55, 0.62, 2.3, 0.92, "cop6C"));
  return [...out, ...neck6(0.5, 1.05, 3)];
}

// ---------- can6: two great rolls of tin, a rounded press, cans ----------
const can = (x: number, y: number, z: number, k = 1): Primitive[] => [cyl("chr6", 0.085 * k, 0.19 * k, x, y, z, 10), cyl("cor6", 0.09 * k, 0.09 * k, x, y, z + 0.05 * k, 10), cyl("chr6B", 0.092 * k, 0.015 * k, x, y, z + 0.175 * k, 10)];
function tin(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.96, 1.96, -1.46, 1.46], 0.6)];
  // the rolls, their coiled ends to the west
  const roll = (x0: number, x1: number, y: number, z: number, r: number) => {
    const at = (a: number): Vec3 => [a, y, z];
    out.push(rod(at(x0), at(x1), r, r, "chr6", 18), ...[0.3, 0.68].map((t) => rod(at(x0 + (x1 - x0) * t), at(x0 + (x1 - x0) * t + 0.05), r + 0.012, r + 0.012, "shell6C", 18)));
    [0.86, 0.68, 0.5, 0.3].forEach((k, i) => out.push(rod(at(x0 - 0.008 * (i + 1)), at(x0), r * k, r * k, i % 2 ? "chr6" : "chr6B", 18), rod(at(x1), at(x1 + 0.008 * (i + 1)), r * k, r * k, i % 2 ? "chr6" : "chr6B", 18)));
    out.push(rod(at(x0 - 0.12), at(x1 + 0.12), 0.08, 0.08, "cor6", 10));
    for (const x of [x0 - 0.08, x1 + 0.08]) for (const s of [-1, 1]) out.push(beam("nav6", [x, y + s * r * 0.8, 0.03], [x, y, z], 0.08));
  };
  roll(-1.64, -0.62, -0.42, 0.66, 0.5);
  roll(-1.48, -0.78, 0.0, 1.38, 0.31);
  // the sheet of tin from the big roll to the press
  out.push(beam("shell6C", [-0.62, -0.42, 1.14], [0.6, -0.42, 0.62], 0.04), box("chr6", 0.6, 0.62, 0.025, -0.05, -0.42, 0.86), box("chr6", 0.66, 0.6, 0.025, 0.55, -0.42, 0.6));
  // the press: a rounded arch of coral, its piston and its die
  const k = curve(0.56, 0.9, 0.95, 12, 0.92), n = curve(0.3, 0.9, 0.56, 12, 0.92);
  for (let i = 0; i < 12; i++) out.push(drawn(i % 2 ? "cor6" : "cor6B", [k[i], k[i + 1], n[i + 1], n[i]], "y", -0.72, -0.14));
  for (const x of [0.49, 1.35]) out.push(box("cor6", 0.26, 0.58, 0.9, x, -0.43, 0), box("nav6", 0.34, 0.66, 0.09, x, -0.43, 0), box("glow6", 0.27, 0.59, 0.03, x, -0.43, 0.74));
  out.push(box("chr6B", 0.6, 0.56, 0.56, 0.92, -0.42, 0), box("shell6C", 0.62, 0.6, 0.05, 0.92, -0.42, 0.56), cyl("chr6", 0.09, 0.45, 0.92, -0.43, 1.02, 10), cyl("nav6", 0.24, 0.16, 0.92, -0.43, 0.88, 14), cyl("chr6B", 0.2, 0.05, 0.92, -0.43, 0.83, 14), ball("amb6", 0.92, -0.43, 1.94, 0.085), ball("lit6", 0.49, -0.75, 0.5, 0.05), ball("glow6", 1.35, -0.75, 0.5, 0.05));
  // the belt of shining cans
  out.push(box("nav6", 2.2, 0.28, 0.08, 0.42, -1.04, 0.27), box("chr6B", 2.22, 0.04, 0.09, 0.42, -1.19, 0.28), box("chr6B", 2.22, 0.04, 0.09, 0.42, -0.89, 0.28));
  for (const x of [-0.56, 0.08, 0.76, 1.42]) out.push(box("chr6B", 0.06, 0.22, 0.28, x, -1.04, 0));
  for (const x of [-0.64, -0.3, 0.04, 0.38, 0.72, 1.06, 1.4]) out.push(...can(x, -1.04, 0.35, 1.15));
  // the pyramid of cans, a crate of lids
  for (let l = 0; l < 4; l++) for (let i = 0; i < 4 - l; i++) for (let j = 0; j < (l < 2 ? 2 : 1); j++) out.push(...can(-1.66 + (i + l / 2) * 0.2, -1.16 + j * 0.2 + (l < 2 ? 0 : 0.1), l * 0.2, 1.05));
  out.push(box("slab6D", 0.4, 0.4, 0.12, 1.68, -0.5, 0), ...[0, 1, 2, 3, 4].map((i) => cyl(i % 2 ? "chr6" : "chr6B", 0.16, 0.05, 1.68, -0.5, 0.12 + i * 0.055, 12)), ...lamp(1.74, -1.2, 1.0, -0.22), ...planter(1.8, 0.15, 0, 0.19, rng));
  // a round tower of two floors at the back, and a tall stack of giant cans of 3.6
  out.push(...roundHouse(-0.2, 0.42, 0.6, 2, "cor6"), ...canTower(1.35, 0.6, 6));
  return [...out, ...neck6(-0.5, 1.05, 3)];
}

// ---------- magnet6: a huge red horseshoe upright over its round pit ----------
function magnet(rng: Rng): Primitive[] {
  const Y = -0.46, Z = 0.98, A = 0.82, B = 0.42, TOP = 2.2, out: Primitive[] = [...apron([-1.46, 1.46, -1.46, 1.46], 0.55)];
  out.push(slab("slab6D", disc(0.9, 0, Y), 0, 0.14), slab("glow6", disc(0.76, 0, Y), 0.14, 0.155), slab("nav6", disc(0.68, 0, Y), 0.155, 0.17));
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; out.push(box(i % 2 ? "cop6" : "cop6B", 0.14, 0.18, 0.1, Math.cos(a) * 0.83, Y + Math.sin(a) * 0.83, 0.14, a)); }
  // the horseshoe: a half ring and two arms
  const at = (r: number, a: number): [number, number] => [Math.cos(a) * r, Z + Math.sin(a) * r];
  for (let i = 0; i < 10; i++) { const a = Math.PI * (1 + i / 10), b = Math.PI * (1 + (i + 1) / 10); out.push(drawn("red6", [at(A, a), at(A, b), at(B, b), at(B, a)], "y", Y - 0.2, Y + 0.2)); }
  for (const s of [-1, 1]) {
    const x = (s * (A + B)) / 2, w = A - B;
    out.push(box("red6", w, 0.4, TOP - Z, x, Y, Z), box("shell6C", w + 0.04, 0.44, 0.07, x, Y, TOP), box("chr6", w, 0.4, 0.22, x, Y, TOP + 0.07), box("och6", w + 0.05, 0.45, 0.2, x, Y, TOP + 0.29), box("lit6", w - 0.12, 0.28, 0.04, x, Y, TOP + 0.49));
    for (let i = 0; i < 5; i++) out.push(ball(i % 2 ? "chr6B" : "nav6B", x + (rng() - 0.5) * 0.36, Y - 0.22, TOP + 0.1 + rng() * 0.3, 0.05));
  }
  out.push(box("cop6", 0.3, 0.5, 0.3, 0, Y, 0.14), box("chr6", 0.34, 0.54, 0.05, 0, Y, 0.3));
  // the lines of force from pole to pole
  for (const [rise, d] of [[0.14, 0], [0.34, -0.06], [0.56, 0.06]]) out.push(...path("glow6", Array.from({ length: 9 }, (_, i): Vec3 => { const t = i / 8; return [-0.48 + 0.96 * t, Y + d, TOP + 0.38 + Math.sin(t * Math.PI) * rise]; }), 0.035));
  // bits of metal drawn to it
  for (let i = 0; i < 22; i++) { const x = -1.3 + rng() * 2.6, y = -1.36 + rng() * 0.26, s = 0.035 + rng() * 0.05; out.push(rock(i % 3 ? "chr6B" : i % 2 ? "cop6" : "nav6B", x, y, s, s, s, s * 0.7, rng, 0.3, 0)); }
  out.push(...coil(-1.16, -0.45, 0, 0.2, 0.5), ...coil(1.16, -0.45, 0, 0.2, 0.5), ...cable([-1.16, -0.45, 0.5], [-0.7, Y, 0.55], 0.1, "cop6D", 0.022), ...cable([1.16, -0.45, 0.5], [0.7, Y, 0.55], 0.1, "cop6D", 0.022));
  // a two-storey block at the back, and a lattice pylon of 3.2 beside it
  out.push(...block2(0, 0.66, 2.3, 0.8, "red6"), ...lattice(-1.35, 1.25, 3.2, 0.2, "cop6", 0.7));
  return [...out, ...neck6(0, 1.04, 3)];
}

// ---------- bulb6: a round house crowned with a great lit bulb, a tray of small ones ----------
function bulb(rng: Rng): Primitive[] {
  const C = 0.3, out: Primitive[] = [...apron([-1.46, 1.46, -1.46, 1.46], 0.6), ...roundHouse(0, C, 0.82, 3, "och6", true)];
  out.push(...moved(turned(portal(0, -0.82, 0.4, 0.56, "cop6"), 3 * Q), 0, C));
  // the screw of copper, the glass swelling above it; the bulb is 1.6 times the one of before, on a tower of three floors
  const z = 2.1, K = 1.6;
  for (let i = 0; i < 4; i++) out.push(...spun([[0.34 * K, z + i * 0.1 * K], [0.45 * K, z + (i * 0.1 + 0.05) * K], [0.34 * K, z + (i * 0.1 + 0.1) * K]], 16, () => i % 2 ? "cop6" : "cop6C", 0, C));
  const k: [number, number][] = [[0.34, 0.4], [0.42, 0.56], [0.64, 0.82], [0.78, 1.1], [0.8, 1.34], [0.72, 1.62], [0.53, 1.85], [0.28, 1.98], [0, 2.03]].map(([r, u]): [number, number] => [r * K, z + u * K]);
  out.push(...spun(k, 18, (s) => s % 3 ? "lit6" : "shell6C", 0, C));
  // its filament glowing through, on the face that looks out
  const p = (d: number, r: number, up: number): Vec3 => [Math.cos(-1.5 * Q + d) * r * K, C + Math.sin(-1.5 * Q + d) * r * K, z + up * K];
  for (const s of [-1, 1]) out.push(...path("nav6", [p(s * 0.09, 0.47, 0.57), p(s * 0.17, 0.79, 1.05), p(s * 0.34, 0.83, 1.45)], 0.03));
  out.push(...path("amb6", Array.from({ length: 9 }, (_, i) => p(-0.34 + i * 0.085, 0.84, i % 2 ? 1.6 : 1.42)), 0.055));
  out.push(ball("glow6", 0, C, z + 2.03 * K + 0.1, 0.1));
  // the tray of small bulbs
  out.push(slab("chr6", round([-0.95, 0.95, -1.36, -0.76], 0.18), 0.26, 0.3), slab("nav6B", round([-0.9, 0.9, -1.31, -0.81], 0.15), 0.3, 0.315));
  for (const x of [-0.75, 0.75]) for (const y of [-1.22, -0.9]) out.push(rod([x, y, 0], [x, y, 0.28], 0.03, 0.03, "chr6B", 6));
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const x = -0.72 + i * 0.288, y = -1.21 + j * 0.27; out.push(cyl("cop6", 0.055, 0.08, x, y, 0.315, 8), ball((i + j * 2) % 3 ? "shell6C" : "lit6", x, y, 0.49, 0.105)); }
  out.push(...coil(1.14, -0.55, 0, 0.18, 0.55), ...cable([1.14, -0.55, 0.55], [0.4, C - 0.2, 0.98], 0.1, "cop6D", 0.022), ...lamp(-1.24, -0.3, 1.1), ...planter(-1.15, 0.9, 0, 0.19, rng), ...planter(1.18, 0.6, 0, 0.19, rng));
  return [...out, ...neck6(0, C + 0.76, 3)];
}

// ---------- battery6: the round bath of glowing teal, six tall cells ----------
function battery(rng: Rng): Primitive[] {
  const X = -0.52, Y = -0.42, out: Primitive[] = [...apron([-1.46, 1.46, -1.46, 1.46], 0.55)];
  out.push(slab("slab6D", disc(0.86, X, Y), 0, 0.1), slab("tea6B", disc(0.78, X, Y), 0.1, 0.42), slab("glow6", disc(0.795, X, Y), 0.3, 0.34), slab("shell6C", disc(0.8, X, Y), 0.42, 0.46));
  // its rim as a ring of blocks, the liquid inside
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; out.push(box(i % 2 ? "chr6" : "chr6B", 0.1, 0.25, 0.16, X + Math.cos(a) * 0.74, Y + Math.sin(a) * 0.74, 0.46, a)); }
  out.push(slab("glow6", disc(0.69, X, Y), 0.46, 0.51), slab("glass6C", disc(0.45, X, Y), 0.51, 0.515));
  for (let i = 0; i < 9; i++) { const a = rng() * TAU, r = rng() * 0.6; out.push(ball("ice6", X + Math.cos(a) * r, Y + Math.sin(a) * r, 0.52, 0.025 + rng() * 0.03)); }
  for (const d of [-0.3, 0, 0.3]) out.push(box(d ? "cop6" : "nav6B", 0.07, 0.52, 0.48, X + d, Y, 0.46), box("cop6C", 0.1, 0.56, 0.05, X + d, Y, 0.94));
  out.push(beam("chr6", [X - 0.36, Y, 1.05], [X + 0.36, Y, 1.05], 0.06));
  // the arm that lifts the plates
  out.push(rod([X - 0.45, Y + 0.72, 0], [X - 0.45, Y + 0.72, 1.55], 0.07, 0.05, "cop6", 8), beam("cop6", [X - 0.45, Y + 0.72, 1.52], [X, Y, 1.52], 0.07), ...cable([X, Y, 1.5], [X, Y, 1.07], 0, "nav6", 0.016, 1), ball("amb6", X - 0.45, Y + 0.72, 1.64, 0.08));
  // six cells with their copper caps, joined by cables
  const cells: [number, number][] = [[0.62, 0.0], [1.14, 0.0], [1.14, -0.55], [0.62, -0.55], [0.62, -1.1], [1.14, -1.1]];
  cells.forEach(([x, y], i) => {
    out.push(cyl("nav6", 0.22, 0.1, x, y, 0, 14), cyl("tea6", 0.19, 0.56, x, y, 0.1, 14), cyl("glow6", 0.198, 0.06, x, y, 0.3 + (i % 3) * 0.08, 14), cyl("shell6C", 0.2, 0.08, x, y, 0.66, 14), cyl("cop6", 0.17, 0.09, x, y, 0.74, 14, 0.12), cyl("cop6C", 0.055, 0.1, x, y, 0.83, 8));
    if (i) out.push(...cable([cells[i - 1][0], cells[i - 1][1], 0.92], [x, y, 0.92], -0.14, "cop6D", 0.024));
  });
  out.push(...cable([0.62, 0.0, 0.92], [X + 0.3, Y, 0.98], -0.12, "cop6D", 0.024), ...insulator(-1.22, -1.2, 0.02, 1.1, "amb6"), ...cable([-1.22, -1.2, 0.42], [X - 0.3, Y - 0.2, 0.98], 0.05));
  // two tall cells at the back-left, 3.6 high
  out.push(...tallCell(-1.25, 0.55, 3.6), ...tallCell(-1.25, 1.2, 3.6));
  out.push(...planter(-0.2, -1.28, 0, 0.13, rng), ...planter(-1.4, -0.9, 0, 0.14, rng));
  out.push(...shellHouse({ x: 0.1, y: 0.68, w: 2.2, d: 0.78, wall: 0.56, rise: 0.54, role: "tea6", stripe: "shell6C", doors: [1] }));
  return [...out, ...neck6(0, 1.04, 3)];
}

export const CRAFTS6_JOIN: Record<string, Model> = {
  loco6: one(5, 4, loco), wagon6: one(5, 3, wagon), dynamo6: one(4, 4, dynamo), wire6: one(4, 3, wire),
  can6: one(4, 3, tin), magnet6: one(3, 3, magnet), bulb6: one(3, 3, bulb), battery6: one(3, 3, battery),
};
