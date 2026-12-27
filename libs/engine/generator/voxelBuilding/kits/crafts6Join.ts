/**
 * Joined trades of age 6: each one keeps its single building's object, big and in front, beside a shell of ivory that
 * the passage joins to the hall behind. Wire, tin and battery are factories whose sign is built into them: a copper drum
 * on the north wall, two rolls of tin on the roof, a giant cell in the corner. Pure.
 */
import { apron, beam, box, cable, coil, crate, curve, cyl, disc, drawn, fan, flywheel, insulator, lamp, type Model, moved, neck6, one, planter, portal, type Primitive, Q, ribbon, rock, rod, round, roundHouse, type Rng, sheet, slab, spun, TAU, turned, type Vec3, works6 } from "./electricTools.ts";
import { sheds } from "./crafts6Halls.ts";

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
/** A thread of copper through `pts`: each piece a rod of radius 0.035. */
const thread = (pts: Vec3[]): Primitive[] => pts.slice(1).map((p, i) => rod(pts[i], p, 0.035, 0.035, "cop6", 6));
/** A spool of copper on its foot at (x, y): ivory flanges of radius r, a core of copper with rings, h high. */
const spool = (x: number, y: number, r: number, h: number): Primitive[] => [cyl("shell6C", r, 0.06, x, y, 0, 14), cyl("cop6", r * 0.7, h, x, y, 0.06, 14), ...[0.25, 0.5, 0.75].map((t) => cyl("cop6C", r * 0.72, 0.04, x, y, 0.06 + h * t, 14)), cyl("shell6C", r, 0.06, x, y, 0.06 + h, 14)];
/** One giant battery on its foot, radius r, top h: a body of teal, its upper third of copper, a ring of light at the foot of the
 * copper, a ring of shell, a terminal of chrome to h + 0.25, and a bolt of amber on the north and on the west faces, centred on the cell. */
function giantCell(x: number, y: number, r = 0.74, h = 4.7): Primitive[] {
  const T = h * 0.672, zc = 1.75;
  // one lightning bolt, in three convex parts that overlap: an upper slanted bar, a short crossing bar, a lower part to a point; the
  // bolt is drawn 0.75 wide and 1.7 high, its plane 0.03 out from the body (its back on the body), and a larger outline of shell
  // 0.02 further back, all on the axis of the cell
  const polys: [number, number][][] = [[[0.12, 0.8], [0.35, 0.8], [-0.1, 0], [-0.35, 0]], [[-0.22, 0.06], [0.22, 0.06], [0.22, -0.1], [-0.22, -0.1]], [[0.22, -0.06], [0, -0.06], [-0.12, -0.8]]];
  const bolt = (map: (u: number, v: number) => Vec3, su: number, sv: number, role: string): Primitive[] => polys.flatMap((poly) => {
    const pts = poly.map(([u, v]): Vec3 => map(u * su, v * sv));
    return [sheet(role, pts, 0.03), sheet(role, [...pts].reverse(), 0.03)].filter((p): p is Primitive => !!p);
  });
  return [cyl("nav6", r + 0.06, 0.12, x, y, 0, 16), cyl("tea6", r, T - 0.22, x, y, 0.12, 16), cyl("glow6", r + 0.035, 0.04, x, y, T - 0.1, 16), cyl("shell6C", r + 0.01, 0.06, x, y, T - 0.06, 16), cyl("cop6", r, h - 0.1 - T, x, y, T, 16), cyl("chr6B", 0.2, 0.05, x, y, h - 0.1, 10), cyl("chr6", 0.14, 0.35, x, y, h - 0.1, 10),
    // on the north and the west faces: the outline of shell, then the bolt of amber in front of it
    ...bolt((u, v) => [x + u, y - r - 0.02, zc + v], 1.2, 1.15, "shell6C"), ...bolt((u, v) => [x + u, y - r - 0.03, zc + v], 1.071, 1.0625, "amb6"),
    ...bolt((u, v) => [x - r - 0.02, y - u, zc + v], 1.2, 1.15, "shell6C"), ...bolt((u, v) => [x - r - 0.03, y - u, zc + v], 1.071, 1.0625, "amb6")];
}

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
    out.push(cyl("shell6B", 0.11, 0.1, x, -1.66, 0, 10), rod([x, -1.66, 0.08], [x, -1.66, 2.36], 0.045, 0.032, "chr6", 8), beam("chr6", [x, -1.66, 1.88], [C, -1.66, 1.88], 0.03), beam("chr6B", [x, -1.66, 1.55], [C + s * 0.5, -1.66, 1.88], 0.022), ball("amb6", x, -1.66, 2.4, 0.06));
  }
  out.push(beam("nav6", [C, -1.66, 1.88], [C, -1.66, 1.72], 0.02));
  // wheelsets on their own bit of rail, spare parts
  out.push(...rails(-2.34, -1.14, -1.0, "x", 0.56));
  for (const x of [-2.06, -1.44]) out.push(rod([x, -1.34, 0.31], [x, -0.66, 0.31], 0.045, 0.045, "chr6", 8), ...wheel(x, -1.28, 0.31, 0.23, "y", 0.09), ...wheel(x, -0.72, 0.31, 0.23, "y", 0.09));
  out.push(...wheel(-2.2, -0.14, 0.27, 0.22, "x"), ...wheel(-2.06, -0.14, 0.27, 0.22, "x"), ...coil(-1.35, -0.1, 0, 0.2, 0.34, "cop6", 2), ...lamp(-2.2, -1.68, 1.1), ...planter(-1.2, -1.74, 0, 0.13, rng));
  // a round office by the shed, the drum of sand
  out.push(...roundHouse(-1.66, 1.16, 0.56, 2, "red6"), ...moved(roundHouse(0, 0, 0.36, 1, "azu6", true), 2.04, 0.5), ...coil(2.05, -0.5, 0, 0.22, 0.45, "cop6", 3), ...planter(2.05, -1.25, 0, 0.2, rng));
  return [...out, ...neck6(0, Y1 - 0.05, 4)];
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
  const top = 2.9;
  for (const x of [-0.92, 0.92]) {
    const k = curve(0.78, 0.8, top - 0.8, 12, Y), n = curve(0.64, 0.8, top - 0.94, 12, Y);
    for (let i = 0; i < 12; i++) out.push(drawn(i % 2 ? "och6" : "och6B", [k[i], k[i + 1], n[i + 1], n[i]], "x", x - 0.08, x + 0.08));
    for (const s of [-1, 1]) out.push(box("och6", 0.16, 0.14, 0.8, x, Y + s * 0.71, 0), box("nav6", 0.24, 0.22, 0.08, x, Y + s * 0.71, 0), box("glow6", 0.18, 0.16, 0.03, x, Y + s * 0.71, 0.62));
    out.push(...cable([x, Y, top - 0.16], [x * 0.9, Y, 1.62], 0, "nav6", 0.018, 1), box("chr6", 0.1, 0.5, 0.05, x * 0.9, Y, 1.62));
  }
  out.push(box("och6", 2.14, 0.16, 0.14, 0, Y, top - 0.04), box("nav6", 0.34, 0.26, 0.14, 0, Y, top + 0.1), ball("amb6", 0, Y, top + 0.2, 0.08));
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
  out.push(...halfCyl(0, 0.45, 1.5, 0.2, 0.95, "azu6"), ...coilTower(1.4, 1.55, 2.3));
  return [...out, ...neck6(0.5, 1.55, 4)];
}

// ---------- wire6: a mill of two bodies, a giant drum of copper set in the north wall, a mast with the wires down to spools ----------
function wire(): Primitive[] {
  const out: Primitive[] = [...apron([-1.96, 1.96, -1.46, 1.46], 0.6)];
  const DX = -0.6, DZ = 2.0, MX = 1.15, ROOF = 2.76;
  // the tall body, its dock to the west; its north wall blank over the drum, and round the neck of the back
  out.push(...works6({ x: DX, y: 0.2, w: 2.3, d: 1.8, floors: [1.35, 1.3, 1.25], docks: [[3, 0]], blank: [[0, -1.2, 1.2, 0, 4], [2, -1.46, -0.74, 0, 1.25]] }));
  // the lower body, its door to the north
  out.push(...works6({ x: MX, y: 0.2, w: 1.2, d: 1.8, floors: [1.35, 1.25], doors: [[0, 0]] }));
  // on its roof a mast of lattice to 5.0, three azure pulleys at 4.3, four spools of copper
  out.push(...moved(lattice(MX, 0.2, 2.25, 0.2, "chr6", 0.55), 0, 0, ROOF));
  const pulleys = [-0.1, 0.2, 0.5], S: [number, number][] = [[0.8, -0.3], [0.8, 0.45], [1.5, -0.3], [1.5, 0.45]], src = [0, 1, 2, 1];
  for (const y of pulleys) out.push(rod([MX - 0.16, y, 4.3], [MX + 0.16, y, 4.3], 0.1, 0.1, "azu6", 10));
  for (const [x, y] of S) out.push(...moved(spool(0, 0, 0.14, 0.3), x, y, ROOF));
  // the sign: the drum, its back flange just out of the wall, the wound copper with its rings, a chrome wheel in front,
  // a hub of azure with an amber light, two brackets from the wall
  out.push(rod([DX, -0.7, DZ], [DX, -0.74, DZ], 1.12, 1.12, "chr6", 24), rod([DX, -0.74, DZ], [DX, -1.12, DZ], 0.86, 0.86, "cop6", 20));
  for (let i = 0; i < 5; i++) out.push(rod([DX, -0.76 - i * 0.076, DZ], [DX, -0.83 - i * 0.076, DZ], 0.95, 0.95, i % 2 ? "cop6" : "cop6C", 20));
  // the wheel, its eight spokes a third thinner than the wheel's own would be
  out.push(...flywheel([DX, -1.16, DZ], 1.12, 0.08, "y", "chr6", "shell6C", 0));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; out.push(beam("shell6C", [DX + Math.cos(a) * 0.1, -1.16, DZ + Math.sin(a) * 0.1], [DX + Math.cos(a) * 0.96, -1.16, DZ + Math.sin(a) * 0.96], 0.067)); }
  out.push(rod([DX, -1.16, DZ], [DX, -1.2, DZ], 0.2, 0.2, "azu6", 12), ball("amb6", DX, -1.22, DZ, 0.08));
  for (const s of [-1, 1]) out.push(beam("nav6", [DX + s * 0.5, -0.7, 3.25], [DX + s * 0.5, -0.8, 2.95], 0.05));
  // three thick copper wires from the top of the drum over the pulleys, and down from them to the spools
  pulleys.forEach((y, k) => { const dx = (k - 1) * 0.25; out.push(...thread([[DX + dx, -0.95, DZ + Math.sqrt(0.86 ** 2 - dx ** 2) + 0.04], [0.2, -0.95, 4.25], [MX, y, 4.3]])); });
  S.forEach(([x, y], i) => out.push(...thread([[MX, pulleys[src[i]], 4.3], [x, y, ROOF + 0.44]])));
  // the tall roof: sheds, and one short stack
  out.push(...sheds(-1.6, -0.25, -0.55, 0.95, 4.06, 3));
  out.push(...[0, 1, 2, 3].map((i) => cyl(i % 2 ? "shell6C" : "red6", 0.17, 0.22, 0.25, 0.55, 4.06 + i * 0.22, 12)), cyl("chr6", 0.18, 0.04, 0.25, 0.55, 4.94, 12));
  // on the ground, two big spools at the front, left of the door
  out.push(...spool(0.4, -1.3, 0.27, 0.5), ...spool(0.98, -1.3, 0.27, 0.5));
  return [...out, ...neck6(0.5, 1.05, 3)];
}

// ---------- can6: a tin-plate works under two giant rolls of tin, a press that takes the sheet down the north wall, a stair of cans ----------
const can = (x: number, y: number, z: number, k = 1): Primitive[] => [cyl("chr6", 0.085 * k, 0.19 * k, x, y, z, 10), cyl("cor6", 0.09 * k, 0.09 * k, x, y, z + 0.05 * k, 10), cyl("chr6B", 0.092 * k, 0.015 * k, x, y, z + 0.175 * k, 10)];
/** One can of the stair: chrome with rims, a coral label ringed in shell, small lit windows round it, a pull-ring on the lid. */
function stairCan(x: number, y: number, z: number): Primitive[] {
  const H = 1.55, R = 0.55, out: Primitive[] = [cyl("chr6", R, H, x, y, z, 18), cyl("chr6B", R + 0.03, 0.06, x, y, z, 18), cyl("chr6B", R + 0.03, 0.06, x, y, z + H - 0.06, 18), cyl("cor6", R + 0.012, 0.7, x, y, z + 0.42, 18), cyl("shell6C", R + 0.024, 0.04, x, y, z + 0.4, 18), cyl("shell6C", R + 0.024, 0.04, x, y, z + 1.1, 18), cyl("chr6B", R - 0.02, 0.04, x, y, z + H, 18)];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; for (const h of [0.22, 1.25]) out.push(box("lit6", 0.05, 0.02, 0.1, x + Math.cos(a) * (R + 0.01), y + Math.sin(a) * (R + 0.01), z + h, a)); }
  const c = z + H + 0.1, p = (a: number): Vec3 => [x + Math.cos(a) * 0.09, y - 0.12, c + Math.sin(a) * 0.09];
  out.push(...Array.from({ length: 10 }, (_, i) => rod(p((i / 10) * TAU), p(((i + 1) / 10) * TAU), 0.018, 0.018, "chr6", 6)));
  return out;
}
function tin(): Primitive[] {
  const out: Primitive[] = [...apron([-1.96, 1.96, -1.46, 1.46], 0.6)];
  // the works: dock to the west, door to the north at x 0.15, its back wall blank round the neck
  out.push(...works6({ x: 0, y: 0.15, w: 3.5, d: 1.9, floors: [1.4, 1.35], bands: ["cor6", "tea6"], docks: [[3, 0]], doors: [[0, 0.15]], blank: [[2, 0.05, 0.95, 0, 1.25]] }));
  // the two giant rolls of tin lying along y on the roof, sunk behind a parapet on each side, their north ends coiled
  const RZ = 3.3, RR = 0.68, COIL: [string, number][] = [["shell6C", 0.66], ["chr6B", 0.52], ["chr6", 0.38], ["shell6C", 0.24], ["chr6B", 0.12]];
  for (const x of [-1.03, 0.37]) {
    out.push(rod([x, -0.95, RZ], [x, 1.15, RZ], RR, RR, "chr6", 20));
    for (const y of [-0.6, -0.2, 0.2, 0.6, 0.95]) out.push(rod([x, y, RZ], [x, y + 0.04, RZ], RR + 0.012, RR + 0.012, "chr6B", 20));
    COIL.forEach(([role, r], i) => out.push(rod([x, -0.95 - i * 0.02, RZ], [x, -0.97 - i * 0.02, RZ], r, r, role, 18)));
    out.push(rod([x, -1.1, RZ], [x, -1.13, RZ], 0.1, 0.1, "cor6", 12), rod([x, 1.12, RZ], [x, 1.15, RZ], RR - 0.02, RR - 0.02, "chr6B", 18));
    // the south end coiled like the north one: rings going out, then the coral core
    COIL.forEach(([role, r], i) => out.push(rod([x, 1.15 + i * 0.02, RZ], [x, 1.17 + i * 0.02, RZ], r, r, role, 18)));
    out.push(rod([x, 1.3, RZ], [x, 1.33, RZ], 0.1, 0.1, "cor6", 12));
    for (const y of [-0.55, 0.85]) out.push(box("nav6", 1.2, 0.2, 0.1, x, y, 2.96));
  }
  out.push(box("shell6C", 3.5, 0.1, 0.32, 0, -0.78, 2.91), box("shell6C", 3.5, 0.1, 0.32, 0, 1.02, 2.91));
  // from the west roll the sheet of tin runs down the north wall like a bright curtain, into the press at its foot
  for (let i = 0; i < 5; i++) out.push(box(i % 2 ? "chr6" : "shell6C", 0.8, 0.05, 0.37, -1.03, -0.9, 0.75 + i * 0.37));
  out.push(box("cor6", 1.1, 0.4, 0.75, -1.03, -1.0, 0), box("nav6", 0.7, 0.06, 0.05, -1.03, -1.22, 0.6), box("amb6", 0.1, 0.02, 0.12, -1.38, -1.22, 0.3), box("amb6", 0.1, 0.02, 0.12, -0.68, -1.22, 0.3));
  // the short belt out of the press, and the cans on it
  out.push(box("nav6", 0.9, 0.5, 0.12, -1.03, -1.45, 0.1), box("chr6B", 0.92, 0.04, 0.06, -1.03, -1.7, 0.22));
  for (const x of [-1.25, -1.03, -0.81]) out.push(...can(x, -1.45, 0.22, 1.15));
  // the north-east corner: a stair tower of three cans
  for (let i = 0; i < 3; i++) out.push(...stairCan(1.3, -0.55, i * 1.55));
  return [...out, ...neck6(-0.5, 1.05, 3)];
}

// ---------- magnet6: a round works of three storeys, the huge red horseshoe upright on its coil on the roof ----------
/** Its drum, radius r: storeys of glass and cream from a red foot, a red band over the ground floor, copper pilasters, a flat roof. */
const magnetDrum = (r: number, rng: Rng): Primitive[] => {
  const n = 32, ap = (r - 0.07) * Math.cos(Math.PI / n), out: Primitive[] = [slab("slab6D", disc(r + 0.08, 0, 0, n), 0, 0.06), slab("red6", disc(r + 0.02, 0, 0, n), 0.06, 0.2)];
  for (const [z0, z1] of [[0.2, 0.74], [1.08, 1.56], [1.68, 2.14]]) {
    out.push(slab(z0 > 1.5 ? "glass6" : "glass6B", disc(r - 0.07, 0, 0, n), z0, z1));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, m = a + Math.PI / n;
      out.push(box("chr6", 0.035, 0.035, z1 - z0, Math.cos(a) * (r - 0.06), Math.sin(a) * (r - 0.06), z0, a));
      if (rng() < 0.32) out.push(box("lit6", 0.02, (TAU * r) / n - 0.08, z1 - z0 - 0.04, Math.cos(m) * (ap + 0.004), Math.sin(m) * (ap + 0.004), z0 + 0.02, m));
    }
  }
  out.push(slab("shell6C", disc(r + 0.02, 0, 0, n), 0.74, 0.84), slab("red6", disc(r + 0.05, 0, 0, n), 0.84, 1.02), slab("shell6C", disc(r + 0.07, 0, 0, n), 1.02, 1.08), slab("shell6C", disc(r + 0.02, 0, 0, n), 1.56, 1.68));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU, c = Math.cos(a), q = Math.sin(a);
    out.push(box("cop6", 0.11, 0.15, 2.08, c * r, q * r, 0.06, a), box("cop6C", 0.15, 0.19, 0.08, c * r, q * r, 2.06, a), ball("chr6", c * (r + 0.055), q * (r + 0.055), 0.93, 0.045));
  }
  // the cornice, its line of light, the roof with its red kerb
  return [...out, slab("shell6C", disc(r + 0.08, 0, 0, n), 2.14, 2.24), slab("glow6", disc(r + 0.095, 0, 0, n), 2.17, 2.2), slab("red6", disc(r + 0.06, 0, 0, n), 2.24, 2.32), slab("slab6", disc(r - 0.06, 0, 0, n), 2.32, 2.335)];
};
function magnet(rng: Rng): Primitive[] {
  const R = 1.18, A = 0.86, B = 0.42, ROOF = 2.335, FOOT = ROOF + 0.42, Z = FOOT + A - 0.04, TOP = Z + 0.46, out: Primitive[] = [...apron([-1.46, 1.46, -1.46, 1.46], 0.55), ...magnetDrum(R, rng)];
  // the porch: a frame of cream, the door, a striped awning
  out.push(box("shell6C", 0.7, 0.24, 0.84, 0, -1.1, 0), ...portal(0, -1.22, 0.42, 0.69, "cop6"));
  for (let i = 0; i < 5; i++) out.push(drawn(i % 2 ? "shell6C" : "red6", [[-1.44, 0.84], [-1.44, 0.9], [-1.16, 1.06], [-1.16, 0.96]], "x", -0.4 + i * 0.16, -0.24 + i * 0.16));
  // the coil ring on the roof, its collar of chrome and the saddle of the magnet; vents and insulators round it
  out.push(cyl("nav6", 0.92, 0.05, 0, 0, ROOF, 24));
  for (let i = 0; i < 4; i++) out.push(...spun([[0.79, ROOF + 0.05 + i * 0.08], [0.9, ROOF + 0.09 + i * 0.08], [0.79, ROOF + 0.13 + i * 0.08]], 24, () => i % 2 ? "cop6" : "cop6B"));
  out.push(cyl("shell6C", 0.85, 0.05, 0, 0, ROOF + 0.37, 24), cyl("glow6", 0.62, 0.02, 0, 0, ROOF + 0.42, 20), cyl("chr6", 0.52, 0.025, 0, 0, ROOF + 0.43, 20));
  for (const s of [-1, 1]) out.push(box("cop6C", 0.2, 0.5, 0.3, s * 0.44, 0, FOOT - 0.01), box("chr6", 0.22, 0.54, 0.05, s * 0.44, 0, FOOT + 0.29));
  for (const [x, y] of [[-0.76, -0.76], [0.76, -0.76], [-0.76, 0.76], [0.76, 0.76]]) out.push(...insulator(x, y, ROOF, 1.1));
  // the horseshoe: a half ring and two arms, its poles of chrome and gold
  const at = (r: number, a: number): [number, number] => [Math.cos(a) * r, Z + Math.sin(a) * r];
  for (let i = 0; i < 12; i++) { const a = Math.PI * (1 + i / 12), b = Math.PI * (1 + (i + 1) / 12); out.push(drawn("red6", [at(A, a), at(A, b), at(B, b), at(B, a)], "y", -0.22, 0.22)); }
  for (const s of [-1, 1]) {
    const x = (s * (A + B)) / 2, w = A - B;
    out.push(box("red6", w, 0.44, TOP - Z, x, 0, Z), box("shell6C", w + 0.05, 0.49, 0.07, x, 0, TOP), box("chr6", w, 0.44, 0.22, x, 0, TOP + 0.07), box("och6", w + 0.06, 0.5, 0.22, x, 0, TOP + 0.29), box("lit6", w - 0.12, 0.3, 0.04, x, 0, TOP + 0.51));
    for (let i = 0; i < 6; i++) out.push(ball(i % 2 ? "chr6B" : "nav6B", x + (rng() - 0.5) * 0.3, i % 3 ? -0.25 : 0.25, TOP + 0.09 + rng() * 0.3, 0.055));
  }
  // the arcs from pole to pole
  for (const [rise, d] of [[0.04, 0], [0.18, -0.12], [0.32, 0.1]]) out.push(...path("glow6", Array.from({ length: 9 }, (_, i): Vec3 => { const t = i / 8; return [-0.45 + 0.9 * t, d, TOP + 0.44 + Math.sin(t * Math.PI) * rise + (i % 2 ? 0.05 : 0)]; }), 0.045));
  // at the corners: two coils in front, pots behind, scrap drawn to the walls
  out.push(...coil(-1.16, -1.16, 0, 0.19, 0.55), ...coil(1.16, -1.16, 0, 0.19, 0.55));
  out.push(...planter(-1.16, 1.16, 0, 0.21, rng), ...planter(1.16, 1.16, 0, 0.21, rng));
  for (const [x, y] of [[-0.68, -1.3], [0.7, -1.3], [1.3, -0.62], [-1.3, 0.62], [0.72, 1.28]]) for (let i = 0; i < 4; i++) { const s = 0.04 + rng() * 0.045; out.push(rock(i % 3 ? "chr6B" : i ? "cop6" : "nav6B", x + (rng() - 0.5) * 0.2, y + (rng() - 0.5) * 0.14, s * 0.8, s, s, s * 0.8, rng, 0.3, 0)); }
  return [...out, ...neck6(0, 1.04, 3)];
}

// ---------- bulb6: a round house crowned with a great lit bulb, a tray of small ones ----------
function bulb(rng: Rng): Primitive[] {
  const C = 0.3, out: Primitive[] = [...apron([-1.46, 1.46, -1.46, 1.46], 0.6), ...roundHouse(0, C, 0.95, 2, "och6", true)];
  out.push(...moved(turned(portal(0, -0.95, 0.4, 0.56, "cop6"), 3 * Q), 0, C));
  // the screw of copper, the glass swelling above it; the bulb is 1.6 times the one of before, on a tower of three floors
  const z = 1.3, K = 1.04;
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

// ---------- battery6: a battery works of three floors, a giant cell in its north-west corner, six cells on the roof ----------
function battery(): Primitive[] {
  const out: Primitive[] = [...apron([-1.46, 1.46, -1.46, 1.46], 0.55)];
  out.push(...works6({ x: 0.3, y: 0.175, w: 2.1, d: 1.85, floors: [1.3, 1.2, 1.2], bands: ["tea6", "cop6"], doors: [[0, 0.35]], docks: [[1, 0]], blank: [[2, -0.15, 0.75, 0, 1.25]] }));
  out.push(...giantCell(-0.68, -0.68, 0.74, 4.7));
  // six cells in two rows on the roof, joined by thick copper cables; the last one to the terminal of the giant cell
  const ROOF = 3.86, cell = (x: number, y: number): Primitive[] => [cyl("nav6", 0.22, 0.06, x, y, ROOF, 14), cyl("tea6", 0.2, 0.44, x, y, ROOF + 0.06, 14), cyl("glow6", 0.202, 0.05, x, y, ROOF + 0.22, 14), cyl("shell6C", 0.2, 0.06, x, y, ROOF + 0.5, 14), cyl("cop6", 0.2, 0.04, x, y, ROOF + 0.56, 14), cyl("cop6C", 0.06, 0.04, x, y, ROOF + 0.6, 8)];
  const cells: [number, number][] = [[0.25, 0.1], [0.65, 0.1], [1.05, 0.1], [1.05, 0.6], [0.65, 0.6], [0.25, 0.6]];
  for (const [x, y] of cells) out.push(...cell(x, y));
  for (let i = 1; i < cells.length; i++) out.push(...cable([cells[i - 1][0], cells[i - 1][1], ROOF + 0.64], [cells[i][0], cells[i][1], ROOF + 0.64], -0.06, "cop6D", 0.035, 4));
  out.push(...cable([0.25, 0.6, ROOF + 0.64], [-0.68, -0.68, 4.95], 0.15, "cop6D", 0.035, 6));
  // one crate of cells by the door, nothing else loose in the yard
  out.push(...crate(1.0, -1.05, 0, 0.28));
  return [...out, ...neck6(0, 1.04, 3)];
}

export const CRAFTS6_JOIN: Record<string, Model> = {
  loco6: one(5, 4, loco), wagon6: one(5, 3, wagon), dynamo6: one(4, 4, dynamo), wire6: one(4, 3, wire),
  can6: one(4, 3, tin), magnet6: one(3, 3, magnet), bulb6: one(3, 3, bulb), battery6: one(3, 3, battery),
};
