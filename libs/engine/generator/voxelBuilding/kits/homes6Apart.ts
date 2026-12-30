/**
 * Homes of age 6 that stand apart: living pods and bubble houses. Ivory, glass and light, gardens everywhere; chrome for ribs and posts, coral, mint and rose. Pure.
 */
import { apron, beam, box, cyl, disc, dome, drawn, lamp, type Model, moved, one, polar, portal, type Primitive, Q, rock, rod, round, type Rng, sheet, slab, TAU, turned, type Vec3 } from "./electricTools.ts";

/** A flat shape seen from both sides. */
const leaf = (role: string, pts: Vec3[], t = 0.02): Primitive[] => [sheet(role, pts, t), sheet(role, [...pts].reverse(), t)].filter((p): p is Primitive => !!p);
/** A turned convex profile (r, z), from its foot to its top, as one solid of `n` sides. */
function solid(role: string, x: number, y: number, k: [number, number][], n = 14): Primitive {
  const planes: [number, number, number, number][] = [[0, 0, -1, -k[0][1]], [0, 0, 1, k[k.length - 1][1]]];
  for (let i = 0; i + 1 < k.length; i++) {
    const [[r0, z0], [r1, z1]] = [k[i], k[i + 1]], l = Math.hypot(z1 - z0, r0 - r1);
    if (l < 1e-6 || Math.abs(z1 - z0) < 1e-6) continue;
    for (let j = 0; j < n; j++) {
      const a = ((j + 0.5) / n) * TAU, out = (z1 - z0) / l, up = (r0 - r1) / l, c = Math.cos(Math.PI / n);
      planes.push([Math.cos(a) * out, Math.sin(a) * out, up, out * (Math.cos(a) * x + Math.sin(a) * y + r0 * c) + up * z0]);
    }
  }
  return { shape: "hull", role, planes };
}
const ball = (role: string, x: number, y: number, z: number, r: number, rng: Rng, j = 0.2, rz = r): Primitive => rock(role, x, y, z, r, r, rz, rng, j, 0);
/** A tree with a round crown. */
export const tree = (x: number, y: number, z: number, r: number, h: number, rng: Rng): Primitive[] => [rod([x, y, z], [x, y, z + h], 0.045, 0.03, "wood6B", 6), ball("leaf", x, y, z + h + r * 0.5, r, rng), ball("leafC", x - r * 0.45, y - r * 0.45, z + h + r * 0.75, r * 0.6, rng), ball("leafB", x + r * 0.5, y + r * 0.1, z + h + r * 0.25, r * 0.6, rng)];
/** A palm: its bent trunk, its fronds that fall. */
export function palm(x: number, y: number, z: number, h: number, k: number, rng: Rng): Primitive[] {
  const top: Vec3 = [x + 0.12 * k, y + 0.05 * k, z + h], mid: Vec3 = [x + 0.03 * k, y, z + h * 0.55], out: Primitive[] = [rod([x, y, z], mid, 0.065 * k, 0.05 * k, "wood6", 7), rod(mid, top, 0.05 * k, 0.035 * k, "wood6B", 7)];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rng(), at = (d: number, up: number, s = 0): Vec3 => [top[0] + Math.cos(a) * d * k - Math.sin(a) * s * k, top[1] + Math.sin(a) * d * k + Math.cos(a) * s * k, top[2] + up * k], role = i % 2 ? "leaf" : "leafC";
    out.push(...leaf(role, [top, at(0.24, 0.17, 0.1), at(0.26, 0.19), at(0.24, 0.17, -0.1)]), ...leaf(role, [at(0.24, 0.17, 0.1), at(0.52, -0.05), at(0.24, 0.17, -0.1), at(0.26, 0.19)]));
  }
  return [...out, ball("och6", top[0], top[1], top[2] - 0.05 * k, 0.07 * k, rng)];
}
/** A round bed of ivory with its shrubs and flowers. */
const bed = (x: number, y: number, r: number, rng: Rng, flower = "rose"): Primitive[] => [cyl("shell6B", r, 0.12, x, y, 0, 12), cyl("soil6", r * 0.85, 0.02, x, y, 0.12, 12), ...[0, 1, 2, 3].map((i) => ball(i % 2 ? "leaf" : "leafC", x + Math.cos(i * 1.7) * r * 0.45, y + Math.sin(i * 1.7) * r * 0.45, 0.19, r * 0.42, rng)), ...[0, 1, 2].map((i) => ball(flower, x + Math.cos(i * 2.2 + 3) * r * 0.55, y + Math.sin(i * 2.2 + 3) * r * 0.55, 0.19 + r * 0.38, r * 0.14, rng, 0))];
/** A round window that looks along `n` out of the point p. */
function porthole(p: Vec3, n: Vec3, r: number, rim = "chr6", fill = "lit6"): Primitive[] {
  const l = Math.hypot(...n), at = (d: number): Vec3 => [p[0] + (n[0] / l) * d, p[1] + (n[1] / l) * d, p[2] + (n[2] / l) * d];
  return [rod(at(-0.09), at(0.04), r * 1.22, r * 1.22, rim, 12), rod(at(0.04), at(0.052), r, r, fill, 12), beam("chr6", [at(0.06)[0], at(0.06)[1], at(0.06)[2] - r], [at(0.06)[0], at(0.06)[1], at(0.06)[2] + r], 0.022)];
}
/** A bench of pale wood, its seat along x. */
const bench = (x: number, y: number, z: number, w: number, turn = 0): Primitive[] => moved(turned([box("chr6", 0.04, 0.16, 0.13, -w / 2 + 0.05, 0, 0), box("chr6", 0.04, 0.16, 0.13, w / 2 - 0.05, 0, 0), box("wood6", w, 0.19, 0.04, 0, 0, 0.13), box("wood6B", w, 0.04, 0.14, 0, 0.11, 0.19)], turn), x, y, z);

/** A round table with its two stools under a parasol of two colours. */
export function table(x: number, y: number, role: string, rng: Rng): Primitive[] {
  const out: Primitive[] = [rod([x, y, 0], [x, y, 0.72], 0.022, 0.02, "chr6", 6), cyl("shell6C", 0.17, 0.035, x, y, 0.24, 12), cyl("chr6", 0.09, 0.02, x, y, 0.02, 10)];
  const top: Vec3 = [x, y, 0.8], rim = (i: number): Vec3 => [x + Math.cos((i / 10) * TAU) * 0.33, y + Math.sin((i / 10) * TAU) * 0.33, 0.64];
  for (let i = 0; i < 10; i++) out.push(...leaf(i % 2 ? role : "shell6C", [top, rim(i), rim(i + 1)], 0.018));
  for (const a of [3.5, 0.4]) { const sx = x + Math.cos(a) * 0.27, sy = y + Math.sin(a) * 0.27; out.push(cyl("chr6", 0.025, 0.15, sx, sy, 0, 6), cyl(role, 0.075, 0.035, sx, sy, 0.15, 10)); }
  return [...out, cyl("ivory", 0.035, 0.06, x + 0.06, y - 0.05, 0.275, 8), cyl("cor6B", 0.028, 0.08, x - 0.07, y + 0.02, 0.275, 8), ball("glow6", x, y, 0.83, 0.035, rng, 0)];
}
// ---------- the living pods ----------
/** A capsule to live in, out on its arm: an egg with a round window, a band, sometimes a garden. */
function pod(a: number, z: number, d: number, role: string, rng: Rng, garden: boolean): Primitive[] {
  const [x, y] = polar(d, a), R = 0.43, out: Primitive[] = [];
  const trim = role === "shell6C" ? "cor6" : "shell6C";
  out.push(solid(role, x, y, [[0.13, z - 0.36], [0.29, z - 0.3], [0.4, z - 0.17], [R, z + 0.04], [0.39, z + 0.22], [0.25, z + 0.35], [0.08, z + 0.41]]), cyl(trim, R + 0.015, 0.05, x, y, z - 0.07, 14), cyl("glow6", 0.2, 0.025, x, y, z - 0.36, 12), cyl("chr6", 0.07, 0.07, x, y, z + 0.39, 8), ball("glow6", x, y, z + 0.5, 0.045, rng, 0));
  // its arm to the stem, and the strut under it
  const s = polar(0.27, a);
  out.push(rod([s[0], s[1], z - 0.03], [x, y, z - 0.03], 0.085, 0.085, "shell6", 8), rod([s[0], s[1], z - 0.5], [...polar(d - 0.2, a), z - 0.24] as Vec3, 0.035, 0.035, "chr6", 6));
  const look = (b: number, r: number) => porthole([x + Math.cos(b) * (R - 0.02), y + Math.sin(b) * (R - 0.02), z + 0.08], [Math.cos(b), Math.sin(b), 0.1], r, trim);
  out.push(...look(a, 0.19));
  const off = Math.atan2(Math.sin(a - 3.93), Math.cos(a - 3.93));
  if (Math.abs(off) > 0.8) out.push(...look(Math.abs(off) > 1.9 ? 3.93 + (off > 0 ? 0.5 : -0.5) : a - off * 0.65, 0.13));
  if (garden) {
    const g = polar(d - 0.02, a);
    out.push(cyl("shell6C", 0.53, 0.06, g[0], g[1], z - 0.3, 16, 0.55), cyl("leafB", 0.49, 0.015, g[0], g[1], z - 0.24, 16));
    for (let i = 0; i < 7; i++) { const b = a - 1.8 + i * 0.6; out.push(ball(i % 3 ? "leaf" : "leafC", g[0] + Math.cos(b) * 0.46, g[1] + Math.sin(b) * 0.46, z - 0.16, 0.1, rng)); if (i % 3 === 1) out.push(ball("rose", g[0] + Math.cos(b) * 0.5, g[1] + Math.sin(b) * 0.5, z - 0.09, 0.035, rng, 0)); }
  }
  return out;
}
function pods(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.95, 1.95, -1.95, 1.95], 1.1, "slab6C", "min6")];
  // the stem, its line of light where the lift runs
  const TOP = 5.6;
  out.push(cyl("shell6B", 0.55, 0.14, 0, 0, 0, 18), cyl("shell6", 0.34, TOP - 0.1, 0, 0, 0.1, 14, 0.24));
  for (const a of [3.93, 0.79]) { out.push(rod([Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.6], [Math.cos(a) * 0.245, Math.sin(a) * 0.245, TOP - 0.1], 0.045, 0.045, "glow6", 6)); }
  out.push(box("lit6", 0.1, 0.18, 0.3, Math.cos(3.93) * 0.3, Math.sin(3.93) * 0.3, 2.05, 3.93), ...[1.25, 2.1, 2.95, 3.8, 4.65].map((z) => cyl("chr6", 0.36 - z * 0.022, 0.05, 0, 0, z, 14)), ...portal(0, -0.37, 0.3, 0.55, "min6"), slab("min6", disc(0.26, 0, -0.42), 0.68, 0.73));
  // the capsules: sixteen in a rising spiral, nearer the stem as they go up
  const C = ["shell6C", "cor6", "min6"];
  for (let i = 0; i < 16; i++) out.push(...pod(0.6 + i * 2.2, 0.8 + i * 0.29, 1.38 - i * 0.03, C[i % 3], rng, i % 4 === 1));
  // the mast and its rings on the new top
  const M = TOP - 0.02;
  out.push(cyl("shell6C", 0.4, 0.09, 0, 0, M, 14), cyl("cor6", 0.42, 0.035, 0, 0, M + 0.02, 14), ...dome(0, 0, M + 0.11, 0.24, 0.17, ["glass6C", "glass6"], "chr6", 10), rod([0, 0, M + 0.23], [0, 0, M + 0.8], 0.035, 0.012, "chr6", 6));
  for (const [z, r] of [[M + 0.45, 0.27], [M + 0.6, 0.19], [M + 0.72, 0.12]]) for (let i = 0; i < 10; i++) { const [p, q] = [polar(r, (i / 10) * TAU), polar(r, ((i + 1) / 10) * TAU)]; out.push(beam(z === M + 0.6 ? "cor6" : "glow6", [p[0], p[1], z], [q[0], q[1], z], 0.03)); }
  out.push(ball("amb6", 0, 0, M + 0.88, 0.06, rng, 0));
  // the garden at its foot
  out.push(...tree(-1.45, 0.65, 0, 0.27, 0.35, rng), ...tree(0.7, -1.5, 0, 0.22, 0.25, rng), ...tree(1.45, 0.6, 0, 0.26, 0.4, rng), ...bed(-0.75, -0.85, 0.3, rng), ...bed(0.75, -0.6, 0.22, rng, "yellow"), ...bed(-0.6, 1.3, 0.3, rng, "cor6"), ...bed(0.6, 1.35, 0.22, rng), ...bench(-1.3, -0.3, 0, 0.5, -Q), ...lamp(-1.0, -1.45, 0.9), ...lamp(1.6, -0.9, 0.9, -0.2));
  for (let i = 0; i < 5; i++) out.push(cyl("shell6C", 0.13, 0.02, -0.05 - i * 0.04, -0.75 - i * 0.24, 0.02, 9));
  return out;
}

// ---------- the bubble houses ----------
/** A low dome of ivory to live in: its foot of enamel, its round windows all round. */
function bubble(x: number, y: number, R: number, H: number, role: string, door: number, rng: Rng): Primitive[] {
  const at = (t: number): [number, number] => [R * Math.cos(t * Q) ** 0.8, 0.18 + H * Math.sin(t * Q)];
  const out: Primitive[] = [cyl("slab6D", R + 0.07, 0.07, x, y, 0, 20), cyl(role, R + 0.02, 0.13, x, y, 0.06, 20), cyl("glow6", R + 0.035, 0.03, x, y, 0.17, 20)];
  const skin = [0, 0.14, 0.28, 0.42, 0.57, 0.72, 0.86].map(at).concat([[0.08, 0.18 + H]]);
  out.push(solid("shell6C", x, y, skin, 20));
  // the joints of its panels
  for (let i = 0; i < 5; i++) for (let j = 0; j + 1 < skin.length; j++) { const a = door + (i / 5) * TAU + TAU / 10, p = (m: number): Vec3 => [x + Math.cos(a) * skin[m][0], y + Math.sin(a) * skin[m][0], skin[m][1]]; out.push(beam("shell6", p(j), p(j + 1), 0.03)); }
  // the lantern on top
  out.push(cyl(role, R * 0.23, 0.07, x, y, H + 0.13, 12), ...dome(x, y, H + 0.21, R * 0.19, R * 0.14, ["glass6C", "glass6"], "chr6", 8));
  const n = R > 0.7 ? 8 : 6;
  for (let i = 0; i < n; i++) {
    const a = door + (i / n) * TAU + TAU / n / 2, [r, z] = at(0.29);
    out.push(...porthole([x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.02], [Math.cos(a), Math.sin(a), 0.35], R * 0.14, role));
  }
  // its door in a porch that comes out
  const porch: Primitive[] = [drawn("shell6", [[-0.25, 0], [0.25, 0], [0.25, 0.4], [0.16, 0.55], [0, 0.6], [-0.16, 0.55], [-0.25, 0.4]], "y", -R - 0.04, -R + 0.3), ...portal(0, -R - 0.06, 0.26, 0.44, role)];
  out.push(...moved(turned(porch, door + Q), x, y));
  return out;
}
function bubbles(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.45, 1.45, -1.45, 1.45], 0.8, "slab6C", "min6"), slab("leafB", round([-1.3, 0.2, -1.3, -0.2], 0.55), 0.02, 0.04)];
  out.push(...bubble(0.34, 0.38, 0.9, 1.15, "cor6", -2.45, rng), ...bubble(-0.82, 0.3, 0.52, 0.72, "min6", -2.0, rng), ...bubble(0.66, -0.76, 0.52, 0.7, "ros6", -2.75, rng));
  // the green that climbs the back of the great one
  for (let i = 0; i < 46; i++) {
    const a = 0.05 + (i % 12) * 0.2 + rng() * 0.1, t = 0.08 + Math.floor(i / 12) * 0.17 + rng() * 0.09, r = 0.9 * Math.cos(t * Q) ** 0.8 + 0.02;
    out.push(ball(["leaf", "leafC", "leafB"][i % 3], 0.34 + Math.cos(a) * r, 0.38 + Math.sin(a) * r, 0.18 + 1.15 * Math.sin(t * Q), 0.11, rng, 0.25, 0.08));
    if (i % 7 === 3) out.push(ball("rose", 0.34 + Math.cos(a) * (r + 0.09), 0.38 + Math.sin(a) * (r + 0.09), 0.22 + 1.15 * Math.sin(t * Q), 0.04, rng, 0));
  }
  // the stepping stones to each door, the little garden
  for (const [x, y] of [[-1.15, -1.22], [-0.92, -1.0], [-0.7, -0.78], [-0.48, -0.58], [-0.34, -0.36], [-0.9, -0.52], [-0.95, -0.28], [-0.15, -0.8], [0.05, -0.92]]) out.push(cyl("shell6C", 0.11, 0.025, x, y, 0.035, 9));
  out.push(...tree(-0.45, -1.15, 0, 0.21, 0.3, rng), ...bed(-1.2, -0.75, 0.2, rng), ...bed(-0.1, -1.25, 0.14, rng, "yellow"), ...tree(-0.75, 1.12, 0, 0.24, 0.35, rng), ...bed(-1.2, 0.95, 0.18, rng, "cor6"), ...bed(1.25, -0.2, 0.15, rng), ...lamp(1.25, -1.15, 0.85, -0.2));
  for (let i = 0; i < 14; i++) out.push(ball(["rose", "yellow", "ivory", "cor6"][i % 4], -1.3 + rng() * 0.95, -0.95 + rng() * 0.55, 0.07, 0.04, rng, 0));
  return out;
}

export const HOMES6_APART: Record<string, Model> = { pods6: one(4, 4, pods), bubble6: one(3, 3, bubbles) };
