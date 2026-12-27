/**
 * Research quarter, the shapes that tell the ages apart: age 5 halls are brick with straight gables of indigo slate,
 * skylights and a chimney; age 6 towers are rings of glass and enamel on podiums, set back floor by floor, with a crown.
 * Pure.
 */
import { lantern, bay } from "./crafts5Tools.ts";
import { archway, beam, box, bush, cyl, disc, dome, drawn, H, JOINS, layer, M, moved, planter, portal, Q, type Plan, type Primitive, type Rect, ribbon, rock, rod, round, runs, type Rng, sheet, sides, slab, spun, TAU, turned, type Vec3 } from "./electricTools.ts";

export type Ax = "x" | "y";
const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, () => 0.5, 0, 1);
/** Planes n.p <= c with (u along the ridge, v across it, z up), turned to world axes. */
const P = (ridge: Ax, nu: number, nv: number, nz: number, c: number): [number, number, number, number] => (ridge === "x" ? [nu, nv, nz, c] : [nv, nu, nz, c]);
/** A point given by u along the ridge, v across it and z, in world axes. */
const W = (ridge: Ax, u: number, v: number, z: number): Vec3 => (ridge === "x" ? [u, v, z] : [v, u, z]);
/** A box given by its sizes along the ridge (su) and across it (sv). */
const bx = (ridge: Ax, role: string, su: number, sv: number, sz: number, u: number, v: number, z: number): Primitive => (ridge === "x" ? box(role, su, sv, sz, u, v, z) : box(role, sv, su, sz, v, u, z));
const pane = (role: string, pts: Vec3[], t = 0.03): Primitive[] => { const s = sheet(role, pts, t); return s ? [s] : []; };

// ---------- age 5: the straight gable ----------
export interface Gable { rect: Rect; z0: number; rise: number; ridge: Ax; roof: string; cap?: string; c0?: boolean; c1?: boolean; glass?: boolean }
/** A gabled roof on the rectangle `rect`, from z0 up to its ridge at z0 + rise along `ridge`. Brick gable ends at the
 * free ends (c0, c1), a steel ridge with a brass finial, skylights on the back slope and a dormer on the front one. */
export function gable({ rect, z0, rise, ridge, roof, cap = "red5", c0 = true, c1 = true, glass = true }: Gable): Primitive[] {
  const [x0, x1, y0, y1] = rect, [u0, u1, v0, v1] = ridge === "x" ? [x0, x1, y0, y1] : [y0, y1, x0, x1];
  const vc = (v0 + v1) / 2, h = (v1 - v0) / 2, s = rise / h, H = z0 + rise, zr = (v: number) => H - s * Math.abs(v - vc);
  const hull = (role: string, ua: number, ub: number): Primitive => ({ shape: "hull", role, planes: [P(ridge, 0, 0, -1, -z0), P(ridge, -1, 0, 0, -ua), P(ridge, 1, 0, 0, ub), P(ridge, 0, -1, 0, -v0), P(ridge, 0, 1, 0, v1), P(ridge, 0, -s, 1, H - s * vc), P(ridge, 0, s, 1, H + s * vc)] });
  const ua = u0 + (c0 ? 0.14 : 0), ub = u1 - (c1 ? 0.14 : 0), out: Primitive[] = [hull(roof, ua, ub)];
  if (c0) out.push(hull(cap, u0, ua));
  if (c1) out.push(hull(cap, ub, u1));
  out.push(beam("steel5", W(ridge, u0, vc, H + 0.02), W(ridge, u1, vc, H + 0.02), 0.07), ball("brass5", ...W(ridge, (u0 + u1) / 2, vc, H + 0.1), 0.07));
  if (!glass) return out;
  // two skylights on the back slope, a steel bar between them
  const mid = (u0 + u1) / 2;
  for (const [a, b] of [[u0 + 0.3, mid - 0.05], [mid + 0.05, u1 - 0.3]]) {
    const v = (k: number) => vc + h * k;
    out.push(...pane("sky5", [W(ridge, a, v(0.3), zr(v(0.3)) + 0.03), W(ridge, b, v(0.3), zr(v(0.3)) + 0.03), W(ridge, b, v(0.8), zr(v(0.8)) + 0.03), W(ridge, a, v(0.8), zr(v(0.8)) + 0.03)], 0.03));
    // a cem frame round the pane, and steel bars making 2 x 3 panes
    const at = (u: number, k: number): Vec3 => W(ridge, u, v(k), zr(v(k)) + 0.04);
    const edges: [number, number, number, number][] = [[a, a, 0.3, 0.8], [b, b, 0.3, 0.8], [a, b, 0.3, 0.3], [a, b, 0.8, 0.8]];
    for (const [ua, ub, ka, kb] of edges) out.push(beam("cem", at(ua, ka), at(ub, kb), 0.03));
    const um = (a + b) / 2;
    out.push(beam("steel5", at(um, 0.3), at(um, 0.8), 0.018));
    for (const k of [0.4, 0.55]) out.push(beam("steel5", at(a, k), at(b, k), 0.018));
  }
  // a dormer with its glass front on the front slope
  const ud = u0 + (u1 - u0) * 0.5, vd = vc - h * 0.45, zd = zr(vd);
  out.push(bx(ridge, "red5", 0.44, 0.36, 0.36, ud, vd, zd - 0.12), bx(ridge, "steel5", 0.5, 0.44, 0.04, ud, vd, zd + 0.22), bx(ridge, "sky5", 0.3, 0.02, 0.2, ud, vd - 0.19, zd - 0.02));
  return out;
}

const PIER = (x: number, h: number): Primitive[] => [box("red5B", 0.17, 0.12, h, x, -1.2, 0), box("cem", 0.21, 0.16, 0.2, x, -1.2, 0), box("cem", 0.21, 0.16, 0.07, x, -1.2, h * 0.68)];
const Z0 = 1.9, RISE = 1.35, HW = 1.2;
/** One module of the study hall of age 5: two storeys of brick, stone bands, a gable of indigo slate per run, a chimney. */
export function studyHall(part: string): Primitive[] {
  const [n, e, s, w] = JOINS[part], out: Primitive[] = [...layer(part, "base5", 0, 0.12, 0.03, 0)];
  const rs = runs(part, 0);
  for (const r of rs) out.push(slab("red5", round(r.rect, 0), 0.12, Z0));
  out.push(...layer(part, "cem", 0.9, 0.97, 0.03, 0), ...layer(part, "cem", Z0 - 0.08, Z0, 0.04, 0));
  for (const r of rs) out.push(...gable({ rect: r.rect, z0: Z0, rise: RISE, ridge: r.along, roof: "ind6", cap: "red5", c0: r.along === "y" ? !n : !w, c1: r.along === "y" ? !s : !e }));
  if (e || w) out.push(...lantern(0, 0, Z0 + RISE - 0.02, 0.7, 0.34, 0.4));
  out.push(cyl("red5B", 0.13, 1.2, -0.75, 0.72, Z0), cyl("cem", 0.17, 0.07, -0.75, 0.72, Z0 + 1.2));
  // the windows of each free side: two storeys, a door with a stone frame
  const front = (door: boolean): Primitive[] => {
    const at: Primitive[] = [];
    for (const x of door ? [-0.8, 0.8] : [-0.8, 0, 0.8]) at.push(...moved(bay(x, 0.22, 0.42, 0.56, "lit4"), 0, -HW), ...moved(bay(x, 1.1, 0.42, 0.6, "sky5"), 0, -HW));
    if (door) at.push(box("cem", 0.66, 0.06, 0.82, 0, -HW - 0.02, 0), ...moved(portal(0, -0.02, 0.46, 0.7, "brass5"), 0, -HW));
    // over the door, an open book: two cem leaves on an indigo board in a brass frame
    if (door) {
      const y = -HW - 0.04, zb = 1.05;
      at.push(box("ind6", 0.5, 0.03, 0.3, 0, y, zb + 0.15), box("brass5", 0.54, 0.02, 0.03, 0, y - 0.01, zb + 0.3), box("brass5", 0.54, 0.02, 0.03, 0, y - 0.01, zb), box("brass5", 0.03, 0.02, 0.3, -0.265, y - 0.01, zb + 0.15), box("brass5", 0.03, 0.02, 0.3, 0.265, y - 0.01, zb + 0.15));
      for (const x of [-0.13, 0.13]) at.push(box("cem", 0.2, 0.02, 0.22, x, y - 0.02, zb + 0.16));
    }
    return at;
  };
  for (const { d, door } of sides(part)) out.push(...turned(front(door), d * Q));
  return out;
}

/** The passage of age 5: the stone arch of the walk, and over it a brick clock tower with a slate pyramid. */
export function passage5(): Primitive[] {
  const z = 1.36, out: Primitive[] = [...archway(z, "red5", "cem", "brass5")];
  for (const d of [1, 3]) out.push(...turned([...[-1.42, -0.68, 0.68, 1.42].flatMap((x) => PIER(x, z - 0.05)), ...[-1.05, 1.05].flatMap((x) => moved(bay(x, 0.4, 0.4, 0.56, "lit4"), 0, -1.2)), box("cem", 3.02, 0.14, 0.12, 0, -1.2, z - 0.08), box("ind6", 1.0, 0.1, 0.2, 0, -1.23, z - 0.24)], d * Q));
  const top = 3.5, zc = 2.85, R = 0.3;
  out.push(box("red5", 1.0, 0.9, top - z, 0, 0, z), box("cem", 1.08, 0.98, 0.08, 0, 0, 2.5), box("cem", 1.1, 1.0, 0.12, 0, 0, top - 0.12));
  // the slate pyramid of the roof, its finial
  out.push({ shape: "hull", role: "zinc5D", planes: [[0, 0, -1, -top], [1.25, 0, 1, 4.2], [-1.25, 0, 1, 4.2], [0, 1.4, 1, 4.2], [0, -1.4, 1, 4.2]] }, rod([0, 0, 4.2], [0, 0, 4.45], 0.025, 0.012, "brass5", 6), ball("brass5", 0, 0, 4.5, 0.06));
  // a clock on each side: a steel ring, a white dial, two hands
  for (const [axis, F] of [["y", -0.455], ["y", 0.455], ["x", -0.505], ["x", 0.505]] as const) {
    const fn = (h: number, v: number): Vec3 => (axis === "y" ? [h, F, v] : [F, h, v]), ring = (r: number) => Array.from({ length: 16 }, (_, i) => fn(Math.cos((i / 16) * TAU) * r, zc + Math.sin((i / 16) * TAU) * r));
    out.push(...pane("steel5", ring(R), 0.04), ...pane("cem", ring(R - 0.05), 0.02), beam("steel5D", fn(0, zc), fn(0, zc + 0.2), 0.02), beam("steel5D", fn(0, zc), fn(0.14, zc), 0.02));
  }
  return out;
}

// ---------- age 6: floors of glass and rings of enamel ----------
/** A round floor of glass from z to z + F: a band of `band` at its foot, copper-free chrome ribs, lit panes. */
export function floorRound(x: number, y: number, r: number, z: number, F: number, band: string, seed = 0): Primitive[] {
  const out: Primitive[] = [slab(band, disc(r, x, y), z, z + 0.14), slab("glass6B", disc(r - 0.07, x, y), z + 0.14, z + F - 0.12), slab("shell6C", disc(r + 0.03, x, y), z + F - 0.12, z + F)];
  const n = Math.round(r * 16);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    out.push(box("chr6", 0.03, 0.03, F - 0.26, x + Math.cos(a) * (r - 0.05), y + Math.sin(a) * (r - 0.05), z + 0.14, a));
    if (((i * 7 + seed) % 10) < 4) out.push(box("lit6", 0.03, (TAU * r) / n - 0.05, F - 0.28, x + Math.cos(a + Math.PI / n) * (r - 0.085), y + Math.sin(a + Math.PI / n) * (r - 0.085), z + 0.15, a + Math.PI / n));
  }
  return out;
}
/** A square-ish floor of glass (centred on 0,0): ribbons of glass on its four sides, bands at its foot. */
export function floorRect(rect: Rect, rr: number, z: number, F: number, band: string, seed = 0): Primitive[] {
  const [x0, x1, y0, y1] = rect, hw = (x1 - x0) / 2, hd = (y1 - y0) / 2;
  const out: Primitive[] = [slab(band, round(rect, rr), z, z + 0.14), slab("glass6B", round(rect, rr, -0.06), z + 0.14, z + F - 0.12), slab("shell6C", round(rect, rr, 0.02), z + F - 0.12, z + F)];
  const bars = (span: number, seedK: number) => ribbon(-span + 0.12, span - 0.12, 0, z + 0.16, F - 0.3, 0.3, 0.4, seed + seedK);
  out.push(...moved(bars(hw, 0), 0, -hd - 0.01), ...moved(bars(hw, 1), 0, hd + 0.01), ...turned(moved(bars(hd, 2), 0, -hw - 0.01), Q), ...turned(moved(bars(hd, 3), 0, -hw - 0.01), -Q));
  return out;
}
/** A ring of thin beams on a circle of radius R about c, in the plane of normal n. */
export function ringOf(c: Vec3, R: number, n: Vec3, role: string, w = 0.02): Primitive[] {
  const l = Math.hypot(...n), k = n.map((v) => v / l) as Vec3, ref: Vec3 = Math.abs(k[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const e1r: Vec3 = [k[1] * ref[2] - k[2] * ref[1], k[2] * ref[0] - k[0] * ref[2], k[0] * ref[1] - k[1] * ref[0]], el = Math.hypot(...e1r), e1 = e1r.map((v) => v / el) as Vec3;
  const e2: Vec3 = [k[1] * e1[2] - k[2] * e1[1], k[2] * e1[0] - k[0] * e1[2], k[0] * e1[1] - k[1] * e1[0]];
  const p = (a: number): Vec3 => [0, 1, 2].map((i) => c[i] + R * (Math.cos(a) * e1[i] + Math.sin(a) * e2[i])) as Vec3;
  return Array.from({ length: 16 }, (_, i) => beam(role, p((i / 16) * TAU), p(((i + 1) / 16) * TAU), w));
}

/** The terrace of the podium at z: low planters and small bushes along its rim, on each free side and round corner; none at the joints. */
export function terrace(part: string, rng: Rng, z: number): Primitive[] {
  const J = JOINS[part], F = H - 0.24, out: Primitive[] = [];
  for (let d = 0; d < 4; d++) {
    if (J[d]) continue;
    // the rim runs from the corner before it to the one after; a joint end stops short of its joint
    const a = J[(d + 3) % 4] ? M - 0.3 : 0.7, b = J[(d + 1) % 4] ? M - 0.3 : 0.7, line: Primitive[] = [];
    for (let k = 0, t = -a + 0.12; t <= b - 0.12; k++, t += 0.25) line.push(...(k % 2 ? bush(t, -F, z, 0.12, rng) : planter(t, -F, z, 0.12, rng)));
    out.push(...turned(line, d * Q));
    // a round corner between this side and the next one
    if (!J[(d + 1) % 4]) out.push(...turned(planter(0.95, -0.95, z, 0.12, rng), d * Q));
  }
  return out;
}
/** A point at angle a on the ring that ringOf draws (same plane and start). */
const ringAt = (c: Vec3, R: number, n: Vec3, a: number): Vec3 => {
  const l = Math.hypot(...n), k = n.map((v) => v / l) as Vec3, ref: Vec3 = Math.abs(k[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const cr = (p: Vec3, q: Vec3): Vec3 => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const e1r = cr(k, ref), el = Math.hypot(...e1r), e1 = e1r.map((v) => v / el) as Vec3, e2 = cr(k, e1);
  return [0, 1, 2].map((i) => c[i] + R * (Math.cos(a) * e1[i] + Math.sin(a) * e2[i])) as Vec3;
};
/** A dish on a stand: spokes and rings in the plane of normal n about c, brass rim; the stand rod runs to its foot. */
const dish = (c: Vec3, R: number, n: Vec3, foot: Vec3): Primitive[] => {
  const out: Primitive[] = [rod(foot, c, 0.03, 0.025, "chr6", 6)];
  for (let i = 0; i < 16; i++) out.push(beam("shell6C", c, ringAt(c, R, n, (i / 16) * TAU), 0.035));
  return [...out, ...ringOf(c, R * 0.5, n, "shell6C", 0.03), ...ringOf(c, R, n, "brass5", 0.03)];
};
/** A square lattice mast: four legs from half-width f0 at its foot to f1 at the top, cross beams between. */
const lattice = (x: number, y: number, z: number, h: number, f0: number, f1: number, nb: number): Primitive[] => {
  const out: Primitive[] = [], cs = (f: number): [number, number][] => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => [x + sx * f, y + sy * f]);
  const foot = cs(f0), top = cs(f1);
  foot.forEach((p, i) => out.push(rod([p[0], p[1], z], [top[i][0], top[i][1], z + h], 0.025, 0.015, "red6", 5)));
  for (let k = 1; k <= nb; k++) {
    const t = k / (nb + 1), zk = z + h * t, c = cs(f0 + (f1 - f0) * t);
    c.forEach((p, i) => { const q = c[(i + 1) % 4]; out.push(beam("shell6C", [p[0], p[1], zk], [q[0], q[1], zk], 0.02)); });
  }
  return out;
};
/** A low lit skylight in a shell frame, inside one row. */
const skylight = (x: number, y: number, z: number): Primitive[] => [box("shell6C", 0.8, 0.46, 0.08, x, y, z), box("glass6B", 0.7, 0.36, 0.05, x, y, z + 0.08), ...[-0.17, 0.17].map((dx) => box("chr6", 0.03, 0.38, 0.02, x + dx, y, z + 0.13))];
/** The tower of the age 6 laboratory, standing on its podium at z0, by part of the module. Tops: Lone 4.2, End 6.2, Line 6.4, Turn 7, Fork 4.8. */
export function labTower(part: string, rng: Rng, z0: number): Primitive[] {
  const out: Primitive[] = [];
  if (part !== "Fork") out.push(...terrace(part, rng, z0));
  if (part === "Lone") {
    // the library: a low solid plinth under a giant open book; its leaves rise to 0.35 at the outer edges
    const B = z0 + 0.45;
    out.push(box("shell6", 2.1, 1.5, 0.45, 0, 0, z0));
    for (const s of [1, -1]) {
      out.push(drawn("ind6", [[0, B], [s, B], [s, B + 0.3], [0, B + 0.05]], "y", -0.7, 0.7));
      out.push(drawn("cem", [[0, B + 0.05], [s, B + 0.3], [s, B + 0.35], [0, B + 0.1]], "y", -0.66, 0.66));
      // lines of print on the pages
      for (const yk of [-0.5, -0.33, -0.16, 0, 0.16, 0.33, 0.5]) out.push(beam("ind6C", [s * 0.12, yk, B + 0.1 + 0.03 + 0.01], [s * 0.9, yk, B + 0.1 + 0.225 + 0.01], 0.012));
    }
  } else if (part === "End") {
    // the observatory, whole in the front row: a two-floor drum, dome, slit and brass telescope, a glass cabin with a mast beside it
    const ox = -0.45, oy = -0.88, R = 0.33, zd = z0 + 1.1;
    out.push(...floorRound(ox, oy, R, z0, 0.55, "ind6", 1), ...floorRound(ox, oy, R, z0 + 0.55, 0.55, "shell6", 4));
    out.push(...dome(ox, oy, zd, R, 0.42, ["shell6C", "shell6B"], "chr6"), ...ringOf([ox, oy, zd + 0.01], R, [0, 0, 1], "brass5", 0.03));
    const a = -Math.PI / 2 - 0.7, T = [0, 0.3, 0.55, 0.78, 0.93, 1];
    const onDome = (t: number): Vec3 => [ox + Math.cos(a) * R * Math.cos(t * Q) * 1.04, oy + Math.sin(a) * R * Math.cos(t * Q) * 1.04, zd + 0.42 * Math.sin(t * Q)];
    for (let j = 0; j < 5; j++) out.push(beam("nav6", onDome(T[j]), onDome(T[j + 1]), 0.11));
    const dir: Vec3 = [Math.cos(a) * Math.cos(0.698), Math.sin(a) * Math.cos(0.698), Math.sin(0.698)];
    const S: Vec3 = [ox + Math.cos(a) * 0.17, oy + Math.sin(a) * 0.17, zd + 0.2], E: Vec3 = S.map((v, i) => v + 0.4 * dir[i]) as Vec3;
    out.push(rod(S, E, 0.08, 0.08, "brass5", 8), ball("glass6C", E[0], E[1], E[2], 0.075));
    out.push(...moved(floorRect([-0.37, 0.37, -0.28, 0.28], 0.1, z0, 0.55, "ind6", 2), 0.48, -0.86));
    out.push(...lattice(0.62, -0.84, z0 + 0.55, 1.2, 0.13, 0.03, 2), ball("amb6", 0.62, -0.84, z0 + 1.8, 0.06), ...ringOf([0.62, -0.84, z0 + 1.65], 0.18, [0, 0, 1], "glow6", 0.02));
    // the middle row: a low solar cabin; the back row: a dish among bushes
    out.push(...moved(floorRect([-0.7, 0.7, -0.33, 0.33], 0.12, z0, 0.55, "shell6", 5), 0.15, 0));
    for (const x of [-0.3, 0.15, 0.6]) out.push(drawn("nav6", [[-0.24, z0 + 0.6], [0.22, z0 + 0.78], [0.22, z0 + 0.74], [-0.24, z0 + 0.56]], "x", x - 0.18, x + 0.18), rod([x, 0.14, z0 + 0.55], [x, 0.14, z0 + 0.73], 0.02, 0.02, "chr6", 5));
    out.push(...dish([0.2, 1.0, z0 + 0.45], 0.32, [-0.5, -0.5, 0.707], [0.2, 1.0, z0]));
    for (const x of [-0.65, -0.35, 0.7]) out.push(...bush(x, 0.95, z0, 0.14, rng));
  } else if (part === "Line") {
    // the radio house, whole in the middle row: a glass hall carrying the mast with its rings of light and one dish
    out.push(...floorRect([-1.02, 1.02, -0.4, 0.4], 0.14, z0, 0.55, "ind6", 3));
    const zt = z0 + 0.55, mx = 0.45, my = 0, top = zt + 1.6, zr = zt + 1.48;
    out.push(...lattice(mx, my, zt, 1.6, 0.25, 0.06, 3), ball("amb6", mx, my, top + 0.07, 0.07));
    out.push(...ringOf([mx, my, zr], 0.2, [0, 0, 1], "glow6", 0.02), ...ringOf([mx, my, zr], 0.32, [0, 0, 1], "glow6", 0.02));
    for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const c = Math.atan2(sy, sx), foot: Vec3 = [mx + sx * 0.075, my + sy * 0.075, zr];
      out.push(beam("glow6", foot, [mx + Math.cos(c) * 0.2, my + Math.sin(c) * 0.2, zr], 0.02), beam("glow6", [mx + Math.cos(c) * 0.2, my + Math.sin(c) * 0.2, zr], [mx + Math.cos(c) * 0.32, my + Math.sin(c) * 0.32, zr], 0.02));
    }
    out.push(...dish([-0.45, 0, zt + 0.56], 0.46, [-0.5, -0.5, 0.707], [-0.45, 0, zt]));
    // the back row: the small dish and a low cabin; the front row, repeated along a long house, stays calm: a skylight and two bushes
    out.push(...dish([0.45, 1.0, z0 + 0.45], 0.32, [-0.5, -0.5, 0.707], [0.45, 1.0, z0]));
    out.push(box("shell6C", 0.6, 0.5, 0.35, -0.45, 0.98, z0), box("nav6", 0.5, 0.4, 0.03, -0.45, 0.98, z0 + 0.35));
    out.push(...skylight(0, -0.98, z0), ...bush(-0.72, -0.98, z0, 0.13, rng), ...bush(0.72, -0.98, z0, 0.13, rng));
  } else if (part === "Turn") {
    // the institute: one wide round floor on the roof, then an atom twice as strong on top
    out.push(...floorRound(0, 0, 0.9, z0, 0.58, "shell6", 0));
    const zt = z0 + 0.58, c: Vec3 = [0, 0, zt + 0.75];
    out.push(rod([0, 0, zt], [0, 0, c[2] - 0.24], 0.06, 0.06, "brass5", 6), ball("glow6", 0, 0, c[2], 0.24));
    const rings: [Vec3, string][] = [[[1, 0, 0.6], "cor6"], [[0, 1, 0.6], "azu6"], [[1, -1, 0.3], "och6"]];
    for (const [n, col] of rings) {
      out.push(...ringOf(c, 0.6, n, "brass5", 0.05), beam("brass5", c, ringAt(c, 0.6, n, 0), 0.04), beam("brass5", c, ringAt(c, 0.6, n, Math.PI), 0.04));
      const p = ringAt(c, 0.6, n, Math.PI / 2);
      out.push(ball(col, p[0], p[1], p[2], 0.1));
    }
  } else {
    // the lecture hall: an open-air theatre on the roof, five half rings of steps round a stage, seats on the steps,
    // a low back wall with four flags, a hedge rim
    const cy = -0.45, zt = z0;
    for (let k = 0; k < 5; k++) {
      const r = 0.42 + k * 0.13, h = 0.12 + k * 0.12, rm = r + 0.065;
      for (let i = 0; i < 12; i++) {
        // a = 0..PI sweeps toward +y, the back of the theatre; each box long side follows the ring
        const a = ((i + 0.5) / 12) * Math.PI, x = Math.cos(a) * rm, y = cy + Math.sin(a) * rm;
        out.push(box(k % 2 ? "ind6" : "shell6C", 0.13, ((r + 0.13) * Math.PI) / 12 + 0.02, h, x, y, zt, a));
        // seats on the tops of steps 1 to 4, every second box
        if (k >= 1 && i % 2 === 0) out.push(box("wood6", 0.07, 0.1, 0.05, x, y, zt + h, a));
      }
    }
    // the stage: a round slab, a small lectern and a brass globe on a stem
    out.push(slab("slab6C", disc(0.36, 0, cy), zt, zt + 0.06));
    out.push(box("wood6", 0.14, 0.1, 0.26, -0.1, -0.5, zt + 0.06), rod([0.12, -0.42, zt + 0.06], [0.12, -0.42, zt + 0.2], 0.02, 0.02, "brass5", 6), ball("brass5", 0.12, -0.42, zt + 0.27, 0.08));
    // the back wall, low, with four thin masts and flags
    out.push(box("ind6", 1.4, 0.06, 0.3, 0, 0.78, zt));
    for (const [x, col] of [[-0.7, "cor6"], [-0.25, "och6"], [0.25, "min6"], [0.7, "azu6"]] as const) {
      out.push(rod([x, 0.78, zt], [x, 0.78, zt + 1.4], 0.02, 0.015, "red6", 5), box(col, 0.22, 0.01, 0.16, x + 0.11, 0.78, zt + 1.08));
    }
    // a dense hedge round the rim, three small trees; the ones that would touch the steps are left out
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU, x = 1.08 * Math.cos(a), y = 1.08 * Math.sin(a);
      if (y > cy - 0.3 && Math.hypot(x, y - cy) < 1.23) continue;
      if (i % 13 === 0) out.push(rod([x, y, z0], [x, y, z0 + 0.28], 0.03, 0.025, "wood6", 6), ...bush(x, y, z0 + 0.2, 0.14, rng));
      else out.push(...bush(x, y, z0, 0.1, rng));
    }
  }
  return out;
}
