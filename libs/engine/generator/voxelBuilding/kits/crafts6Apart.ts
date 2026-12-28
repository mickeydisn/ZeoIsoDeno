/**
 * Works of age 6 that stand apart: mill, cannery (a factory of three floors with a giant tin), sleeper yard, crystal house, ink
 * works. Each is its single building of before, its object grown large, set in the electric city. Pure.
 */
/**
 * Works of age 6 that stand apart: mill (a steam mill under a grain hopper, a great wheel on its west wall), cannery (a works of three
 * floors with a giant tin), sleeper yard (a shed under a glass vault, a gantry over it), crystal house, ink works. Each is its single
 * building of before, its object grown large, set in the electric city. Pure.
 */
import { apron, beam, box, crate, cyl, curve, disc, dome, drawn, drum, fan, flywheel, lamp, type Model, moved, one, portal, type Primitive, Q, rock, rod, type Rng, sheet, slab, spun, TAU, type Vec3, turned, vault, works6 } from "./electricTools.ts";
import { sheds } from "./crafts6Halls.ts";

/** A flat shape seen from both sides. */
const leaf = (role: string, pts: Vec3[], t = 0.02): Primitive[] => [sheet(role, pts, t), sheet(role, [...pts].reverse(), t)].filter((p): p is Primitive => !!p);

// ---------- the roofs and backs of the works ----------
/** A parapet round a flat roof x0..x1 by y0..y1 whose floor is at z: a low wall of ivory, a band of enamel, a coping. */
export const parapet = (x0: number, x1: number, y0: number, y1: number, z: number, role: string): Primitive[] => {
  const w = x1 - x0, d = y1 - y0, xc = (x0 + x1) / 2, yc = (y0 + y1) / 2;
  return ([[w, 0.12, xc, y0 + 0.05], [w, 0.12, xc, y1 - 0.05], [0.12, d - 0.22, x0 + 0.05, yc], [0.12, d - 0.22, x1 - 0.05, yc]] as const).flatMap(([a, b, x, y]) =>
    [box("shell6B", a, b, 0.1, x, y, z), box(role, a + 0.012, b + 0.012, 0.09, x, y, z + 0.1), box("shell6C", a + 0.03, b + 0.03, 0.05, x, y, z + 0.19)]);
};
/** A round turret on a roof: a drum of ivory, a band of glass, a cap of enamel and its light. */
export const turret = (x: number, y: number, z: number, r: number, h: number, role: string): Primitive[] =>
  [cyl("shell6B", r, h, x, y, z, 14), cyl("glass6", r + 0.015, h * 0.4, x, y, z + h * 0.35, 14), cyl("cop6", r + 0.04, 0.06, x, y, z + h * 0.75, 14), cyl("shell6C", r + 0.05, 0.08, x, y, z + h, 14), cyl(role, r * 0.9, r * 0.7, x, y, z + h + 0.08, 14, r * 0.25), cyl("glow6", 0.06, 0.09, x, y, z + h + 0.08 + r * 0.7, 8)];
/** A stair house on a roof: a little block, its door to the south, a skylight on its cap. */
export const stair = (x: number, y: number, z: number, role: string): Primitive[] =>
  [box("shell6", 0.56, 0.56, 0.66, x, y, z), box(role, 0.58, 0.58, 0.09, x, y, z + 0.5), box("shell6C", 0.66, 0.66, 0.08, x, y, z + 0.66), box("glass6C", 0.34, 0.34, 0.07, x, y, z + 0.74), box("chr6", 0.04, 0.38, 0.085, x, y, z + 0.74), box("lit6", 0.24, 0.02, 0.42, x, y + 0.285, z), box("glass6", 0.02, 0.3, 0.24, x + 0.285, y, z + 0.18), box("glass6", 0.02, 0.3, 0.24, x - 0.285, y, z + 0.18)];
/** Vents and framed skylights set on a roof at z. */
export const roofThings = (z: number, vents: [number, number][], lights: [number, number, number, number][]): Primitive[] => [
  ...vents.flatMap(([x, y]) => [cyl("chr6", 0.1, 0.24, x, y, z, 8), cyl("shell6C", 0.14, 0.05, x, y, z + 0.24, 8), cyl("nav6", 0.07, 0.04, x, y, z + 0.29, 8)]),
  ...lights.flatMap(([x, y, w, d]) => [box("chr6", w + 0.08, d + 0.08, 0.08, x, y, z), box("glass6C", w, d, 0.06, x, y, z + 0.08), box("chr6", 0.04, d, 0.07, x, y, z + 0.085), box("chr6", w, 0.04, 0.07, x, y, z + 0.085)]),
];
/** A loading door on a wall drawn to the north at y, centred on x: a shutter in a frame of enamel, a short striped awning, a step. */
export const loadingDoor = (x: number, y: number): Primitive[] => [
  box("nav6", 0.9, 0.05, 1.0, x, y - 0.025, 0),
  ...[0, 1, 2, 3, 4].map((k) => box("chr6", 0.88, 0.03, 0.06, x, y - 0.055, 0.42 + k * 0.12)),
  box("tea6", 0.08, 0.1, 1.06, x - 0.48, y - 0.05, 0), box("tea6", 0.08, 0.1, 1.06, x + 0.48, y - 0.05, 0), box("tea6", 1.04, 0.1, 0.08, x, y - 0.05, 1.0),
  ...[0, 1, 2, 3, 4, 5].map((k) => box(k % 2 ? "shell6C" : "och6", 0.2, 0.17, 0.08, x - 0.5 + k * 0.2, y - 0.085, 1.12)),
  box("slab6C", 1.1, 0.16, 0.12, x, y - 0.08, 0),
];

// ---------- mill ----------
/** A panel of azure with its frame on a wall drawn to the north at y, centred on x, its ear of wheat: the sign of the mill. */
const earSign = (x: number, y: number): Primitive[] => {
  const Y = y - 0.035, E = y - 0.075, out: Primitive[] = [
    box("azu6", 1.1, 0.07, 2.3, x, Y, 1.5), box("shell6C", 1.22, 0.09, 0.06, x, Y, 3.8), box("shell6C", 1.22, 0.09, 0.06, x, Y, 1.44),
    box("shell6C", 0.06, 0.09, 2.36, x - 0.58, Y, 1.44), box("shell6C", 0.06, 0.09, 2.36, x + 0.58, Y, 1.44), rod([x, E, 1.6], [x, E, 3.0], 0.035, 0.03, "och6", 6),
  ];
  for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) out.push(rock(i % 2 ? "och6" : "amb6", x + sd * 0.14, E, 1.77 + i * 0.238, 0.18, 0.035, 0.24, () => 0.5, 0, 0));
  out.push(rock("amb6", x, E, 3.0, 0.14, 0.035, 0.24, () => 0.5, 0, 0));
  return out;
};
/** A sack of flour on the ground: a bag of ivory, its neck tied in copper, a band of azure round it. */
const sack = (x: number, y: number, z: number): Primitive[] => [cyl("ivory", 0.19, 0.34, x, y, z, 12, 0.15), cyl("ivory", 0.05, 0.05, x, y, z + 0.34, 8), cyl("cop6", 0.065, 0.025, x, y, z + 0.37, 8), cyl("ivory", 0.06, 0.06, x, y, z + 0.39, 8, 0.1), cyl("azu6", 0.184, 0.08, x, y, z + 0.13, 12, 0.17)];
/** The millstone on its bed (0.5 round), its runner rolling on it, a hub of copper, eight spokes of steel. */
function millstone(x: number, y: number): Primitive[] {
  const out: Primitive[] = [cyl("shell6B", 0.5, 0.11, x, y, 0, 18), cyl("glow6", 0.47, 0.02, x, y, 0.11, 18), cyl("steel5C", 0.44, 0.12, x, y, 0.13, 16), cyl("cem", 0.39, 0.02, x, y, 0.25, 16), rod([x, y, 0.25], [x, y, 0.65], 0.04, 0.03, "cop6", 8), cyl("cop6B", 0.054, 0.054, x, y, 0.65, 10)];
  out.push(rod([x + 0.18, y - 0.07, 0.51], [x + 0.29, y - 0.11, 0.51], 0.26, 0.26, "steel5B", 16), rod([x + 0.29, y - 0.11, 0.51], [x + 0.31, y - 0.12, 0.51], 0.11, 0.11, "cop6", 10));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; out.push(beam("steel5", [x + Math.cos(a) * 0.084, y + Math.sin(a) * 0.084, 0.27], [x + Math.cos(a) * 0.378, y + Math.sin(a) * 0.378, 0.27], 0.015)); }
  return out;
}
function mill(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.92, 1.92, -1.92, 1.92], 0.7)];
  // the mill: a works of three floors, its door and its dock to the north, its west wall blank behind the great wheel
  out.push(...works6({ x: 0.4, y: 0.425, w: 2.7, d: 2.55, floors: [1.4, 1.3, 1.25], bands: ["cor6", "tea6"], doors: [[0, 0.7]], docks: [[0, -0.65]], blank: [[0, -0.62, 0.62, 1.5, 3.85], [3, -1.3, 1.4, 0, 2.7], [1, -0.75, 0.55, 1.45, 3.85], [2, -0.7, 0.7, 0, 1.35]] }));
  // the backs: a loading door to the south; to the east the sign of the mill, a copper pipe climbing beside it to the roof
  out.push(...moved([...turned(earSign(-0.1, -1.35), Q), ...turned(loadingDoor(0, -1.275), 2 * Q)], 0.4, 0.425));
  out.push(rod([1.81, 1.3, 0], [1.81, 1.3, 4.34], 0.06, 0.06, "cop6", 8), rod([1.81, 1.3, 4.34], [1.5, 1.3, 4.34], 0.06, 0.06, "cop6", 8), ...[0.5, 1.6, 2.7, 3.8].map((z) => cyl("cop6B", 0.075, 0.07, 1.81, 1.3, z, 8)));
  // the roof: a parapet of coral, a stair house and two turrets round the hopper, pipes to it, vents and skylights
  out.push(...parapet(-0.95, 1.75, -0.85, 1.7, 4.09, "cor6"), ...stair(-0.55, -0.45, 4.11, "cor6"), ...turret(-0.55, 1.3, 4.11, 0.28, 0.62, "tea6"), ...turret(1.42, -0.52, 4.11, 0.22, 0.45, "tea6"));
  out.push(rod([1.5, 1.3, 4.34], [1.5, 0.5, 4.34], 0.09, 0.09, "cop6", 10), rod([1.5, 0.5, 4.34], [0.8, 0.5, 4.34], 0.09, 0.09, "cop6", 10), rod([-0.2, 1.45, 4.3], [1.0, 1.45, 4.3], 0.1, 0.1, "cop6", 10), rod([-0.2, 1.45, 4.3], [-0.2, 0.9, 4.3], 0.1, 0.1, "cop6", 10));
  out.push(...roofThings(4.11, [[1.42, 1.42], [-0.7, 0.05], [0.0, -0.62]], [[-0.62, 0.6, 0.3, 0.6], [0.65, -0.6, 0.6, 0.28]]));
  // the grain hopper on the roof: a funnel of coral from a neck of 0.35 to a mouth of 1.05, straight up, a heap of golden grain in it
  const [hx, hy] = [0.55, 0.5];
  out.push(cyl("chr6", 0.4, 0.05, hx, hy, 4.0, 14), ...spun([[0.35, 4.05], [0.5, 4.2], [0.75, 4.45], [0.95, 4.65], [1.05, 4.85], [1.05, 5.45]], 14, (i) => (i % 4 === 0 ? "cor6B" : "cor6"), hx, hy));
  out.push(cyl("shell6C", 0.93, 0.06, hx, hy, 4.6, 14), cyl("shell6C", 1.08, 0.06, hx, hy, 4.85, 14), cyl("shell6C", 1.08, 0.06, hx, hy, 5.15, 14), cyl("chr6", 1.1, 0.07, hx, hy, 5.38, 14));
  [[0, 0, 5.3, 0.5], [0.4, 0.1, 5.2, 0.42], [-0.35, 0.2, 5.22, 0.42], [0.1, -0.35, 5.2, 0.42], [-0.15, 0.1, 5.4, 0.34]].forEach(([dx, dy, z, r], i) => out.push(rock(i % 2 ? "och6" : "amb6", hx + dx, hy + dy, z, r, r, r * 0.8, rng, 0.15, 1)));
  // four legs of copper from the roof to the shoulder of the funnel
  for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2; out.push(rod([hx + Math.cos(a), hy + Math.sin(a), 4.05], [hx + Math.cos(a) * 0.95, hy + Math.sin(a) * 0.95, 4.65], 0.05, 0.05, "cop6", 6)); }
  // the great steam wheel on the west wall, its axle along x: a rim of azure, eight spokes, a copper hub, bearings on the wall, a steam pipe up to the roof
  const [wx, wy, wz] = [-1.3, 0.35, 1.45];
  out.push(...flywheel([wx, wy, wz], 1.3, 0.3, "x", "azu6", "shell6C", 8), ...drum([wx, wy, wz], 0.4, 0.26, "x", "cop6", "cop6B", "cop6D", 2));
  out.push(rod([wx + 0.2, wy, wz], [-0.95, wy, wz], 0.1, 0.1, "chr6", 8), box("nav6", 0.18, 0.36, 0.36, -1.04, wy, wz));
  out.push(rod([-1.02, wy, 1.4], [-1.02, wy, 4.05], 0.07, 0.07, "cop6", 8), cyl("cop6B", 0.09, 0.05, -1.02, wy, 4.0, 8));
  // the giant ear of wheat, flat against the north wall over floors two and three, its drawing scaled 1.4, on a panel of azure with a frame
  const [ex, ey, ear] = [0.4, -0.895, -0.935];
  out.push(box("azu6", 1.1, 0.05, 2.3, ex, ey, 1.5), box("shell6C", 1.22, 0.06, 0.06, ex, ey, 3.8), box("shell6C", 1.22, 0.06, 0.06, ex, ey, 1.44), box("shell6C", 0.06, 0.06, 2.36, ex - 0.58, ey, 1.44), box("shell6C", 0.06, 0.06, 2.36, ex + 0.58, ey, 1.44));
  out.push(rod([ex, ear, 1.6], [ex, ear, 3.0], 0.056, 0.049, "och6", 6));
  for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) out.push(rock(i % 2 ? "och6" : "amb6", ex + sd * 0.14, ear, 1.77 + i * 0.238, 0.18, 0.05, 0.24, () => 0.5, 0, 0));
  out.push(rock("amb6", ex, ear, 3.0, 0.14, 0.05, 0.24, () => 0.5, 0, 0));
  // in front, north-west: the millstone on its bed, and four sacks of flour by the dock
  out.push(...millstone(-1.45, -1.25));
  for (const [x, y, z] of [[-0.75, -1.42, 0.03], [-0.36, -1.46, 0.03], [0.05, -1.32, 0.03], [-0.55, -1.44, 0.37]] as const) out.push(...sack(x, y, z));
  return out;
}

// ---------- cannery ----------
/** A giant tin: its chrome body, a red label, the lid tipped open at the back, vegetables in it scaled to the radius. */
export function bigCan(x: number, y: number, z: number, r: number, h: number): Primitive[] {
  const out: Primitive[] = [cyl("chr6", r, h, x, y, z, 20), cyl("red6", r + 0.018, h * 0.56, x, y, z + h * 0.22, 20), cyl("shell6C", r + 0.026, h * 0.2, x, y, z + h * 0.4, 20), cyl("gre6", r + 0.034, h * 0.07, x, y, z + h * 0.465, 20)];
  for (const t of [0, 0.1, 0.87, 0.97]) out.push(cyl("chr6B", r + 0.04, 0.035, x, y, z + h * t, 20));
  out.push(cyl("cor6B", r - 0.05, 0.015, x, y, z + h, 20));
  for (let i = 0; i < 9; i++) { const a = i * 2.4, d = r * 0.68 * Math.sqrt((i + 0.5) / 9); out.push(rock(["gre6", "och6", "cor6"][i % 3], x + Math.cos(a) * d, y + Math.sin(a) * d, z + h + 0.03, r * 0.155, r * 0.155, r * 0.12, () => 0.5, 0, 0)); }
  // the lid: a disc hinged on the back rim, tipped steeply (0.25 out, 0.95 up per unit), its top under 5.8 and its edge at y 1.44
  const lid = (k: number, dy: number): Vec3[] => Array.from({ length: 14 }, (_, i): Vec3 => { const a = (i / 14) * TAU, u = (1 + Math.sin(a)) * r * k; return [x + Math.cos(a) * r * k, y + r - 0.06 + u * 0.25 + dy, z + h - 0.04 + u * 0.95]; });
  // a hinge tab joins the back rim to the lid
  out.push(box("chr6B", 0.24, 0.1, 0.1, x, y + r - 0.03, z + h - 0.08));
  return [...out, ...leaf("chr6", lid(1, 0), 0.035), ...leaf("chr6B", lid(0.68, -0.045), 0.012)];
}
/** A tin: chrome with its red label and rims. */
export const tin = (x: number, y: number, z: number, r: number): Primitive[] => [cyl("chr6", r, r * 1.9, x, y, z, 9), cyl("red6", r * 1.07, r, x, y, z + r * 0.45, 9), cyl("shell6C", r * 0.75, 0.01, x, y, z + r * 1.9, 9)];
/** The cannery: a works of three floors, and in front of its north side a giant tin standing out of it; a belt from a hatch on the tin's
 * north-west flank down along the front to a pyramid of tins, and a crate; behind the tin a low house with two crates stacked by it;
 * sheds over the west of the roof and a short stack at the back. */
function cannery(): Primitive[] {
  const out: Primitive[] = [...apron([-1.92, 1.92, -1.42, 1.42], 0.6)];
  out.push(...works6({ x: -0.5, y: 0.285, w: 2.3, d: 2.07, floors: [1.3, 1.15, 1.15], bands: ["gre6", "tea6"], doors: [[0, -0.6]], docks: [[3, 0]] }));
  // the giant tin, its centre at (1.05, -0.5)
  const [tx, ty] = [1.05, -0.5];
  out.push(...bigCan(tx, ty, 0.05, 0.8, 4.15));
  // the hatch on its north-west flank: a frame of ivory round a dark opening, turned to the tin's surface
  const phi = (-3 * Math.PI) / 4, hx = tx + 0.8 * Math.cos(phi), hy = ty + 0.8 * Math.sin(phi);
  out.push(box("tea6", 0.36, 0.06, 0.36, hx, hy, 1.12, phi - Q), box("nav6", 0.26, 0.08, 0.26, hx, hy, 1.17, phi - Q));
  // the belt: a band of dark enamel with chrome edges, from the hatch along the front down to the pyramid of tins
  const A: Vec3 = [hx, hy, 1.3], B: Vec3 = [-0.3, -1.3, 0.55];
  const dx = B[0] - A[0], dy = B[1] - A[1], dl = Math.hypot(dx, dy), edge = (s: number, z: number): Vec3 => [(s * -dy / dl) * 0.11, (s * dx / dl) * 0.11, z];
  out.push(beam("nav6", A, B, 0.2));
  for (const s of [-1, 1]) out.push(beam("chr6", [A[0] + edge(s, 0.1)[0], A[1] + edge(s, 0.1)[1], A[2] + 0.1], [B[0] + edge(s, 0.1)[0], B[1] + edge(s, 0.1)[1], B[2] + 0.1], 0.03));
  for (const t of [0.45, 0.9]) { const x = A[0] + dx * t, y = A[1] + dy * t, zc = A[2] + (B[2] - A[2]) * t; out.push(rod([x, y, 0], [x, y, zc - 0.1], 0.03, 0.03, "nav6", 6)); }
  // six tins riding on the belt
  for (let i = 0; i < 6; i++) { const t = 0.2 + 0.12 * i, zc = A[2] + (B[2] - A[2]) * t; out.push(...tin(A[0] + dx * t, A[1] + dy * t, zc + 0.1, 0.1)); }
  // the small pyramid of tins at the foot of the belt (3, 2, 1), and one crate
  for (const [x, z] of [[-0.47, 0], [-0.3, 0], [-0.13, 0], [-0.385, 0.17], [-0.215, 0.17], [-0.3, 0.34]] as const) out.push(...tin(x, -1.335, z, 0.085));
  out.push(...crate(-0.8, -1.2, 0, 0.3));
  // behind the tin, at the south-east: a low flat house, and two crates stacked by it, so that the back is not empty
  out.push(...works6({ x: 1.35, y: 0.7, w: 1.1, d: 0.75, floors: [1.3], bands: ["gre6"] }), ...crate(1.6, 1.24, 0, 0.3), ...crate(1.6, 1.24, 0.24, 0.3));
  // sheds over the west two thirds of the roof, a short stack of red and ivory at the back
  out.push(...sheds(-1.6, -0.15, -0.6, 1.2, 3.76, 3));
  out.push(...[0, 1, 2, 3].map((i) => cyl(i % 2 ? "shell6C" : "red6", 0.17, 0.22, 0.2, 1.0, 3.76 + i * 0.22, 12)), cyl("chr6", 0.18, 0.04, 0.2, 1.0, 4.64, 12));
  return out;
}

// ---------- sleeper yard ----------
/** Two rails of chrome from x0 to x1 along x at y, on sleepers of wood, one every 0.24. */
const track = (x0: number, x1: number, y: number): Primitive[] => {
  const n = Math.max(1, Math.floor((x1 - x0) / 0.24)), l = x1 - x0, xc = (x0 + x1) / 2;
  return [...Array.from({ length: n }, (_, i) => box("wood6B", 0.12, 0.6, 0.05, x0 + ((i + 0.5) * l) / n, y, 0.025)), ...[-0.25, 0.25].map((d) => box("chr6B", l, 0.05, 0.06, xc, y + d, 0.075))];
};
/** A layer of sleepers, lying along x or y. */
const sleepers = (x: number, y: number, z: number, n: number, along: "x" | "y", l = 0.66): Primitive[] => Array.from({ length: n }, (_, i) => {
  const o = (i - (n - 1) / 2) * 0.14, [a, b] = along === "x" ? [x, y + o] : [x + o, y], size = (m: number, t: number): [number, number] => along === "x" ? [m, t] : [t, m];
  return [box(i % 2 ? "wood6" : "cop6C", ...size(l, 0.12), 0.09, a, b, z), box("wood6B", ...size(l + 0.02, 0.05), 0.05, a, b, z + 0.02)];
}).flat();
/** A bundle of sleepers along y, three layers of three, their ends pale: its middle at x, y, its lowest foot at z. */
const bundle = (x: number, y: number, z: number): Primitive[] => {
  const out: Primitive[] = [];
  for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) {
    const sx = x + (i - 1) * 0.2, sz = z + k * 0.15;
    out.push(box("wood6", 0.12, 0.8, 0.09, sx, y, sz), box("shell6C", 0.13, 0.03, 0.095, sx, y - 0.4, sz), box("shell6C", 0.13, 0.03, 0.095, sx, y + 0.4, sz));
  }
  return out;
};
/** The sleeper works: a shed of two floors whose frame is its gantry, three yellow portals carrying a vault of copper and glass, runway
 * beams at the eaves, a hoist beam over the ridge with its bundle of sleepers at the front, the tarring cylinder in the front gable. */
function sleeper(): Primitive[] {
  const out: Primitive[] = [...apron([-1.92, 1.92, -1.42, 1.42], 0.55)];
  // the shed of two floors, its door and its dock to the north, each in a bay of its own
  out.push(...works6({ x: 0.4, y: 0, w: 2.7, d: 1.9, floors: [1.35, 1.15], bands: ["och6", "tea6"], doors: [[0, 0.65]], docks: [[0, -0.63]], blank: [[3, -0.8, 0.8, 0, 4]] }));
  // the vault of copper and glass along x, a fan of glass at both ends
  out.push(...vault({ half: 0.95, z: 2.5, rise: 1.15, b0: -0.95, b1: 1.75, axis: "x", role: "cop6C", rib: "cop6" }));
  out.push(...turned(fan(0.95, 2.5, 1.15, -1.03), 3 * Q), ...turned(fan(0.95, 2.5, 1.15, -1.83), Q));
  // three portal frames: legs on their feet against the walls, their arches the ribs of the roof
  for (const gx of [-0.86, 0.42, 1.68]) {
    for (const gy of [-1.07, 1.07]) out.push(box("och6", 0.2, 0.22, 2.5, gx, gy, 0), box("nav6", 0.28, 0.3, 0.16, gx, gy, 0));
    out.push(drawn("och6", curve(1.18, 2.46, 1.29, 12), "x", gx - 0.1, gx + 0.1));
  }
  // the runway beams along the eaves, a lintel across each gable
  for (const ry of [-1.21, 1.21]) out.push(box("och6B", 2.84, 0.1, 0.16, 0.41, ry, 2.36), box("chr6B", 2.84, 0.05, 0.04, 0.41, ry, 2.52));
  out.push(box("cop6", 0.08, 1.9, 0.09, -0.97, 0, 1.82));
  for (const gx of [-0.99, 1.79]) out.push(box("och6", 0.1, 2.3, 0.16, gx, 0, 2.36));
  // the hoist beam over the ridge, out over the front; its trolley, cables and bundle of sleepers
  out.push(box("och6B", 3.66, 0.18, 0.16, -0.07, 0, 3.74), box("chr6B", 3.66, 0.07, 0.04, -0.07, 0, 3.9));
  out.push(box("och6", 0.42, 0.6, 0.22, -1.57, 0, 3.52), box("glass6", 0.3, 0.34, 0.24, -1.57, 0, 3.28), box("nav6", 0.34, 0.38, 0.04, -1.57, 0, 3.26));
  for (const cx of [-1.73, -1.41]) for (const cy of [-0.34, 0.34]) out.push(rod([cx, cy, 3.52], [cx, cy, 2.55], 0.018, 0.018, "nav6", 4));
  out.push(...bundle(-1.57, 0, 2.12), box("och6B", 0.66, 0.07, 0.09, -1.57, -0.34, 2.52), box("och6B", 0.66, 0.07, 0.09, -1.57, 0.34, 2.52));
  // the tarring cylinder set in the middle of the front gable, its round door out in front, a track to the edge, a wagon of sleepers
  out.push(...drum([-0.9, 0, 1.0], 1.0, 0.72, "x", "nav6B", "chr6", "nav6", 2), ...flywheel([-1.42, 0, 1.0], 0.72, 0.06, "x", "cop6", "chr6", 8), ...flywheel([-1.46, 0, 1.0], 0.5, 0.04, "x", "chr6", "cop6", 6), ...drum([-1.47, 0, 1.0], 0.1, 0.12, "x", "azu6", "azu6B", "azu6B", 2));
  out.push(...track(-1.92, -1.4, 0), box("cop6", 0.42, 0.56, 0.06, -1.66, 0, 0.14));
  out.push(...sleepers(-1.66, 0, 0.2, 3, "y", 0.5), ...sleepers(-1.66, 0, 0.29, 3, "y", 0.5), ...sleepers(-1.66, 0, 0.38, 2, "y", 0.5));
  // stacks of sleepers along the south side, between the frames
  for (const [x, n] of [[-0.22, 7], [1.05, 5]] as const) for (let k = 0; k < n; k++) for (const [j, y] of [1.19, 1.34].entries()) {
    const z = k * 0.11;
    out.push(box((k + j) % 2 ? "wood6" : "cop6C", 0.86, 0.12, 0.085, x, y, z), box("shell6C", 0.04, 0.125, 0.088, x - 0.43, y, z), box("shell6C", 0.04, 0.125, 0.088, x + 0.43, y, z));
    for (const e of [-0.26, 0.26]) out.push(box("nav6", 0.07, 0.1, 0.03, x + e, y, z + 0.082));
  }
  return out;
}

// ---------- crystal house ----------
/** A crystal of six faces from its foot to its point. */
const crystal = (role: string, x: number, y: number, z: number, r: number, h: number, dx = 0, dy = 0): Primitive[] => {
  const m: Vec3 = [x + dx * 0.72, y + dy * 0.72, z + h * 0.72];
  return [rod([x, y, z], m, r * 0.82, r, role, 6), rod(m, [x + dx, y + dy, z + h], r, 0.012, `${role}^0.25`, 6)];
};
function crystals(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.42, 1.42, -1.42, 1.42], 0.8)], R = 1.16, Z = 0.34, H = 2.5;
  out.push(cyl("shell6B", R + 0.1, 0.22, 0, 0, 0, 20), cyl("brass5", R + 0.13, 0.08, 0, 0, 0.2, 20), cyl("soil6", R - 0.05, 0.05, 0, 0, 0.26, 20), cyl("glow6", 0.7, 0.04, 0, 0, 0.3, 18), cyl("slab6D", 0.64, 0.07, 0, 0, 0.3, 18));
  // the great crystals
  out.push(...crystal("tea6", 0.02, 0.06, Z, 0.27, 1.42), ...crystal("azu6", 0.38, -0.1, Z, 0.19, 1.05, 0.22, -0.06), ...crystal("ind6C", -0.36, 0.08, Z, 0.18, 0.98, -0.24, 0.04), ...crystal("glass6C", -0.12, -0.34, Z, 0.15, 0.72, -0.1, -0.2), ...crystal("azu6", 0.14, 0.45, Z, 0.17, 1.12, 0.06, 0.2), ...crystal("tea6", 0.34, -0.42, Z, 0.11, 0.55, 0.16, -0.16), ...crystal("ind6C", -0.46, -0.36, Z, 0.1, 0.45, -0.16, -0.1), ...crystal("glass6C", 0.5, 0.3, Z, 0.11, 0.66, 0.2, 0.14));
  // the ribs of the dome and its two rings
  const at = (i: number, t: number): Vec3 => { const a = (i / 10) * TAU + 0.16; return [Math.cos(a) * R * Math.cos(t * 1.5708), Math.sin(a) * R * Math.cos(t * 1.5708), 0.28 + H * Math.sin(t * 1.5708)]; };
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 7; j++) out.push(beam("chr6", at(i, (j / 7) * 0.9), at(i, ((j + 1) / 7) * 0.9), 0.045));
    for (const t of [0.3, 0.64, 0.9]) out.push(beam(t > 0.8 ? "brass5" : "chr6B", at(i, t), at(i + 1, t), t > 0.8 ? 0.06 : 0.03));
    // low panes at the back only, a high one here and there
    const a = (i / 10) * TAU + 0.47;
    if (Math.sin(a) + Math.cos(a) > -0.2) out.push(...leaf(i % 2 ? "glass6" : "glass6C", [at(i, 0), at(i + 1, 0), at(i + 1, 0.3), at(i, 0.3)], 0.012));
    if (i === 1 || i === 3) out.push(...leaf("glass6C", [at(i, 0.64), at(i + 1, 0.64), at(i + 1, 0.9), at(i, 0.9)], 0.012));
  }
  out.push(...dome(0, 0, 0.28 + H * 0.988, R * Math.cos(1.4137), 0.14, ["glass6C", "glass6"], "brass5", 10));
  // the small round porch
  out.push(slab("shell6C", disc(0.29, 0, -1.19), 0.5, 0.56), slab("tea6", disc(0.32, 0, -1.19), 0.54, 0.58), ...[-0.23, 0.23].map((x) => rod([x, -1.3, 0], [x, -1.3, 0.51], 0.03, 0.03, "brass5", 8)), ...portal(0, -1.23, 0.24, 0.34, "brass5"), rock("glow6", 0, -1.19, 0.63, 0.06, 0.06, 0.06, rng, 0, 1));
  for (const [x, y] of [[-1.2, -0.7], [-1.3, -0.42], [1.15, -0.95]] as const) out.push(cyl("shell6B", 0.11, 0.12, x, y, 0, 9), ...crystal(x > 0 ? "tea6" : "azu6", x, y, 0.1, 0.07, 0.34));
  return out;
}

// ---------- ink ----------
/** A small bottle of ink with its cork. */
const bottle = (x: number, y: number, k: number, role = "ind6"): Primitive[] => [cyl(role, 0.13 * k, 0.2 * k, x, y, 0.02, 10), cyl(role, 0.13 * k, 0.06 * k, x, y, 0.02 + 0.2 * k, 10, 0.05 * k), cyl("shell6C", 0.135 * k, 0.07 * k, x, y, 0.02 + 0.06 * k, 10), cyl("chr6", 0.055 * k, 0.07 * k, x, y, 0.02 + 0.26 * k, 8), cyl("wood6B", 0.045 * k, 0.05 * k, x, y, 0.02 + 0.33 * k, 8)];
function ink(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.42, 1.42, -1.42, 1.42], 0.7)];
  // the house: a bottle of indigo glass, its label all round with windows
  out.push(cyl("shell6B", 0.99, 0.16, 0, 0.1, 0, 22));
  out.push(...spun([[0.86, 0.14], [0.94, 0.28], [0.94, 1.08], [0.86, 1.26], [0.64, 1.42], [0.42, 1.5], [0.36, 1.56]], 20, (i, k) => (i + k) % 5 === 0 ? "ind6C" : i % 2 ? "ind6" : "ind6B", 0, 0.1));
  out.push(cyl("shell6C", 0.965, 0.52, 0, 0.1, 0.42, 20), cyl("cop6", 0.975, 0.045, 0, 0.1, 0.4, 20), cyl("cop6", 0.975, 0.045, 0, 0.1, 0.92, 20), cyl("glow6", 0.96, 0.035, 0, 0.1, 1.05, 20));
  for (let i = 0; i < 20; i++) { const a = ((i + 0.5) / 20) * TAU, c = Math.cos(a) * 0.958, s = Math.sin(a) * 0.958; if (i < 13 || i > 16) out.push(box("chr6", 0.025, 0.21, 0.34, c, 0.1 + s, 0.51, a), box(i % 3 ? "glass6B" : "lit6", 0.035, 0.16, 0.3, c, 0.1 + s, 0.53, a)); }
  out.push(...portal(0, -0.92, 0.42, 0.72));
  // the collar, the neck open on the ink
  out.push(cyl("shell6C", 0.48, 0.14, 0, 0.1, 1.54, 18), cyl("ind6", 0.36, 0.22, 0, 0.1, 1.68, 18), cyl("shell6C", 0.45, 0.1, 0, 0.1, 1.9, 18), cyl("ind6B", 0.37, 0.012, 0, 0.1, 2, 18), cyl("nav6", 0.24, 0.012, 0, 0.1, 2.008, 14));
  // the giant quill, slanted out of the ink, its broad vane to the front
  const q = (u: number, v: number): Vec3 => { const s = u * 0.62 + v * 0.707, up = u * 0.79 - v * 0.55; return [s * 0.9, 0.1 - s * 0.5, 1.98 + up * 0.95]; };
  out.push(rod(q(-0.05, 0), q(0.5, 0), 0.075, 0.05, "cop6", 8), rod(q(0.5, 0), q(1.5, 0), 0.035, 0.012, "cop6D", 6));
  const edge: [number, number][] = [[0.42, 0.06], [0.62, 0.27], [0.9, 0.35], [1.18, 0.31], [1.42, 0.19], [1.62, 0.01]];
  for (let i = 0; i + 1 < edge.length; i++) for (const k of [1, -0.8]) {
    const [u0, v0] = edge[i], [u1, v1] = edge[i + 1];
    out.push(...leaf(k > 0 ? "ice6" : "ice6B", [q(u0, 0), q(u0, v0 * k), q(u1, v1 * k), q(u1, 0)]));
  }
  out.push(rock("ind6", 0.32, -0.05, 2.06, 0.06, 0.06, 0.09, rng, 0, 1));
  // bottles and pots at the front, a tube of ink going round
  out.push(...bottle(-1.12, -0.55, 1.15), ...bottle(-1.17, -0.92, 0.9, "azu6"), ...bottle(-0.86, -1.14, 1), ...bottle(0.72, -1.1, 0.85, "azu6"), ...bottle(1.0, -0.9, 1.25));
  for (const [x, y] of [[-0.5, -1.2], [1.2, -0.5]] as const) out.push(cyl("cop6", 0.14, 0.15, x, y, 0, 10, 0.17), cyl("nav6", 0.14, 0.012, x, y, 0.15, 10));
  out.push(rod([0.9, 0.35, 0.3], [1.22, 0.55, 0.3], 0.06, 0.06, "cop6", 8), ...drum([1.2, 0.6, 0.45], 0.45, 0.19, "y", "chr6", "cop6", "chr6B", 3), box("shell6B", 0.3, 0.4, 0.28, 1.2, 0.6, 0), ...lamp(-1.1, 0.75, 1.15, 0.2));
  return out;
}

export const CRAFTS6_APART: Record<string, Model> = { mill6: one(4, 4, mill), cannery6: one(4, 3, cannery), sleeper6: one(4, 3, sleeper), crystal6: one(3, 3, crystals), ink6: one(3, 3, ink) };
