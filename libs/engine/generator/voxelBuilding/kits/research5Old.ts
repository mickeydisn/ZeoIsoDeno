/**
 * Research, age 5 pieces: each keeps the object of its single building, big and in front, before a house of stone foot
 * and red brick under a round vault of zinc or indigo. Brass and indigo on every piece, lamps of amber, no line of light. Pure.
 */
import { bay } from "./crafts5Tools.ts";
import { gable } from "./research5Halls.ts";
import { apron, beam, box, cable, cyl, disc, dome, drawn, curve, fan, lamp, type Model, moved, one, planter, portal, type Primitive, Q, rock, rod, round, type Rng, sheet, slab, spun, TAU, turned, type Vec3, vault } from "./electricTools.ts";

const even = () => 0.5;
const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, even, 0, 1);
const path = (role: string, pts: Vec3[], w: number): Primitive[] => pts.slice(1).map((p, i) => beam(role, pts[i], p, w));
const face = (role: string, pts: Vec3[], t = 0.02): Primitive[] => { const s = sheet(role, pts, t); return s ? [s] : []; };
/** Age 5 has no line of light: what the shared tools draw in it turns to brass. */
const old = (w: number, d: number, draw: (rng: Rng) => Primitive[]): Model => one(w, d, (rng) => draw(rng).map((p) => p.role.startsWith("glow6") ? { ...p, role: "brass5" } : p));
const ground = (w: number, d: number, r = 0.55): Primitive[] => apron([-w / 2 + 0.04, w / 2 - 0.04, -d / 2 + 0.04, d / 2 - 0.04], r, "slab6", "brass5");

interface House { x?: number; y?: number; w: number; d: number; wall?: number; rise?: number; role?: string; doors?: number[] }
/** A house of age 5: brick walls on a stone foot with stone bands, a straight gabled roof of slate or zinc along x with
 * skylights and a dormer, a brick chimney; square windows with small panes, a door of brass. */
function house({ x = 0, y = 0, w, d, wall = 0.78, rise = 0.9, role = "zinc5", doors = [0] }: House): Primitive[] {
  const r: [number, number, number, number] = [-w / 2, w / 2, -d / 2, d / 2];
  const out: Primitive[] = [slab("base5", round(r, 0, 0.04), 0, 0.12), slab("red5", round(r, 0), 0.12, wall), slab("cem", round(r, 0, 0.03), 0.12, 0.2), slab("cem", round(r, 0, 0.03), wall * 0.55, wall * 0.55 + 0.07), slab("cem", round(r, 0, 0.05), wall - 0.08, wall)];
  out.push(...gable({ rect: r, z0: wall, rise, ridge: "x", roof: role, cap: "red5", glass: true }));
  out.push(cyl("red5B", 0.11, rise + 0.45, -w * 0.28, d * 0.2, wall), cyl("cem", 0.14, 0.06, -w * 0.28, d * 0.2, wall + rise + 0.45));
  for (let s = 0; s < 4; s++) {
    const end = s % 2 === 1, long = (s % 2 ? d : w) / 2, off = (s % 2 ? w : d) / 2, at: Primitive[] = [];
    const n = Math.max(1, Math.round((long * 2) / 0.62)), step = (long * 2) / n;
    for (let i = 0; i <= n; i++) at.push(box("red5B", 0.13, 0.09, wall - 0.08, -long + i * step, -off, 0), box("cem", 0.17, 0.13, 0.17, -long + i * step, -off, 0));
    for (let i = 0; i < n; i++) if (!(doors.includes(s) && Math.abs(-long + (i + 0.5) * step) < 0.4)) at.push(...moved(bay(-long + (i + 0.5) * step, 0.24, Math.min(0.42, step - 0.2), wall - 0.48, (i + s) % 3 ? "lit4" : "sky5"), 0, -off));
    // the triangle of a gable end: a small window of glass
    if (end) at.push(box("sky5", 0.3, 0.02, 0.26, 0, -off - 0.01, wall + 0.14));
    if (doors.includes(s)) at.push(...portal(0, -off - 0.04, 0.4, wall - 0.1, "brass5"));
    out.push(...turned(at, s * Q));
  }
  return moved(out, x, y);
}
/** The passage from the back wall at y into the hall: brick, a zinc vault, hoops of brass. */
function neck(x: number, y: number, d: number): Primitive[] {
  const to = d / 2 + 0.42, out = [drawn("red5", [[x - 0.36, 0], [x + 0.36, 0], [x + 0.36, 0.44], [x - 0.36, 0.44]], "y", y, to), drawn("zinc5", curve(0.36, 0.44, 0.42, 8, x), "y", y, to)];
  for (let i = 0; i < 3; i++) out.push(drawn(i === 1 ? "cem" : "brass5", curve(0.39, 0.42, 0.47, 8, x), "y", y + ((to - y) * (i + 0.5)) / 3 - 0.03, y + ((to - y) * (i + 0.5)) / 3 + 0.03));
  return out;
}
/** A spoked wheel as a few solid pieces, its axle along `axis`; `teeth`: a gear. */
function gear([x, y, z]: Vec3, r: number, w: number, axis: "x" | "y", rim = "brass5", spoke = "brass5B", spokes = 6, teeth = 0): Primitive[] {
  const c = axis === "y" ? x : y, b = axis === "y" ? y : x, at = (k: number, a: number): [number, number] => [c + Math.cos(a) * k, z + Math.sin(a) * k], p = (k: number, a: number, d = 0): Vec3 => axis === "y" ? [c + Math.cos(a) * k, b + d, z + Math.sin(a) * k] : [b + d, c + Math.cos(a) * k, z + Math.sin(a) * k];
  const n = 16, out: Primitive[] = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, e = ((i + 1) / n) * TAU; return drawn(rim, [at(r, a), at(r, e), at(r * 0.76, e), at(r * 0.76, a)], axis, b - w / 2, b + w / 2); });
  for (let i = 0; i < spokes; i++) out.push(beam(spoke, p(0, 0), p(r * 0.82, (i / spokes) * TAU), r * 0.11));
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * TAU; out.push(beam(rim, p(r * 0.96, a), p(r * 1.14, a), Math.min(w, (r * 2.6) / teeth))); }
  return [...out, rod(p(0, 0, -w * 0.8), p(0, 0, w * 0.8), r * 0.18, r * 0.18, "ind6", 10)];
}
const barrel = (x: number, y: number, z = 0, k = 1): Primitive[] => [...spun([[0.11 * k, z], [0.14 * k, z + 0.14 * k], [0.11 * k, z + 0.28 * k]], 10, (i) => i % 2 ? "crate5" : "crate5B", x, y), cyl("crate5D", 0.11 * k, 0.02, x, y, z + 0.27 * k, 10), cyl("brass5", 0.137 * k, 0.025, x, y, z + 0.08 * k, 10), cyl("brass5", 0.137 * k, 0.025, x, y, z + 0.18 * k, 10)];

// ---------- calc5: the calculating engine ----------
function calc(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(4, 3)];
  // its bed, its frame, the plate behind the wheels
  out.push(slab("base5", round([-1.72, 0.5, -0.9, -0.18], 0.1), 0, 0.2), slab("cem", round([-1.68, 0.46, -0.86, -0.22], 0.08), 0.2, 0.28), box("ind6B", 1.95, 0.08, 1.25, -0.61, -0.28, 0.28));
  for (const x of [-1.6, 0.38]) for (const y of [-0.8, -0.3]) out.push(rod([x, y, 0.25], [x, y, 1.58], 0.055, 0.055, "brass5", 8), ball("brass5B", x, y, 1.66, 0.08));
  out.push(box("ind6", 2.12, 0.66, 0.1, -0.61, -0.55, 1.52), box("brass5", 2.16, 0.7, 0.04, -0.61, -0.55, 1.62));
  // five columns of number wheels, their notches
  for (let c = 0; c < 5; c++) {
    const x = -1.36 + c * 0.375;
    out.push(rod([x, -0.58, 0.28], [x, -0.58, 1.54], 0.04, 0.04, "chr6B", 6));
    for (let i = 0; i < 6; i++) {
      const z = 0.34 + i * 0.195, turn = ((c * 3 + i * 5) % 8) * 0.19;
      out.push(cyl(i % 2 ? "brass5" : "brass5B", 0.155, 0.13, x, -0.58, z, 12), cyl("cem", 0.162, 0.06, x, -0.58, z + 0.035, 12));
      for (const a of [-1.9, -1.45]) out.push(box("ind6B", 0.02, 0.05, 0.045, x + Math.cos(a + turn * 0.3) * 0.16, -0.58 + Math.sin(a + turn * 0.3) * 0.16, z + 0.042, a + turn * 0.3));
    }
  }
  // the back of the plate: the ends of the axles, their rods, a row of dials
  for (let c = 0; c < 5; c++) {
    const x = -1.36 + c * 0.375;
    out.push(box("brass5B", 0.05, 0.04, 0.86, x, -0.23, 0.36), rod([x, -0.24, 1.34], [x, -0.19, 1.34], 0.13, 0.13, "brass5", 12), rod([x, -0.2, 1.34], [x, -0.18, 1.34], 0.1, 0.1, "cem", 12), box("ind6B", 0.02, 0.02, 0.09, x, -0.175, 1.34));
    for (const z of [0.5, 0.78, 1.06]) out.push(rod([x, -0.24, z], [x, -0.17, z], 0.085, 0.085, c % 2 ? "brass5" : "ind6C", 8));
  }
  out.push(...[0.42, 0.92].map((z) => box("brass5", 1.9, 0.03, 0.035, -0.61, -0.225, z)));
  // lamps of amber on the top, the bell
  for (const x of [-1.2, -0.62, -0.04]) out.push(cyl("brass5B", 0.08, 0.06, x, -0.55, 1.66, 8), ball("amb6", x, -0.55, 1.78, 0.075));
  // the two great gears, meshing, and the crank
  out.push(...gear([1.0, -0.62, 0.84], 0.62, 0.14, "y", "brass5", "brass5B", 6, 18), ...gear([1.6, -0.62, 1.52], 0.24, 0.14, "y", "brass5B", "brass5", 4, 9));
  out.push(box("base5", 0.5, 0.4, 0.14, 1.0, -0.6, 0), beam("steel5", [0.72, -0.48, 0.05], [1.0, -0.5, 0.84], 0.09), beam("steel5", [1.28, -0.48, 0.05], [1.0, -0.5, 0.84], 0.09), beam("steel5", [1.6, -0.5, 0.05], [1.6, -0.5, 1.5], 0.08), rod([0.5, -0.55, 0.84], [1.0, -0.55, 0.84], 0.05, 0.05, "chr6", 8));
  out.push(beam("steel5D", [1.0, -0.8, 0.84], [1.3, -0.8, 0.62], 0.06), rod([1.3, -0.8, 0.62], [1.3, -1.02, 0.62], 0.045, 0.045, "red5", 8));
  // the paper tape that comes out, curling on the floor
  const tape: [number, number, number][] = [[-0.9, -0.9, 0.62], [-0.92, -1.08, 0.52], [-0.96, -1.18, 0.2], [-0.94, -1.3, 0.05], [-0.62, -1.34, 0.05], [-0.34, -1.24, 0.05], [-0.06, -1.3, 0.05]];
  out.push(rod([-1.1, -0.9, 0.6], [-0.7, -0.9, 0.6], 0.09, 0.09, "cem", 10), box("brass5", 0.5, 0.05, 0.08, -0.9, -0.9, 0.68));
  tape.slice(1).forEach((b, i) => {
    const a = tape[i], w = i < 3 ? [0.14, 0] : i === 3 ? [0.14, 0.02] : [0.02, 0.1];
    out.push(...face("shell6C", [[a[0] - w[0], a[1] - w[1], a[2]], [a[0] + w[0], a[1] + w[1], a[2]], [b[0] + w[0], b[1] + w[1], b[2]], [b[0] - w[0], b[1] - w[1], b[2]]]));
    out.push(box("ind6B", 0.035, 0.035, 0.012, (a[0] + b[0]) / 2 + (i % 2 ? 0.04 : -0.04), (a[1] + b[1]) / 2 - (i < 3 ? 0.02 : 0), (a[2] + b[2]) / 2 + 0.012));
  });
  out.push(...gear([-1.82, -0.55, 0.62], 0.34, 0.09, "x", "brass5", "brass5B", 5, 12), rod([-1.82, -0.55, 0.62], [-1.6, -0.55, 0.62], 0.05, 0.05, "chr6", 8), ...lamp(1.72, -1.2, 1.0, -0.22), ...planter(-1.66, -1.14, 0, 0.16, rng), ...planter(1.68, 0.6, 0, 0.18, rng));
  out.push(...house({ x: 0.1, y: 0.62, w: 2.8, d: 0.86, wall: 0.78, role: "zinc5", doors: [1] }));
  return [...out, ...neck(0.5, 1.02, 3)];
}

// ---------- press5: the great rotary press and its map ----------
/** A map on the flat quad o + u + v: sea, lands of ochre and green, lines of the grid. */
function chart(o: Vec3, u: Vec3, v: Vec3): Primitive[] {
  const at = (a: number, b: number, up = 0): Vec3 => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b - up * 0.4, o[2] + u[2] * a + v[2] * b + up];
  const q = (role: string, pts: [number, number][], up: number) => face(role, pts.map(([a, b]) => at(a, b, up)), 0.012);
  const out: Primitive[] = [...q("cem", [[0, 0], [1, 0], [1, 1], [0, 1]], 0), ...q("sky5B", [[0.05, 0.07], [0.95, 0.07], [0.95, 0.93], [0.05, 0.93]], 0.012)];
  out.push(...q("och6", [[0.12, 0.55], [0.22, 0.83], [0.4, 0.86], [0.46, 0.66], [0.3, 0.44]], 0.022), ...q("och6", [[0.28, 0.4], [0.42, 0.42], [0.4, 0.14], [0.3, 0.2]], 0.022), ...q("och6B", [[0.56, 0.6], [0.64, 0.86], [0.9, 0.82], [0.86, 0.6], [0.7, 0.5]], 0.022), ...q("gre6", [[0.64, 0.16], [0.62, 0.36], [0.8, 0.42], [0.86, 0.22]], 0.022));
  for (const a of [0.25, 0.5, 0.75]) out.push(beam("ind6C", at(a, 0.07, 0.03), at(a, 0.93, 0.03), 0.012));
  for (const b of [0.34, 0.66]) out.push(beam("ind6C", at(0.05, b, 0.03), at(0.95, b, 0.03), 0.012));
  return [...out, ...path("red5", [at(0.2, 0.7, 0.045), at(0.45, 0.45, 0.045), at(0.6, 0.55, 0.045), at(0.74, 0.3, 0.045)], 0.025)];
}
function press(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(3, 3)];
  out.push(slab("base5", round([-0.86, 0.86, -0.62, 0.2], 0.1), 0, 0.14));
  // the two side frames, round headed, and their drums
  for (const x of [-0.76, 0.76]) out.push(drawn("ind6", [[-0.56, 0.1], [0.16, 0.1], [0.16, 1.02], [0.02, 1.2], [-0.2, 1.26], [-0.42, 1.2], [-0.56, 1.02]], "x", x - 0.07, x + 0.07), rod([x - 0.11, -0.2, 0.96], [x + 0.11, -0.2, 0.96], 0.11, 0.11, "brass5", 12), rod([x - 0.11, -0.2, 0.48], [x + 0.11, -0.2, 0.48], 0.09, 0.09, "brass5B", 12), ball("amb6", x, -0.2, 1.34, 0.07));
  out.push(rod([-0.69, -0.2, 0.96], [0.69, -0.2, 0.96], 0.25, 0.25, "chr6", 16), rod([-0.69, -0.2, 0.48], [0.69, -0.2, 0.48], 0.2, 0.2, "chr6B", 16), rod([-0.62, -0.2, 0.96], [0.62, -0.2, 0.96], 0.262, 0.262, "cem", 16));
  // the sheet of map coming off the drum down onto the delivery table, toward the front
  out.push(...chart([-0.66, -1.3, 0.34], [1.32, 0, 0], [0, 0.94, 0.86]));
  for (const x of [-0.7, 0.7]) out.push(beam("brass5", [x, -1.3, 0.3], [x, -0.4, 1.14], 0.06), rod([x, -1.24, 0], [x, -1.24, 0.32], 0.04, 0.04, "steel5", 6));
  out.push(rod([-0.72, -1.32, 0.32], [0.72, -1.32, 0.32], 0.05, 0.05, "brass5", 8), ...gear([0.92, -0.2, 0.72], 0.34, 0.08, "x", "brass5", "brass5B", 5, 12));
  // the rack of rolled maps, west
  for (const y of [-0.95, -0.35]) out.push(box("crate5D", 0.06, 0.06, 0.95, -1.28, y, 0), box("crate5D", 0.06, 0.06, 0.95, -1.04, y, 0));
  for (let l = 0; l < 3; l++) for (let i = 0; i < 2; i++) { const x = -1.26 + i * 0.2, z = 0.22 + l * 0.29; out.push(rod([x, -1.08, z], [x, -0.24, z], 0.075, 0.075, ["cem", "sky5B", "cemB"][(l + i) % 3], 8), rod([x, -1.1, z], [x, -1.08, z], 0.045, 0.045, ["ind6", "red5", "brass5"][(l + 2 * i) % 3], 8)); }
  // the globe of the cartographer, east
  out.push(cyl("crate5D", 0.14, 0.07, 1.14, -0.95, 0, 10), rod([1.14, -0.95, 0.05], [1.14, -0.95, 0.42], 0.04, 0.03, "brass5", 6), ball("blue5", 1.14, -0.95, 0.68, 0.27), rock("gre6", 1.04, -1.12, 0.76, 0.13, 0.1, 0.11, rng, 0.3, 0), rock("och6", 1.2, -1.14, 0.58, 0.11, 0.08, 0.09, rng, 0.3, 0), ...spun([[0.33, 0.66], [0.33, 0.7]], 16, () => "brass5", 1.14, -0.95));
  out.push(...planter(1.24, -0.2, 0, 0.14, rng), ...lamp(-1.26, 0.1, 1.05));
  out.push(...house({ y: 0.74, w: 2.3, d: 0.84, wall: 0.76, role: "ind6", doors: [1, 3] }));
  return [...out, ...neck(0, 1.14, 3)];
}

// ---------- plans5: the rotunda of the archive, its blueprint and compass ----------
function plans(rng: Rng): Primitive[] {
  const C = 0.3, R = 1.22, out: Primitive[] = [...ground(4, 4, 0.9)];
  out.push(slab("base5", disc(R + 0.14, 0, C), 0, 0.16), slab("cem", disc(R + 0.08, 0, C), 0.16, 0.26));
  for (const [z0, z1] of [[0.26, 1.3], [1.42, 2.42]]) {
    out.push(slab("red5", disc(R, 0, C), z0, z1), slab("cem", disc(R + 0.08, 0, C), z1, z1 + 0.12));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      out.push(...moved(turned(bay(0, z0 + 0.2, 0.36, z1 - z0 - 0.42, (i + (z0 > 1 ? 1 : 0)) % 3 ? "lit4" : "sky5"), a), Math.sin(a) * R, C - Math.cos(a) * R));
      const b = a + TAU / 24;
      out.push(box("red5B", 0.14, 0.1, z1 - z0, Math.sin(b) * R, C - Math.cos(b) * R, z0, b), box("cem", 0.17, 0.13, 0.08, Math.sin(b) * R, C - Math.cos(b) * R, z0 + 0.66 * (z1 - z0), b));
    }
  }
  out.push(slab("ind6", disc(R + 0.1, 0, C), 2.54, 2.66), ...dome(0, C, 2.7, R - 0.08, 0.98, ["ind6", "ind6C", "ind6", "sky5"], "brass5", 16));
  out.push(cyl("cem", 0.2, 0.2, 0, C, 3.66, 10), ...dome(0, C, 3.86, 0.2, 0.18, ["ind6", "ind6C"], "brass5", 8));
  // the giant blueprint hanging from its rod
  const X = -0.34, Y = C - R - 0.2, W = 0.62, top = 2.4, bot = 0.62;
  out.push(rod([X - W - 0.14, Y, top], [X + W + 0.14, Y, top], 0.05, 0.05, "brass5", 8), ball("brass5", X - W - 0.16, Y, top, 0.08), ball("brass5", X + W + 0.16, Y, top, 0.08), ...[-1, 1].map((s) => beam("brass5B", [X + s * W, Y, top], [X + s * W, C - R + 0.05, top + 0.16], 0.04)));
  out.push(box("blue5B", W * 2, 0.04, top - bot, X, Y, bot), rod([X - W, Y, bot], [X + W, Y, bot], 0.07, 0.07, "blue5", 8));
  const L = (x0: number, z0: number, x1: number, z1: number, w = 0.028) => beam("shell6C", [X + x0, Y - 0.035, z0], [X + x1, Y - 0.035, z1], w);
  for (const [a, b, c, d] of [[-0.52, 0.8, 0.52, 0.8], [-0.52, 0.8, -0.52, 1.55], [0.52, 0.8, 0.52, 1.55], [-0.52, 1.55, 0.52, 1.55], [-0.52, 1.55, 0, 1.98], [0, 1.98, 0.52, 1.55], [-0.14, 0.8, -0.14, 1.55], [0.14, 0.8, 0.14, 1.55], [-0.5, 2.18, 0.1, 2.18]]) out.push(L(a, b, c, d));
  for (const x of [-0.33, 0.33]) out.push(L(x - 0.09, 1.05, x + 0.09, 1.05), L(x - 0.09, 1.05, x - 0.09, 1.3), L(x + 0.09, 1.05, x + 0.09, 1.3), L(x - 0.09, 1.3, x + 0.09, 1.3));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU; out.push(L(Math.cos(a) * 0.14, 1.64 + Math.sin(a) * 0.14, Math.cos(b) * 0.14, 1.64 + Math.sin(b) * 0.14, 0.02)); }
  // the great brass compass, standing on its points
  const hx = 1.12, hy = -1.45, hz = 1.86;
  for (const s of [-1, 1]) out.push(beam("brass5", [hx, hy, hz], [hx + s * 0.34, hy - 0.02, 0.62], 0.13), beam("brass5B", [hx + s * 0.34, hy - 0.02, 0.62], [hx + s * 0.5, hy - 0.04, 0.02], 0.065), ball("steel5", hx + s * 0.34, hy - 0.02, 0.62, 0.085));
  out.push(rod([hx, hy - 0.11, hz], [hx, hy + 0.11, hz], 0.16, 0.16, "brass5B", 14), rod([hx, hy - 0.14, hz], [hx, hy - 0.11, hz], 0.07, 0.07, "ind6", 10), rod([hx, hy, hz + 0.1], [hx, hy, hz + 0.44], 0.05, 0.05, "steel5", 8), ball("brass5", hx, hy, hz + 0.48, 0.07));
  out.push(beam("brass5B", [hx - 0.2, hy, 1.12], [hx + 0.2, hy, 1.12], 0.05));
  for (let i = 0; i < 11; i++) { const a = -0.9 + i * 0.18; out.push(box("ind6", 0.1, 0.04, 0.02, hx + Math.sin(a) * 0.5, hy - Math.cos(a) * 0.2, 0.03, a)); }
  // a table of rolls, a crate of plans
  out.push(box("crate5B", 0.74, 0.46, 0.06, -1.3, -1.36, 0.46), ...[-1.6, -1.0].flatMap((x) => [-1.53, -1.19].map((y) => box("crate5D", 0.05, 0.05, 0.46, x, y, 0))), ...chart([-1.6, -1.54, 0.53], [0.56, 0, 0], [0, 0.34, 0]));
  out.push(...[0, 1, 2].map((i) => rod([-1.0, -1.55 + i * 0.13, 0.57], [-0.96, -1.15 + i * 0.1, 0.57], 0.05, 0.05, i % 2 ? "sky5B" : "cem", 8)));
  out.push(...lamp(-1.66, -0.4, 1.15), ...planter(-1.55, 1.35, 0, 0.2, rng), ...planter(1.55, 1.35, 0, 0.2, rng), ...planter(1.7, -0.45, 0, 0.14, rng), ...barrel(0.45, -1.66, 0, 0.9), ...[0, 1, 2].map((i) => rod([0.42 + i * 0.05, -1.66, 0.2], [0.36 + i * 0.09, -1.66 - i * 0.02, 0.62], 0.035, 0.035, "cem", 6)));
  return out;
}

// ---------- light5: the trial lighthouse ----------
function light(rng: Rng): Primitive[] {
  const X = 0.22, Y = 0.18, out: Primitive[] = [...ground(3, 3, 0.8)];
  out.push(slab("base5", disc(1.0, X, Y), 0, 0.2), slab("cem", disc(0.9, X, Y), 0.2, 0.28));
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; out.push(rock(i % 2 ? "base5" : "base5B", X + Math.cos(a) * 1.0, Y + Math.sin(a) * 0.98, 0.14, 0.19, 0.19, 0.16, rng, 0.3, 0)); }
  // the tapering tower, its bands of indigo and stone
  const r = (z: number) => 0.68 - (z - 0.28) * 0.075;
  for (let i = 0; i < 7; i++) { const z = 0.28 + i * 0.4; out.push(cyl(i % 2 ? "ind6" : "cem", r(z), 0.4, X, Y, z, 16, r(z + 0.4)), cyl("brass5", r(z + 0.4) + 0.012, 0.025, X, Y, z + 0.385, 16)); }
  for (const [z, a] of [[1.14, 0], [1.94, -0.5], [2.72, 0.2]]) out.push(...moved(turned(bay(0, 0, 0.2, 0.2, "lit4"), a), X + Math.sin(a) * (r(z) - 0.005), Y - Math.cos(a) * (r(z) - 0.005), z));
  out.push(...moved(portal(0, -r(0.5), 0.34, 0.6, "brass5"), X, Y, 0.28));
  // the gallery and its rail
  const g = 3.08;
  out.push(slab("base5", disc(0.66, X, Y), g, g + 0.1), slab("brass5", disc(0.68, X, Y), g + 0.08, g + 0.11));
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU, p = (t: number): Vec3 => [X + Math.cos(t) * 0.63, Y + Math.sin(t) * 0.63, g + 0.42]; out.push(rod([X + Math.cos(a) * 0.63, Y + Math.sin(a) * 0.63, g + 0.1], p(a), 0.018, 0.018, "steel5", 4), beam("brass5", p(a), p(b), 0.035)); }
  // the lamp room of glass and its lens, the cap
  out.push(cyl("lit4", 0.4, 0.66, X, Y, g + 0.11, 12));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; out.push(box("steel5", 0.04, 0.04, 0.66, X + Math.cos(a) * 0.405, Y + Math.sin(a) * 0.405, g + 0.11, a)); }
  out.push(...[0.28, 0.42, 0.56].map((u) => cyl("brass5", 0.42, 0.04, X, Y, g + u, 12)), cyl("ind6B", 0.5, 0.09, X, Y, g + 0.77, 12), ...dome(X, Y, g + 0.88, 0.45, 0.4, ["ind6", "ind6C"], "brass5", 12));
  // the reflector and its beam, toward the front west
  const a = 2.85, ux = Math.cos(a), uy = Math.sin(a), at = (l: number, s: number, up: number): Vec3 => [X + ux * l - uy * s, Y + uy * l + ux * s, g + 0.44 + up];
  out.push(rod(at(0.42, 0, 0), at(0.66, 0, 0), 0.12, 0.25, "brass5", 14), rod(at(0.64, 0, 0), at(0.68, 0, 0), 0.19, 0.19, "lit6", 14), ball("amb6", ...at(0.7, 0, 0), 0.1));
  for (const [s, up] of [[-0.26, -0.1], [0, 0.04], [0.26, -0.1]]) out.push(rod(at(0.75, s * 0.3, up * 0.3), at(1.55, s, up), 0.03, 0.075, "lit6", 5));
  // the small round house of the keeper, barrels, a buoy
  const hx = -0.86, hy = -0.82;
  out.push(cyl("base5", 0.47, 0.12, hx, hy, 0, 14), cyl("red5", 0.43, 0.56, hx, hy, 0.1, 14), cyl("cem", 0.47, 0.09, hx, hy, 0.62, 14), ...dome(hx, hy, 0.73, 0.42, 0.36, ["zinc5", "zinc5C"], "brass5", 12));
  out.push(...moved(portal(0, -0.43, 0.24, 0.42, "brass5"), hx, hy, 0.05), ...moved(turned(bay(0, 0.24, 0.24, 0.2, "lit4"), -Q), hx - 0.425, hy));
  out.push(...barrel(0.45, -1.2), ...barrel(0.75, -1.1), ...barrel(0.6, -1.16, 0.28, 0.85), cyl("red5", 0.17, 0.26, 1.2, -0.8, 0, 10, 0.07), cyl("cem", 0.12, 0.06, 1.2, -0.8, 0.11, 10), ball("brass5", 1.2, -0.8, 0.32, 0.08), ...planter(-1.2, 0.5, 0, 0.17, rng));
  return out;
}

// ---------- basin5: the test basin and its gantry ----------
function basin(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(4, 3)];
  const x0 = -1.8, x1 = 1.55, y0 = -1.22, y1 = 0.06, H = 0.36;
  out.push(box("blue5", x1 - x0, y1 - y0, 0.24, (x0 + x1) / 2, (y0 + y1) / 2, 0));
  for (const y of [y0, y1]) out.push(box("red5", x1 - x0 + 0.14, 0.14, H, (x0 + x1) / 2, y, 0), box("cem", x1 - x0 + 0.2, 0.2, 0.07, (x0 + x1) / 2, y, H), box("brass5", x1 - x0 + 0.1, 0.05, 0.035, (x0 + x1) / 2, y, H + 0.07));
  for (const x of [x0, x1]) out.push(box("red5", 0.14, y1 - y0, H, x, (y0 + y1) / 2, 0), box("cem", 0.2, y1 - y0 + 0.2, 0.072, x, (y0 + y1) / 2, H));
  for (let i = 0; i <= 8; i++) out.push(box("cemB", 0.09, 0.05, H, x0 + (i * (x1 - x0)) / 8, y0 - 0.07, 0));
  // small waves
  for (let i = 0; i < 11; i++) for (let j = 0; j < 3; j++) { const x = x0 + 0.24 + i * 0.29 + (j % 2) * 0.12, y = y0 + 0.28 + j * 0.36; out.push(...path(i % 3 ? "sky5B" : "sky5", [[x - 0.09, y, 0.245], [x, y + 0.06, 0.28], [x + 0.09, y, 0.245]], 0.03)); }
  // the model ship: hull, deck, masts, sails
  const S = -0.56, hull = (role: string, k: number, z0: number, z1: number) => slab(role, [[-1.56 - 0.02 * k, S], [-1.28, S - 0.24 * k], [-0.4, S - 0.22 * k], [-0.22, S - 0.12 * k], [-0.22, S + 0.12 * k], [-0.4, S + 0.22 * k], [-1.28, S + 0.24 * k]], z0, z1);
  out.push(hull("red5", 0.8, 0.26, 0.38), hull("ind6", 1, 0.38, 0.52), hull("brass5", 1.04, 0.52, 0.55), hull("crate5", 0.88, 0.55, 0.57), box("cem", 0.22, 0.2, 0.14, -0.42, S, 0.57));
  for (const [x, h] of [[-1.16, 1.34], [-0.7, 1.52]]) {
    out.push(rod([x, S, 0.55], [x, S, h], 0.025, 0.015, "crate5D", 6), ball("red5", x, S, h + 0.03, 0.04));
    for (const [z, w, t] of [[0.68, 0.3, 0.34], [1.06, 0.23, h - 1.14]]) out.push(drawn("cem", [[S - w, z + 0.02], [S + w, z + 0.02], [S + w * 0.8, z + t], [S - w * 0.8, z + t]], "x", x - 0.075, x - 0.04), rod([x - 0.05, S - w - 0.03, z + t], [x - 0.05, S + w + 0.03, z + t], 0.018, 0.018, "crate5D", 5));
  }
  out.push(beam("crate5D", [-1.45, S, 0.55], [-1.86, S, 0.82], 0.03));
  // the gantry of brass on its rails, over the water
  const G = 0.62;
  for (const y of [y0, y1]) out.push(box("steel5C", x1 - x0 + 0.1, 0.04, 0.03, (x0 + x1) / 2, y - 0.05, H + 0.1));
  for (const x of [G - 0.24, G + 0.24]) {
    for (const y of [y0, y1]) out.push(beam("brass5", [x, y, H + 0.1], [x, y, 1.34], 0.08), rod([x - 0.07, y - 0.06, H + 0.18], [x + 0.07, y - 0.06, H + 0.18], 0.07, 0.07, "steel5", 10));
    out.push(beam("brass5", [x, y0, 1.34], [x, y1, 1.34], 0.09), beam("brass5B", [x, y0, 1.08], [x, y1, 1.08], 0.04));
  }
  out.push(box("ind6", 0.62, 0.42, 0.22, G, S, 1.36), box("brass5", 0.66, 0.46, 0.04, G, S, 1.58), rod([G, S - 0.22, 1.47], [G, S - 0.26, 1.47], 0.09, 0.09, "cem", 12), beam("red5", [G, S - 0.27, 1.47], [G + 0.05, S - 0.27, 1.53], 0.018), rod([G, S, 1.36], [G, S, 0.66], 0.02, 0.02, "steel5", 5), ...cable([G, S, 0.7], [-0.25, S, 0.5], 0.05, "nav6", 0.012), ball("amb6", G - 0.2, S, 1.68, 0.06), ball("amb6", G + 0.2, S, 1.68, 0.06));
  // barrels, a bench with a small hull model, a lamp
  out.push(...barrel(1.8, -1.15), ...barrel(1.8, -0.8), ...barrel(1.78, -0.98, 0.28, 0.85), ...lamp(-1.75, 0.55, 1.05), ...planter(1.7, 0.66, 0, 0.19, rng), ...planter(1.75, -0.15, 0, 0.14, rng));
  out.push(...house({ x: -0.2, y: 0.72, w: 2.2, d: 0.86, wall: 0.76, role: "zinc5", doors: [1] }));
  return out;
}

// ---------- palm5: the round palm house ----------
function palm(rng: Rng): Primitive[] {
  const C = 0.3, R = 1.3, out: Primitive[] = [...ground(3, 4, 0.9)];
  out.push(slab("base5", disc(R + 0.09, 0, C), 0, 0.16), slab("red5", disc(R, 0, C), 0.16, 0.42), slab("cem", disc(R + 0.05, 0, C), 0.42, 0.5), slab("soil6", disc(R - 0.1, 0, C), 0.5, 0.52));
  // ribs of brass and hoops, open so that one sees inside; glass at the crown only
  const k: [number, number][] = [[R - 0.02, 0.48], [R - 0.02, 1.42], [1.18, 1.9], [0.95, 2.3], [0.66, 2.58], [0.34, 2.74], [0.02, 2.8]], p = (j: number, a: number): Vec3 => [Math.cos(a) * k[j][0], C + Math.sin(a) * k[j][0], k[j][1]];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU;
    for (let j = 0; j < 6; j++) out.push(beam("brass5", p(j, a), p(j, b), j === 1 ? 0.06 : 0.035), beam("brass5", p(j, a), p(j + 1, a), 0.04));
    for (let j = 3; j < 6; j++) if (Math.sin(a) > -0.3) out.push(...face(i % 2 ? "sky5" : "sky5B", j === 5 ? [p(j, a), p(j, b), p(6, a)] : [p(j, a), p(j, b), p(j + 1, b), p(j + 1, a)], 0.012));
    if (Math.sin(a) > 0.3) out.push(...face(i % 2 ? "sky5B" : "sky5", [p(0, a), p(0, b), p(1, b), p(1, a)], 0.012));
    out.push(box("cem", 0.12, 0.1, 0.34, Math.cos(a) * (R + 0.02), C + Math.sin(a) * (R + 0.02), 0.12, a + Q));
  }
  out.push(cyl("ind6", 0.3, 0.14, 0, C, 2.74, 12), ...dome(0, C, 2.9, 0.26, 0.22, ["ind6", "ind6C"], "brass5", 8), ball("amb6", 0, C, 3.24, 0.07));
  // the palm in the middle
  const trunk: Vec3[] = [[0.05, C, 0.5], [0, C, 1.0], [-0.05, C, 1.5], [-0.04, C, 2.02]];
  trunk.slice(1).forEach((q, i) => out.push(rod(trunk[i], q, 0.11 - i * 0.015, 0.1 - i * 0.015, i % 2 ? "bark" : "barkB", 7)));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2, m: Vec3 = [-0.04 + Math.cos(a) * 0.42, C + Math.sin(a) * 0.42, 2.3 - (i % 2) * 0.1], e: Vec3 = [-0.04 + Math.cos(a) * 0.82, C + Math.sin(a) * 0.82, 1.88 - (i % 2) * 0.1], s: Vec3 = [-Math.sin(a) * 0.16, Math.cos(a) * 0.16, 0];
    out.push(...face(i % 2 ? "leaf" : "leafC", [[-0.04, C, 2.06], [m[0] + s[0], m[1] + s[1], m[2]], e, [m[0] - s[0], m[1] - s[1], m[2]]]), beam("leafB", [-0.04, C, 2.06], m, 0.03));
  }
  for (const i of [0, 1, 2]) out.push(ball("och6B", -0.04 + Math.cos(i * 2.1 + 4) * 0.13, C + Math.sin(i * 2.1 + 4) * 0.13, 1.96, 0.085));
  // the fruit trees round it
  for (const [x, y, h, f] of [[-0.68, C - 0.45, 1.02, "cor6"], [0.68, C - 0.3, 1.2, "och6"], [-0.6, C + 0.6, 1.4, "red"], [0.55, C + 0.66, 1.12, "cor6"]] as const) {
    out.push(rod([x, y, 0.5], [x, y, h], 0.055, 0.04, "bark", 6), rock("leaf", x, y, h + 0.16, 0.34, 0.34, 0.3, rng, 0.18, 1));
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + 2.6; out.push(ball(f, x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, h + 0.08 + (i % 3) * 0.1, 0.065)); }
  }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; out.push(rock(i % 2 ? "leafC" : "leafB", Math.cos(a) * 0.95, C + Math.sin(a) * 0.95, 0.6, 0.17, 0.17, 0.14, rng, 0.25, 0)); }
  out.push(...moved(portal(0, -R - 0.06, 0.46, 0.82, "brass5"), 0, C), box("ind6", 0.7, 0.2, 0.14, 0, C - R - 0.04, 0.94));
  // the small fruit press and the baskets of the orchard, in front
  out.push(cyl("crate5B", 0.27, 0.32, -0.9, -1.5, 0, 12), cyl("brass5", 0.285, 0.035, -0.9, -1.5, 0.08, 12), cyl("brass5", 0.285, 0.035, -0.9, -1.5, 0.22, 12), cyl("crate5D", 0.22, 0.05, -0.9, -1.5, 0.32, 12), rod([-0.9, -1.5, 0.3], [-0.9, -1.5, 0.82], 0.04, 0.04, "steel5C", 6), rod([-1.18, -1.5, 0.78], [-0.62, -1.5, 0.78], 0.028, 0.028, "brass5", 6), ball("ind6", -1.18, -1.5, 0.78, 0.05), ball("ind6", -0.62, -1.5, 0.78, 0.05));
  for (const [x, y, f] of [[0.7, -1.55, "red"], [1.08, -1.4, "och6"]] as const) {
    out.push(cyl("crate5", 0.14, 0.16, x, y, 0, 10, 0.18));
    for (let i = 0; i < 6; i++) out.push(ball(f, x + Math.cos(i) * 0.09, y + Math.sin(i) * 0.09, 0.19 + (i % 2) * 0.04, 0.065));
  }
  out.push(...barrel(-1.25, -1.1), ...lamp(1.28, -1.0, 1.1, -0.2), ...planter(-1.22, 1.7, 0, 0.16, rng), ...planter(1.22, 1.7, 0, 0.16, rng));
  return out;
}

// ---------- read5: the round reading kiosk ----------
function read(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(2, 2, 0.9), slab("base5", disc(0.84), 0, 0.08), slab("cem", disc(0.78), 0.08, 0.11)];
  // the drum of books in the middle
  out.push(cyl("red5", 0.3, 0.2, 0, 0, 0.11, 14), cyl("crate5D", 0.27, 0.86, 0, 0, 0.3, 14), cyl("cem", 0.32, 0.06, 0, 0, 1.14, 14));
  for (let l = 0; l < 3; l++) {
    const z = 0.34 + l * 0.26;
    out.push(cyl("crate5B", 0.34, 0.035, 0, 0, z - 0.035, 14));
    for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, h = 0.14 + ((i * 7 + l * 3) % 4) * 0.018; out.push(box(["ind6", "red5", "gre6", "och6", "cem", "brass5"][(i + l * 2) % 6], 0.06, 0.07, h, Math.cos(a) * 0.29, Math.sin(a) * 0.29, z, a + Q)); }
  }
  // posts of brass and the indigo dome
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + TAU / 16; out.push(rod([Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.1], [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 1.26], 0.032, 0.028, "brass5", 7), ball("amb6", Math.cos(a) * 0.76, Math.sin(a) * 0.76, 1.14, 0.045)); }
  out.push(slab("cem", disc(0.82), 1.24, 1.32), slab("brass5", disc(0.85), 1.3, 1.34), ...dome(0, 0, 1.36, 0.76, 0.62, ["ind6", "ind6C"], "brass5", 16), rod([0, 0, 2.0], [0, 0, 2.3], 0.025, 0.01, "brass5", 6), ball("brass5", 0, 0, 2.16, 0.06));
  // curved benches on two sides, books left there, a pile
  for (const a0 of [3.35, 4.95]) for (let i = 0; i < 4; i++) { const a = a0 + i * 0.22; out.push(box("crate5", 0.21, 0.17, 0.05, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.27, a + Q), box("crate5D", 0.06, 0.14, 0.17, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.1, a + Q)); }
  out.push(...["ind6", "red5", "cem", "gre6"].map((r, i) => box(r, 0.19, 0.14, 0.045, -0.62, -0.66, 0.02 + i * 0.047, i * 0.3)), box("cem", 0.16, 0.12, 0.02, -0.5, -0.24, 0.32, 0.6), box("ind6", 0.14, 0.11, 0.035, 0.12, -0.54, 0.32, -0.3), ...planter(0.72, -0.72, 0, 0.14, rng), ...planter(-0.75, 0.72, 0, 0.14, rng));
  return out;
}

// ---------- the small things ----------
function thingA(rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("base5", 0.3, 0.08, 0, 0, 0, 12), cyl("cem", 0.2, 0.2, 0, 0, 0.08, 12, 0.14), rod([0, 0, 0.26], [0, 0, 0.42], 0.045, 0.035, "brass5", 8), ball("blue5", 0, 0, 0.68, 0.25)];
  for (const [r, x, y, z] of [["gre6", -0.1, -0.18, 0.76], ["och6", 0.08, -0.19, 0.6], ["gre6", -0.18, 0.02, 0.6], ["och6", -0.05, -0.05, 0.9]] as const) out.push(rock(r, x, y, z, 0.1, 0.08, 0.08, rng, 0.35, 0));
  const p = (i: number): Vec3 => [Math.cos((i / 12) * TAU + 0.8) * 0.3, Math.sin((i / 12) * TAU + 0.8) * 0.3, 0.68 + Math.sin((i / 12) * TAU) * 0.12];
  for (let i = 0; i < 12; i++) out.push(beam("brass5", p(i), p(i + 1), 0.035));
  return [...out, box("ind6", 0.16, 0.03, 0.07, 0, -0.17, 0.12), rod([0, 0, 0.92], [0, 0, 1.02], 0.02, 0.02, "brass5", 5), ball("brass5", 0, 0, 1.04, 0.035)];
}
function thingB(rng: Rng): Primitive[] {
  const hub: Vec3 = [0, 0, 0.58], out: Primitive[] = [];
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.4; out.push(beam("crate5D", [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.01], hub, 0.045)); }
  const a: Vec3 = [0.26, -0.22, 0.56], b: Vec3 = [-0.3, 0.26, 0.98], m: Vec3 = [-0.02, 0.02, 0.77], on = (t: number): Vec3 => [m[0] + (b[0] - m[0]) * t, m[1] + (b[1] - m[1]) * t, m[2] + (b[2] - m[2]) * t];
  out.push(rod(a, m, 0.065, 0.08, "ind6", 12), rod(m, b, 0.085, 0.11, "brass5", 12), rod(b, on(1.1), 0.125, 0.125, "brass5B", 12), rod(on(1.09), on(1.12), 0.09, 0.09, "sky5", 12), rod(on(0.3), on(0.4), 0.105, 0.105, "ind6", 12), rod([0.34, -0.29, 0.5], a, 0.03, 0.045, "steel5", 8), rod(hub, m, 0.04, 0.04, "brass5B", 8), ball("brass5", -0.02, -0.08, 0.72, 0.06));
  out.push(...planter(0.3, 0.26, 0, 0.09, rng), box("ind6", 0.2, 0.15, 0.05, -0.26, -0.24, 0, 0.5), box("cem", 0.18, 0.13, 0.03, -0.26, -0.24, 0.05, 0.3));
  return out;
}
function thingC(rng: Rng): Primitive[] {
  const out: Primitive[] = [...lamp(0.24, 0.22, 1.1, -0.24, "brass5"), box("crate5B", 0.44, 0.34, 0.3, -0.1, -0.08, 0), box("crate5D", 0.47, 0.37, 0.04, -0.1, -0.08, 0.13)];
  ["ind6", "red5", "gre6", "och6", "ind6C", "cem"].forEach((r, i) => out.push(box(r, 0.055, 0.24, 0.16 + (i % 3) * 0.03, -0.27 + i * 0.068, -0.08, 0.3)));
  out.push(box("ind6", 0.24, 0.18, 0.05, -0.14, -0.33, 0, 0.3), box("red5", 0.22, 0.17, 0.045, -0.14, -0.33, 0.05, -0.2), box("cem", 0.2, 0.03, 0.08, -0.1, -0.26, 0.14), rock("leaf", -0.3, 0.22, 0.1, 0.12, 0.12, 0.11, rng, 0.2, 0));
  return out;
}

export const RESEARCH5_OLD: Record<string, Model> = {
  calc5: old(4, 3, calc), press5: old(3, 3, press), plans5: old(4, 4, plans), light5: old(3, 3, light),
  basin5: old(4, 3, basin), palm5: old(3, 4, palm), read5: old(2, 2, read),
  thing5: { w: 1, d: 1, parts: { A: thingA, B: thingB, C: thingC } },
};
