/**
 * Works of age 6 that stand apart: crystal house, ink works (and the giant tin the newer cannery reuses). Each is its
 * single building of before, its object grown large, set in the electric city. Pure.
 */
import { apron, beam, box, cyl, disc, dome, drum, lamp, type Model, one, portal, type Primitive, rock, rod, type Rng, sheet, slab, spun, TAU, type Vec3 } from "./electricTools.ts";

/** A flat shape seen from both sides. */
const leaf = (role: string, pts: Vec3[], t = 0.02): Primitive[] => [sheet(role, pts, t), sheet(role, [...pts].reverse(), t)].filter((p): p is Primitive => !!p);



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

export const CRAFTS6_APART: Record<string, Model> = { crystal6: one(3, 3, crystals), ink6: one(3, 3, ink) };
