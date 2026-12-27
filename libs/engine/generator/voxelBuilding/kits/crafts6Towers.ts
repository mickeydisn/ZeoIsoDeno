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
/** The lift house of the silos: a full block of glass and ivory, 0.8 wide, its floors readable. */
function lift(x: number, y: number): Primitive[] {
  const out: Primitive[] = [];
  for (let f = 0; f < 5; f++) out.push(box(f % 2 ? "glass6B" : "glass6", 0.7, 0.8, 0.8, x, y, f * 0.8), box("shell6", 0.78, 0.88, 0.16, x, y, f * 0.8), box("lit6", 0.2, 0.84, 0.4, x - 0.15 + (f % 3) * 0.14, y, f * 0.8 + 0.28));
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(box("cop6", 0.08, 0.08, 4.0, x + a * 0.37, y + b * 0.42, 0));
  return [...out, box("shell6C", 0.9, 1.0, 0.1, x, y, 4.0), box("tea6", 0.5, 0.6, 0.14, x, y, 4.1)];
}
/** A glass bridge between two points, with a rail of chrome above it. */
const link = (a: Vec3, b: Vec3): Primitive[] => [beam("glass6", a, b, 0.16), beam("chr6", [a[0], a[1], a[2] + 0.12], [b[0], b[1], b[2] + 0.12], 0.035)];
function silos(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.92, 1.92, -1.42, 1.42], 0.6)];
  // five stout silos: three at the back, taller, two in front; their tops share one glass gallery
  const B: Vec3[] = [[-1.25, 0.7, 4.0], [-0.1, 0.7, 4.0], [1.05, 0.7, 4.0]], F: Vec3[] = [[-0.72, -0.4, 2.9], [0.42, -0.4, 2.9]];
  out.push(...silo(B[0][0], B[0][1], 0.56, B[0][2], "cone"), ...silo(B[1][0], B[1][1], 0.56, B[1][2], "dome"), ...silo(B[2][0], B[2][1], 0.56, B[2][2], "cone"));
  out.push(...silo(F[0][0], F[0][1], 0.56, F[0][2], "cone"), ...silo(F[1][0], F[1][1], 0.56, F[1][2], "cone"));
  // the lift house at the right end; the hall of glass that ties the feet of the silos together
  const lf: Vec3 = [1.46, -0.45, 3.1];
  out.push(...lift(lf[0], lf[1]), box("glass6B", 2.9, 1.5, 0.9, -0.25, 0.1, 0.1), box("shell6C", 3.0, 1.6, 0.12, -0.25, 0.1, 1.0));
  // bridges linking the walkways at the tops of the silos and of the lift
  const top = (s: Vec3): Vec3 => [s[0], s[1], s[2] - 0.9];
  out.push(...link(top(B[0]), top(B[1])), ...link(top(B[1]), top(B[2])), ...link(top(B[2]), lf), ...link(top(F[0]), top(F[1])), ...link(top(F[0]), top(B[0])));
  // the inclined conveyor: a glass tube of 0.25 across, from the ground at the front up to the front silo, with ribs of chrome
  const A: Vec3 = [-1.9, -1.3, 0.05], C: Vec3 = [-0.75, -0.5, 2.8];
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
  // waisted: wide at the foot, 0.98 at two thirds of the height
  const [tx, ty] = [-0.5, -0.15], PROF: [number, number][] = [[1.4, 0], [1.2, 0.9], [1.04, 2.0], [0.98, 3.2], [1.03, 4.3], [1.14, 5.2]];
  const R = (z: number): number => { for (let i = 1; i < PROF.length; i++) if (z <= PROF[i][1]) { const [a, za] = PROF[i - 1], [b, zb] = PROF[i]; return a + ((b - a) * (z - za)) / (zb - za); } return 1.14; };
  out.push(...spun(PROF, 24, (i) => (i % 2 ? "shell6" : "shell6B"), tx, ty));
  // slanting copper legs round the open foot, a glow inside
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; out.push(rod([tx + Math.cos(a) * 1.4, ty + Math.sin(a) * 1.4, 0], [tx + Math.cos(a) * 1.2, ty + Math.sin(a) * 1.2, 1.0], 0.05, 0.05, "cop6", 5)); }
  out.push(cyl("glow6", 0.8, 0.05, tx, ty, 0.3, 16));
  // ribs that follow the curve: one beam per ring of the profile, from ring to ring
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, p = (j: number): Vec3 => [tx + Math.cos(a) * PROF[j][0] * 1.01, ty + Math.sin(a) * PROF[j][0] * 1.01, PROF[j][1]];
    for (let j = 0; j + 1 < PROF.length; j++) out.push(beam("cop6", p(j), p(j + 1), 0.035));
  }
  // rings of copper, a coral and ivory checker band near the top
  for (const z of [1.0, 2.2, 3.4, 4.4]) out.push(cyl("cop6", R(z) + 0.05, 0.08, tx, ty, z, 24));
  out.push(...spun([[R(4.7) + 0.03, 4.7], [R(4.9) + 0.03, 4.9]], 24, (i) => (i % 2 ? "cor6" : "shell6C"), tx, ty));
  out.push(cyl("glow6", R(5) - 0.06, 0.06, tx, ty, 4.95, 24), rock("ice6", tx + 0.2, ty + 0.1, 5.2, 0.3, 0.3, 0.24, rng, 0.1, 1), rock("ice6", tx - 0.3, ty - 0.2, 5.25, 0.34, 0.34, 0.26, rng, 0.1, 1));
  // two spherical tanks, one in front, the distillation column with its platforms and ladder of light
  out.push(...tank(1.35, 1.3, rng), ...tank(0.45, -1.52, rng));
  const [cx, cy] = [1.35, -1.05];
  out.push(cyl("cop6B", 0.36, 0.2, cx, cy, 0, 12), cyl("shell6", 0.4, 1.9, cx, cy, 0.2, 12), cyl("cop6", 0.44, 0.3, cx, cy, 2.1, 12, 0.22));
  for (const z of [0.9, 1.5]) out.push(cyl("chr6", 0.46, 0.05, cx, cy, z, 14));
  out.push(rod([cx, cy - 0.34, 0.3], [cx, cy - 0.34, 2.1], 0.02, 0.02, "glow6", 4));
  // the pipes, radius 0.06, from the column to the tanks and from the tanks to the tower
  out.push(...pipe([1.35, -0.75, 2.2], [1.35, 0.9, 1.5], "cop6"), ...pipe([1.0, 1.1, 1.5], [0.35, 0.4, 2.2], "tea6", 0.2));
  out.push(...pipe([0.68, -1.4, 1.5], [1.08, -1.19, 1.5], "tea6", 0.1), ...pipe([0.0, -1.35, 1.5], [-0.5, -1.3, 1.0], "cop6", 0.15));
  return out;
}

export const CRAFTS6_TOWERS: Record<string, Model> = { silos6: one(4, 3, silos), cool6: one(4, 4, cool) };
