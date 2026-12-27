/**
 * Works of age 6 that rise high: the silos, a block of two floors with three great silos on its roof and a stouter one as its
 * north-west corner, and a cooling works: a power hall with its hyperboloid tower standing on the roof. Pure.
 */
import { loadingDoor, parapet, roofThings, stair, turret } from "./crafts6Apart.ts";
import { apron, beam, box, cable, cyl, dome, insulator, moved, one, Q, ribbon, rod, type Model, type Primitive, type Rng, rock, spun, TAU, turned, type Vec3, works6 } from "./electricTools.ts";

/** A tall silo of ivory: a foot, bands of enamel, small windows to the front, a cone or a dome on top; `h` high above its foot at z0. */
function silo(x: number, y: number, r: number, h: number, top: "cone" | "dome", z0 = 0): Primitive[] {
  const z = (v: number): number => z0 + v;
  const out: Primitive[] = [cyl("slab6D", r + 0.07, 0.1, x, y, z(0)), cyl("shell6B", r + 0.03, 0.22, x, y, z(0.1), 16), cyl("shell6", r, h - 0.32, x, y, z(0.32), 16)];
  const bands = ["och6", "tea6", "cor6"];
  for (let v = 1.0, i = 0; v < h - 0.5; v += 0.9, i++) out.push(cyl(bands[i % 3], r + 0.03, 0.12, x, y, z(v), 16));
  for (let v = 0.6; v < h - 1.0; v += 0.9) for (const k of [-0.14, 0.14]) out.push(box("glass6B", 0.12, 0.04, 0.3, x + k, y - r - 0.01, z(v)));
  // a walkway ring under the top
  out.push(cyl("chr6", r + 0.1, 0.03, x, y, z(h - 0.9), 16));
  if (top === "dome") return [...out, ...dome(x, y, z(h - 0.02), r, r * 0.7, ["glass6", "glass6C"], "cop6", 10)];
  return [...out, cyl("tea6", r + 0.03, 0.4, x, y, z(h - 0.04), 16, 0.08), cyl("chr6", 0.09, 0.05, x, y, z(h + 0.36), 8)];
}
/** The block of silos: a works of two floors; three great silos on its roof in a row at the back, a stouter silo as its north-west corner;
 * a lift of glass at the north-east of the roof, a glass gallery at z 3.9 to the silos; a chrome chute from the corner silo down to a cart
 * of golden grain in front of the corner. */
function silos(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.92, 1.92, -1.42, 1.42], 0.6)];
  // the works: door and dock to the north; the north-west corner and the west wall behind the corner silo are blank
  out.push(...works6({ x: 0, y: 0.2, w: 3.6, d: 2.2, floors: [1.35, 1.2], bands: ["och6", "tea6"], doors: [[0, 0.1]], docks: [[0, 1.15]], blank: [[0, -1.85, -0.45, 0, 2.6], [3, 0.6, 1.2, 0, 2.6]] }));
  // three great silos on the roof in a row at the back, from the roof to 4.7: a cone, a dome, a cone
  out.push(...silo(-1.2, 0.65, 0.58, 2.15, "cone", 2.55), ...silo(0, 0.65, 0.58, 2.15, "dome", 2.55), ...silo(1.2, 0.65, 0.58, 2.15, "cone", 2.55));
  // the stouter silo that is the north-west corner of the block: from the ground to 3.7, a cone on top
  out.push(...silo(-1.15, -0.7, 0.68, 3.7, "cone"));
  // the lift: a tower of glass, two floors from 2.55 to 4.3, copper corners, a cap of teal
  const [lx, ly] = [1.25, -0.4];
  for (let f = 0; f < 2; f++) out.push(box(f % 2 ? "glass6B" : "glass6", 0.8, 0.8, 0.875, lx, ly, 2.55 + f * 0.875));
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(box("cop6", 0.08, 0.08, 1.75, lx + a * 0.36, ly + b * 0.36, 2.55));
  // chrome bars on each of the four sides, a few lit panes among them, a band of shell at the middle where the two floors meet
  for (let s = 0; s < 4; s++) out.push(...moved(turned(ribbon(-0.3, 0.3, -0.43, 2.6, 1.65, 0.2, 0.34, s + 2), s * Q), lx, ly));
  out.push(box("shell6C", 0.84, 0.84, 0.06, lx, ly, 3.395));
  out.push(box("tea6", 0.9, 0.9, 0.1, lx, ly, 4.3));
  // the glass gallery at z 3.9, from the lift to the silos, its rail of chrome above
  out.push(beam("glass6", [lx, 0, 3.9], [-1.2, 0, 3.9], 0.16), beam("chr6", [lx, 0, 4.0], [-1.2, 0, 4.0], 0.035));
  // the chute from the corner silo to the cart, the cart in front of the corner, inside the footprint
  const P0: Vec3 = [-0.81, -1.29, 1.4], P1: Vec3 = [-0.3, -1.25, 0.62];
  out.push(rod(P0, P1, 0.09, 0.09, "chr6", 8), cyl("chr6B", 0.13, 0.06, P1[0], P1[1], P1[2], 10));
  out.push(box("cop6B", 0.4, 0.3, 0.3, -0.3, -1.25, 0));
  [[-0.36, -1.3, 0.36, 0.13], [-0.2, -1.22, 0.38, 0.12], [-0.27, -1.18, 0.42, 0.12], [-0.33, -1.2, 0.44, 0.11]].forEach(([x, y, z, r], i) => out.push(rock(i % 2 ? "amb6" : "och6", x, y, z, r, r, r * 0.8, rng, 0.1, 1)));
  return out;
}

/** A sign on a north wall at y -1.7, centred on x: a blue panel 1.0 wide and 1.7 high from z 0.6, a frame of ivory, a big amber bolt. */
const sign = (x: number): Primitive[] => {
  const Y = -1.7, z = 1.45, out: Primitive[] = [
    box("shell6C", 1.12, 0.05, 0.06, x, Y - 0.025, 2.3), box("shell6C", 1.12, 0.05, 0.06, x, Y - 0.025, 0.54),
    box("shell6C", 0.06, 0.05, 1.7, x - 0.53, Y - 0.025, 0.6), box("shell6C", 0.06, 0.05, 1.7, x + 0.53, Y - 0.025, 0.6),
    box("azu6", 1.0, 0.07, 1.7, x, Y - 0.035, 0.6),
  ];
  const bolt: [number, number][] = [[0.14, 0.62], [-0.16, 0.06], [0.06, 0.06], [-0.14, -0.62]];
  for (let i = 0; i + 1 < bolt.length; i++) out.push(beam("amb6", [x + bolt[i][0], Y - 0.075, z + bolt[i][1]], [x + bolt[i + 1][0], Y - 0.075, z + bolt[i + 1][1]], 0.16));
  return out;
};
/** The cooling works: a power hall, and standing on its roof the hyperboloid tower, a glow at its foot, its mouth open; signs on
 * the north and west walls; on the roof three insulators joined by cables, and a copper pipe from the tower down the west wall. */
function cool(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.92, 1.92, -1.92, 1.92], 0.6)];
  out.push(...works6({ w: 3.4, d: 3.4, floors: [1.35, 1.25], doors: [[0, 0.9]], docks: [[3, 1.1]], blank: [[0, -1.12, -0.08, 0.5, 2.4], [3, -0.92, 0.12, 0.5, 2.4], [1, -0.92, 0.12, 0.5, 2.4], [2, -0.8, 0.8, 0, 1.35]] }));
  // the backs: a third sign to the east; to the south a loading door, a copper pipe climbing the wall to the roof
  out.push(...turned(sign(-0.4), Q), ...turned(loadingDoor(0.1, -1.7), 2 * Q));
  out.push(rod([0.95, 1.79, 0], [0.95, 1.79, 2.98], 0.07, 0.07, "cop6", 8), rod([0.95, 1.79, 2.98], [0.95, 1.3, 2.98], 0.07, 0.07, "cop6", 8), ...[0.5, 1.5, 2.4].map((z) => cyl("cop6B", 0.085, 0.07, 0.95, 1.79, z, 8)));
  // the roof round the tower: a parapet of azure, a stair house, turrets at two corners, pipes, vents and skylights
  out.push(...parapet(-1.7, 1.7, -1.7, 1.7, 2.74, "azu6"), ...stair(-1.3, 1.3, 2.76, "azu6"), ...turret(1.32, -1.32, 2.76, 0.28, 0.62, "tea6"), ...turret(1.4, 1.4, 2.76, 0.2, 0.4, "tea6"));
  out.push(rod([-0.95, 1.5, 2.96], [0.95, 1.5, 2.96], 0.09, 0.09, "cop6", 10), rod([1.5, -0.95, 2.96], [1.5, 1.0, 2.96], 0.09, 0.09, "cop6", 10));
  out.push(...roofThings(2.76, [[-0.3, -1.36], [0.05, -1.36], [-1.38, 0.8]], [[0.6, -1.36, 0.5, 0.3], [-1.38, 0.3, 0.3, 0.5]]));
  out.push(...sign(-0.6), ...turned(sign(-0.4), 3 * Q));
  // the tower: its profile from the roof (2.6) to the mouth (5.5), copper ribs, rings, a checker band near the top
  const [tx, ty] = [0.25, 0.25], PROF: [number, number][] = [[1.38, 2.6], [1.18, 3.18], [1.02, 3.76], [0.95, 4.34], [1.0, 4.92], [1.1, 5.5]];
  const R = (z: number): number => { for (let i = 1; i < PROF.length; i++) if (z <= PROF[i][1]) { const [a, za] = PROF[i - 1], [b, zb] = PROF[i]; return a + ((b - a) * (z - za)) / (zb - za); } return 1.1; };
  out.push(...spun(PROF, 24, (i) => (i % 2 ? "shell6" : "shell6B"), tx, ty));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, p = (j: number): Vec3 => [tx + Math.cos(a) * PROF[j][0] * 1.01, ty + Math.sin(a) * PROF[j][0] * 1.01, PROF[j][1]];
    for (let j = 0; j + 1 < PROF.length; j++) out.push(beam("cop6", p(j), p(j + 1), 0.035));
  }
  for (const z of [2.95, 3.9, 4.55, 5.25]) out.push(cyl("cop6", R(z) + 0.05, 0.08, tx, ty, z, 24));
  out.push(...spun([[R(4.85) + 0.03, 4.85], [R(5.05) + 0.03, 5.05]], 24, (i) => (i % 2 ? "cor6" : "shell6C"), tx, ty));
  out.push(cyl("nav6", R(5.5) - 0.06, 0.06, tx, ty, 5.44, 24));
  // a glow ring at its foot, on the roof
  out.push(cyl("glow6", 1.36, 0.05, tx, ty, 2.76, 24));
  // the steam: small heaps of ivory and ice over the mouth, the highest under 6.2
  for (const [x, y, z, r, role] of [[-0.3, -0.1, 5.6, 0.24, "shell6C"], [-0.05, -0.25, 5.65, 0.26, "ice6"], [0.22, -0.08, 5.6, 0.25, "shell6C"], [-0.12, 0.18, 5.7, 0.22, "ice6"], [0.12, 0.05, 5.8, 0.27, "ice6"]] as const) out.push(rock(role, tx + x, ty + y, z, r, r, r * 0.85, rng, 0.1, 1));
  // three insulators at the north-west corner of the roof, joined by cables
  const I: [number, number][] = [[-1.25, -1.2], [-0.8, -1.35], [-1.3, -0.8]], zI = 2.76, k = 1.6;
  for (const [x, y] of I) out.push(...insulator(x, y, zI, k));
  const T = (x: number, y: number): Vec3 => [x, y, zI + 0.37 * k];
  for (let i = 0; i < 3; i++) out.push(...cable(T(I[i][0], I[i][1]), T(I[(i + 1) % 3][0], I[(i + 1) % 3][1]), 0.15));
  // one thick copper pipe from the tower, over the roof edge, down the west wall into the ground
  const P: Vec3[] = [[-0.9, -0.25, 2.85], [-1.85, -0.25, 2.85], [-1.85, -0.25, 0]];
  out.push(rod(P[0], P[1], 0.11, 0.11, "cop6", 10), rod(P[1], P[2], 0.11, 0.11, "cop6", 10), cyl("cop6B", 0.13, 0.05, -1.85, -0.25, 2.825, 10));
  return out;
}

export const CRAFTS6_TOWERS: Record<string, Model> = { silos6: one(4, 3, silos), cool6: one(4, 4, cool) };
