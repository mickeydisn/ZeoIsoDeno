/**
 * Research quarter, the shapes that tell the ages apart: age 5 halls are brick with straight gables of indigo slate,
 * skylights and a chimney; age 6 towers are rings of glass and enamel on podiums, set back floor by floor, with a crown.
 * Pure.
 */
import { lantern, bay } from "./crafts5Tools.ts";
import { archway, beam, box, bush, cyl, disc, dome, H, JOINS, layer, M, moved, planter, portal, Q, type Primitive, type Rect, ribbon, rock, rod, round, runs, type Rng, sheet, sides, slab, spun, TAU, turned, type Vec3 } from "./electricTools.ts";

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
  const J = JOINS[part], F = H - 0.16, out: Primitive[] = [];
  for (let d = 0; d < 4; d++) {
    if (J[d]) continue;
    // the rim runs from the corner before it to the one after; a joint end stops short of its joint
    const a = J[(d + 3) % 4] ? M - 0.3 : 0.7, b = J[(d + 1) % 4] ? M - 0.3 : 0.7, line: Primitive[] = [];
    for (let k = 0, t = -a + 0.12; t <= b - 0.12; k++, t += 0.5) line.push(...(k % 2 ? bush(t, -F, z, 0.09, rng) : planter(t, -F, z, 0.06, rng)));
    out.push(...turned(line, d * Q));
    // a round corner between this side and the next one
    if (!J[(d + 1) % 4]) out.push(...turned(planter(0.95, -0.95, z, 0.06, rng), d * Q));
  }
  return out;
}
/** The tower of the age 6 laboratory, standing on its podium at z0, by part of the module. Wide floors, few steps. */
export function labTower(part: string, rng: Rng, z0: number): Primitive[] {
  const F = 0.58, out: Primitive[] = [...terrace(part, rng, z0)];
  if (part === "Lone") {
    // a round tower of four wide floors, a terrace with two planters, an indigo dome with its light
    for (let f = 0; f < 4; f++) out.push(...floorRound(0, 0, f < 3 ? 0.95 : 0.9, z0 + f * F, F, f % 3 === 2 ? "ind6" : "shell6", f));
    const zt = z0 + 4 * F;
    out.push(slab("slab6C", disc(0.95), zt, zt + 0.06), ...planter(0.55, -0.6, zt + 0.06, 0.12, rng), ...planter(-0.6, 0.45, zt + 0.06, 0.12, rng));
    out.push(...dome(0, 0, zt + 0.06, 0.72, 0.46, ["ind6", "ind6C"], "brass5"));
  } else if (part === "End") {
    // three square floors, each 1.8 wide or more, a small dish on the crown
    [1.0, 0.95, 0.9].forEach((h, f) => out.push(...floorRect([-h, h, -h, h], 0.12, z0 + f * F, F, f % 2 ? "shell6" : "shell6B", f)));
    const zt = z0 + 3 * F;
    out.push(...spun([[0.04, zt + 0.18], [0.36, zt + 0.3], [0.58, zt + 0.42], [0.62, zt + 0.48]], 16, (i) => (i % 2 ? "shell6C" : "shell6B"), 0, 0), rod([0, 0, zt], [0, 0, zt + 0.3], 0.05, 0.04, "chr6", 8), ball("amb6", 0, 0, zt + 0.6, 0.06));
  } else if (part === "Line") {
    // a slab of five floors, 1.8 wide, indigo fins on its ends, three aerials on top
    const rect: Rect = [-0.9, 0.9, -0.95, 0.95], n = 5;
    for (let f = 0; f < n; f++) out.push(...floorRect(rect, 0.1, z0 + f * F, F, "shell6", f));
    for (const x of [-0.5, 0.5]) for (const y of [-0.99, 0.99]) out.push(box("ind6", 0.05, 0.06, n * F, x, y, z0));
    const zt = z0 + n * F;
    for (const [x, y, h] of [[-0.3, -0.5, 0.45], [0, 0.2, 0.6], [0.3, 0.55, 0.3]] as const) out.push(rod([x, y, zt], [x, y, zt + h], 0.025, 0.012, "chr6", 5), ball("glow6", x, y, zt + h + 0.05, 0.05));
    // a row of sun panels on the flat top, clear of the aerials
    for (const x of [-0.62, 0.62]) for (const y of [-0.42, 0.42]) out.push(box("ind6", 0.26, 0.34, 0.03, x, y, zt));
  } else if (part === "Turn") {
    // the one real tower: seven floors 1.8 wide, an indigo dome on the crown, a ring of light under it
    for (let f = 0; f < 7; f++) out.push(...floorRect([-0.9, 0.9, -0.9, 0.9], 0.2, z0 + f * F, F, f % 4 === 3 ? "ind6" : "shell6", f));
    const zt = z0 + 7 * F;
    out.push(...ringOf([0, 0, zt + 0.02], 0.86, [0, 0, 1], "glow6", 0.03), ...dome(0, 0, zt, 0.8, 0.38, ["ind6", "ind6C"], "brass5"));
  } else {
    // a drum of three floors, a tall glass dome garden on top with its plants
    for (let f = 0; f < 3; f++) out.push(...floorRound(0, 0, 0.9, z0 + f * F, F, f % 3 === 2 ? "ind6" : "shell6", f));
    const zt = z0 + 3 * F;
    out.push(...dome(0, 0, zt, 0.85, 0.9, ["glass6", "glass6C"], "chr6"), ...planter(-0.3, 0.1, zt, 0.12, rng), ...planter(0.35, -0.2, zt, 0.1, rng));
  }
  return out;
}
