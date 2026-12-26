/**
 * Works of age 6 that stand apart and rise high: silos in two rows with a glass lift between them, and a cooling works with
 * its hyperboloid tower, tanks and a distillation column. Pure.
 */
import { apron, beam, box, cyl, dome, one, rod, type Model, type Primitive, type Rng, rock, spun, TAU, type Vec3 } from "./electricTools.ts";

/** A tall silo of ivory: a foot, bands of enamel, small windows to the front, a cone or a dome on top; `h` high. */
function silo(x: number, y: number, r: number, h: number, top: "cone" | "dome"): Primitive[] {
  const out: Primitive[] = [cyl("slab6D", r + 0.07, 0.1, x, y, 0), cyl("shell6B", r + 0.03, 0.22, x, y, 0.1, 16), cyl("shell6", r, h - 0.32, x, y, 0.32, 16)];
  const bands = ["och6", "tea6", "cor6"];
  for (let z = 1.0, i = 0; z < h - 0.5; z += 0.9, i++) out.push(cyl(bands[i % 3], r + 0.03, 0.12, x, y, z, 16));
  for (let z = 0.6; z < h - 1.0; z += 0.9) for (const k of [-0.14, 0.14]) out.push(box("glass6B", 0.12, 0.04, 0.3, x + k, y - r - 0.01, z));
  // a walkway ring under the top
  out.push(cyl("chr6", r + 0.16, 0.03, x, y, h - 0.9, 16));
  if (top === "dome") return [...out, ...dome(x, y, h - 0.02, r, r * 0.7, ["glass6", "glass6C"], "cop6", 10)];
  return [...out, cyl("tea6", r + 0.03, 0.4, x, y, h - 0.04, 16, 0.08), cyl("chr6", 0.09, 0.05, x, y, h + 0.36, 8)];
}
/** A lift of glass with copper rings and a lamp on its cap; `h` is its top. */
function lift(x: number, y: number): Primitive[] {
  const out: Primitive[] = [cyl("shell6B", 0.3, 0.22, x, y, 0, 14), cyl("glass6", 0.26, 7.7, x, y, 0.22, 12), cyl("lit6", 0.22, 0.3, x, y, 4.2, 12)];
  for (const z of [1.5, 3.0, 4.5, 6.0, 7.5]) out.push(cyl("cop6", 0.29, 0.07, x, y, z, 12));
  out.push(cyl("shell6C", 0.32, 0.14, x, y, 7.92, 12), cyl("glow6", 0.2, 0.08, x, y, 8.06, 10));
  return out;
}
/** A glass bridge between two points, with a rail of chrome above it. */
const link = (a: Vec3, b: Vec3): Primitive[] => [beam("glass6", a, b, 0.16), beam("chr6", [a[0], a[1], a[2] + 0.12], [b[0], b[1], b[2] + 0.12], 0.035)];
function silos(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.92, 1.92, -1.42, 1.42], 0.6)];
  // the back row, taller; the front row, lower
  const B: Vec3[] = [[-1.4, 0.6, 7.5], [-0.45, 0.6, 8], [0.75, 0.6, 6.5]], F: Vec3[] = [[-0.9, -0.45, 5], [0.2, -0.45, 6], [1.45, -0.45, 5.5]];
  out.push(...silo(B[0][0], B[0][1], 0.42, B[0][2], "cone"), ...silo(B[1][0], B[1][1], 0.42, B[1][2], "dome"), ...silo(B[2][0], B[2][1], 0.42, B[2][2], "cone"));
  out.push(...silo(F[0][0], F[0][1], 0.42, F[0][2], "dome"), ...silo(F[1][0], F[1][1], 0.42, F[1][2], "cone"), ...silo(F[2][0], F[2][1], 0.42, F[2][2], "dome"));
  // the glass lift between the two rows, at the right end
  out.push(...lift(1.7, 0.3));
  // bridges linking the walkways at the tops of the silos and of the lift
  const top = (s: Vec3): Vec3 => [s[0], s[1], s[2] - 0.9], lf: Vec3 = [1.7, 0.3, 5.6];
  out.push(...link(top(B[0]), top(B[1])), ...link(top(B[1]), top(B[2])), ...link(top(B[2]), lf), ...link(top(F[0]), top(F[1])), ...link(top(F[1]), top(F[2])));
  // the inclined conveyor: a glass tube of 0.25 across, from the ground at the front up to the top of the front silo, with ribs of chrome
  const A: Vec3 = [-1.9, -1.3, 0.05], C: Vec3 = [-0.9, -0.45, 4.95];
  const at = (t: number, a = 0): Vec3 => [A[0] + (C[0] - A[0]) * t + Math.cos(a) * 0.13, A[1] + (C[1] - A[1]) * t + Math.sin(a) * 0.13, A[2] + (C[2] - A[2]) * t];
  for (let i = 0; i < 10; i++) out.push(rod(at(i / 10), at((i + 1) / 10), 0.125, 0.125, "glass6", 8));
  for (const a of [0, 2.09, 4.19]) out.push(beam("chr6", at(0, a), at(1, a), 0.02));
  for (let i = 1; i < 10; i++) for (let k = 0; k < 3; k++) out.push(beam("chr6", at(i / 10, k * 2.09), at(i / 10, (k + 1) * 2.09), 0.018));
  // the loading spout over a small cart
  out.push(rod([-0.9, -0.9, 1.2], [-0.6, -1.1, 0.55], 0.08, 0.08, "chr6", 6), box("cop6B", 0.5, 0.36, 0.22, -0.5, -1.3, 0.1), box("och6", 0.22, 0.22, 0.2, -0.5, -1.3, 0.32), rock("amb6", -0.5, -1.3, 0.6, 0.1, 0.1, 0.06, rng, 0, 1));
  return out;
}

/** A pipe made of a few rods that sags between two points, of copper or enamel. */
const pipe = (a: Vec3, b: Vec3, role: string, sag = 0.25): Primitive[] => Array.from({ length: 4 }, (_, i) => {
  const at = (t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)];
  return rod(at(i / 4), at((i + 1) / 4), 0.06, 0.06, role, 6);
});
/** A tank of ivory on four legs, its ring of copper round its middle. */
function tank(x: number, y: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.7; out.push(rod([x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, 0], [x + Math.cos(a) * 0.38, y + Math.sin(a) * 0.38, 1.1], 0.05, 0.05, "chr6", 6)); }
  return [...out, rock("shell6C", x, y, 1.5, 0.42, 0.42, 0.42, rng, 0, 1), cyl("cop6", 0.44, 0.06, x, y, 1.47, 14)];
}
function cool(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.92, 1.92, -1.92, 1.92], 0.6)];
  // the cooling tower: a hyperboloid of ivory, copper rings, a glow inside its open top, puffs of white
  // strongly waisted: radius 1.25 at the foot, 0.72 at 65% of the height, 0.95 at the top
  const [tx, ty] = [-0.8, -0.5], PROF: [number, number][] = [[1.25, 0], [0.95, 1.2], [0.8, 2.8], [0.72, 5.2], [0.8, 6.6], [0.95, 8]];
  const R = (z: number): number => { for (let i = 1; i < PROF.length; i++) if (z <= PROF[i][1]) { const [a, za] = PROF[i - 1], [b, zb] = PROF[i]; return a + ((b - a) * (z - za)) / (zb - za); } return 0.95; };
  out.push(...spun(PROF, 24, (i) => (i % 2 ? "shell6" : "shell6B"), tx, ty));
  // slanting copper legs round the open foot, a glow inside
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; out.push(rod([tx + Math.cos(a) * 1.15, ty + Math.sin(a) * 1.15, 0], [tx + Math.cos(a) * 0.9, ty + Math.sin(a) * 0.9, 1.0], 0.05, 0.05, "cop6", 5)); }
  out.push(cyl("glow6", 0.8, 0.05, tx, ty, 0.3, 16));
  // ribs that follow the curve: one beam per ring of the profile, from ring to ring
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, p = (j: number): Vec3 => [tx + Math.cos(a) * PROF[j][0] * 1.01, ty + Math.sin(a) * PROF[j][0] * 1.01, PROF[j][1]];
    for (let j = 0; j + 1 < PROF.length; j++) out.push(beam("cop6", p(j), p(j + 1), 0.035));
  }
  // rings of copper, a coral and ivory checker band near the top
  for (const z of [1.2, 3.0, 4.8, 6.6]) out.push(cyl("cop6", R(z) + 0.05, 0.08, tx, ty, z, 24));
  out.push(...spun([[R(7.2) + 0.03, 7.2], [R(7.2) + 0.03, 7.4]], 24, (i) => (i % 2 ? "cor6" : "shell6C"), tx, ty));
  out.push(cyl("glow6", R(8) - 0.08, 0.06, tx, ty, 7.7, 24), rock("ice6", tx + 0.2, ty + 0.1, 8.1, 0.22, 0.22, 0.18, rng, 0.1, 1), rock("ice6", tx - 0.3, ty - 0.2, 8.3, 0.3, 0.3, 0.2, rng, 0.1, 1));
  // steam puffs above the open top
  out.push(rock("shell6C", tx + 0.1, ty + 0.3, 8.45, 0.2, 0.2, 0.16, rng, 0.2, 1), rock("shell6C", tx - 0.2, ty - 0.1, 8.7, 0.16, 0.16, 0.14, rng, 0.2, 1));
  // three spherical tanks of radius 0.42 (one in front), the distillation column with its platforms and ladder of light
  out.push(...tank(0.95, 1.0, rng), ...tank(-1.25, 1.1, rng), ...tank(0.3, -1.6, rng));
  const [cx, cy] = [1.35, -1.05];
  out.push(cyl("cop6B", 0.36, 0.2, cx, cy, 0, 12), cyl("shell6", 0.3, 6.0, cx, cy, 0.2, 12), cyl("cop6", 0.34, 0.3, cx, cy, 6.2, 12, 0.22));
  for (const z of [1.5, 3.0, 4.5, 6.0]) out.push(cyl("chr6", 0.46, 0.05, cx, cy, z, 14));
  out.push(rod([cx, cy - 0.32, 0.3], [cx, cy - 0.32, 6.2], 0.02, 0.02, "glow6", 4));
  // the pipes, radius 0.06, from the column to the tanks and from the tanks to the tower
  out.push(...pipe([1.35, -0.75, 2.2], [0.95, 0.58, 1.5], "cop6"), ...pipe([0.63, 0.73, 1.5], [-0.11, 0.09, 2.4], "tea6", 0.2), ...pipe([-1.14, 0.7, 1.5], [-1.04, 0.36, 2.4], "cop6", 0.1));
  out.push(...pipe([0.68, -1.4, 1.5], [1.08, -1.19, 1.5], "tea6", 0.1), ...pipe([0.0, -1.35, 1.5], [-0.8, -1.6, 1.0], "cop6", 0.15));
  return out;
}

export const CRAFTS6_TOWERS: Record<string, Model> = { silos6: one(4, 3, silos), cool6: one(4, 4, cool) };
