/**
 * The great vessels of age 6 redrawn (documents/refonte-ages/kits-age6.html): the row of silos, cylinders side by side that
 * let their goods fall into carts, and the cooling tower that stands on the ground and steams over the works. Same names and
 * same tiles as the drawings they replace. Pure.
 */
import { apron, beam, box, coil, cyl, disc, drum, type Model, one, pipes, type Primitive, ribbon, rock, rod, type Rng, slab, spun, TAU, type Vec3 } from "../../quarters/electricTools.ts";

// ---------- silos6 ----------
const R = 0.56;
/** One silo on its legs: a funnel under it, bands of its colour, a cone on top; its top at `h`. */
function silo(x: number, y: number, h: number, role: string): Primitive[] {
  const out: Primitive[] = [];
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(box("nav6B", 0.09, 0.09, 1.1, x + a * 0.36, y + b * 0.36, 0));
  out.push(...spun([[0.13, 0.62], [0.17, 0.72], [R, 1.12]], 18, (i) => i % 2 ? "chr6B" : "chr6", x, y), ...spun([[R, 1.1], [R, h]], 18, (i) => i % 3 ? "shell6" : "shell6B", x, y));
  out.push(cyl("nav6B", R + 0.04, 0.08, x, y, 1.08, 18), cyl(role, R + 0.02, 0.5, x, y, 1.5, 18), cyl(role, R + 0.02, 0.1, x, y, h - 0.42, 18), cyl("chr6", R + 0.07, 0.05, x, y, h - 0.04, 18), cyl(role, R + 0.05, 0.36, x, y, h, 18, 0.14), cyl("chr6", 0.14, 0.12, x, y, h + 0.34, 10));
  for (let z = 2.3; z < h - 0.5; z += 0.6) out.push(cyl("shell6D", R + 0.012, 0.025, x, y, z, 18));
  // the gauge: how full it is
  out.push(box("nav6", 0.14, 0.05, h - 3.0, x, y - R, 2.3), box("glow6", 0.07, 0.06, (h - 3.0) * 0.7, x, y - R - 0.005, 2.34));
  return out;
}
/** A cart under a silo, heaped with `role`. */
const cart = (x: number, y: number, role: string, rng: Rng): Primitive[] => [box("nav6", 0.62, 0.46, 0.07, x, y, 0.16), box("azu6", 0.6, 0.44, 0.2, x, y, 0.23), rock(role, x, y, 0.42, 0.27, 0.19, 0.13, rng, 0.15, 1), ...[-0.2, 0.2].flatMap((d) => [-1, 1].map((s) => rod([x + d, y + s * 0.2, 0.12], [x + d, y + s * 0.27, 0.12], 0.1, 0.1, "nav6", 10)))];
function silos(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.94, 1.94, -1.44, 1.44], 0.4)], xs = [-1.24, 0, 1.24], roles = ["och6", "tea6", "cor6", "azu6", "min6", "red6"];
  xs.forEach((x, i) => out.push(...silo(x, 0.72, 4.5, roles[3 + i]), ...silo(x, -0.52, 3.6, roles[i])));
  // the rails under the front row, a cart under each funnel
  for (const s of [-1, 1]) out.push(box("chr6B", 3.7, 0.05, 0.05, 0, -0.52 + s * 0.22, 0.03));
  xs.forEach((x, i) => out.push(...cart(x, -0.52, ["amb6", "shell6D", "cop6"][i], rng), cyl(["amb6", "shell6D", "cop6"][i], 0.06, 0.22, x, -0.52, 0.45, 8)));
  // the gallery of glass over the back row and its slides to the front one
  out.push(box("nav6B", 3.1, 0.34, 0.08, 0, 0.72, 4.9), box("glass6", 3.06, 0.28, 0.34, 0, 0.72, 4.98), box("cop6", 3.16, 0.38, 0.07, 0, 0.72, 5.32));
  for (let i = 0; i < 7; i++) out.push(box("chr6", 0.04, 0.31, 0.34, -1.5 + i * 0.5, 0.72, 4.98));
  for (const x of xs) out.push(rod([x + 0.3, 0.6, 4.95], [x + 0.08, -0.48, 4.02], 0.075, 0.075, "cop6", 8));
  // the ladder up the first silo, a walk between the caps
  for (const s of [-1, 1]) out.push(beam("nav6", [-1.84, -0.52 + s * 0.09, 0.05], [-1.84, -0.52 + s * 0.09, 3.6], 0.03));
  for (let z = 0.25; z < 3.6; z += 0.22) out.push(box("chr6", 0.025, 0.18, 0.025, -1.84, -0.52, z));
  return [...out, box("nav6", 0.05, 0.05, 0.6, 1.75, -1.2, 0.02), box("tea6", 0.3, 0.06, 0.3, 1.75, -1.22, 0.6), box("glow6", 0.2, 0.07, 0.06, 1.75, -1.225, 0.74)];
}

// ---------- cool6 ----------
/** The curve of the tower: half its width at the height t (0 the foot, 1 the mouth). */
const waist = (t: number): number => 1.02 + 0.62 * Math.pow(Math.abs(t - 0.74) / 0.74, 1.8);
function cool(rng: Rng): Primitive[] {
  const F = 0.72, T = 5.0, n = 24, z = (t: number) => F + t * (T - F), out: Primitive[] = [...apron([-1.94, 1.94, -1.94, 1.94], 0.5)];
  // the pool under it, the water that rains into it
  out.push(slab("shell6B", disc(1.86, 0, 0, 28), 0, 0.2), slab("azu6", disc(1.72, 0, 0, 28), 0.2, 0.215), slab("glass6C", disc(1.3, 0, 0, 28), 0.215, 0.23), cyl("glass6", 1.3, F - 0.1, 0, 0, 0.2, 20, 1.4));
  // the ring of crossed legs
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = (i / n) * TAU, b = ((i + s) / n) * TAU; if (i % 2 === 0) out.push(beam("shell6C", [Math.cos(a) * 1.76, Math.sin(a) * 1.76, 0.18], [Math.cos(b) * 1.63, Math.sin(b) * 1.63, F + 0.05], 0.09)); }
  // the shell: broad at the foot, narrow at the waist, open at the mouth
  const prof = Array.from({ length: 13 }, (_, i): [number, number] => [waist(i / 12), z(i / 12)]);
  out.push(...spun(prof, n, (_, k) => k === 9 || k === 10 ? "cor6" : "shell6"));
  for (const t of [0, 0.34, 0.68, 1]) { const r = waist(t); out.push(...spun([[r + 0.005, z(t) - 0.05], [r + 0.06, z(t)], [r + 0.005, z(t) + 0.05]], n, () => "cop6")); }
  const r = waist(1);
  out.push(...spun([[r + 0.02, T + 0.04], [r - 0.14, T + 0.05]], n, () => "shell6C"), slab("nav6B", disc(r - 0.12, 0, 0, n), T - 0.02, T + 0.045));
  // its great cloud
  for (const [x, y, u, k] of [[-0.35, -0.25, 0.1, 0.55], [0.4, -0.2, 0.15, 0.55], [0, 0.4, 0.15, 0.6], [0.1, 0, 0.6, 0.78], [0.75, 0.1, 1.0, 0.68], [0.2, 0.2, 1.3, 0.62], [1.15, 0.05, 1.55, 0.55]] as const) out.push(rock(k > 0.6 ? "ivory" : "shell6C", x, y, T + u * 0.8, k * 0.85, k * 0.85, k * 0.7, () => 0.5, 0, 2));
  // the pump house at its foot, hot water in, cold water out, a stair of rungs up the shell
  out.push(box("shell6", 0.9, 0.62, 0.7, -1.38, -1.5, 0.02), box("azu6", 0.96, 0.68, 0.09, -1.38, -1.5, 0.72), box("glass6B", 0.7, 0.03, 0.3, -1.38, -1.815, 0.28), ...ribbon(-1.72, -1.04, -1.83, 0.28, 0.3, 0.23, 0.6, 3), box("nav6", 0.03, 0.3, 0.44, -1.835, -1.5, 0.02));
  out.push(...pipes([[-1.3, -1.45, 0.75], [-1.3, -1.45, 1.35], [-0.72, -0.9, 1.75]] as Vec3[], 0.13, "cor6", "cop6", 10), ...pipes([[1.5, -1.05, 0.2], [1.62, -1.5, 0.2], [0.2, -1.78, 0.2], [-0.95, -1.65, 0.2]] as Vec3[], 0.11, "azu6", "chr6", 10));
  out.push(...drum([1.4, -1.45, 0.62], 0.5, 0.24, "x", "tea6", "cop6", "nav6", 2), ...coil(0.75, -1.62, 0.02, 0.16, 0.42), rock("shell6C", -1.6, -1.2, 0.9, 0.12, 0.12, 0.1, rng, 0.1, 1));
  return out;
}

/** The redrawn vessels, by the names they replace. */
export const VATS6_NEW: Record<string, Model> = { silos6: one(4, 3, silos), cool6: one(4, 4, cool) };
