/**
 * The court and the garden things of the residence, age 6: the lagoon, the covered way, the spiral garden, the
 * playground, the open-air cinema, small things, the sign and the plants. Pure.
 */
import { beam, box, cyl, disc, dome, drawn, type Model, one, planter, type Primitive, rock, rod, round, type Rng, sheet, slab, spun, TAU, type Vec3 } from "./electricTools.ts";

const DEG = Math.PI / 180;
const at = (r: number, a: number, z = 0, x = 0, y = 0): Vec3 => [x + Math.cos(a * DEG) * r, y + Math.sin(a * DEG) * r, z];
const xy = (r: number, a: number, x = 0, y = 0): [number, number] => [x + Math.cos(a * DEG) * r, y + Math.sin(a * DEG) * r];
/** A piece of a ring from angle a to b (degrees), in `n` convex parts. */
const ring = (role: string, r0: number, r1: number, z0: number, z1: number, a = 0, b = 360, n = Math.max(1, Math.ceil((b - a) / 12)), x = 0, y = 0): Primitive[] => Array.from({ length: n }, (_, i) => { const t = a + ((b - a) * i) / n, u = a + ((b - a) * (i + 1)) / n; return slab(role, [xy(r0, t, x, y), xy(r1, t, x, y), xy(r1, u, x, y), xy(r0, u, x, y)], z0, z1); });
/** A line through points. */
const line = (role: string, pts: Vec3[], w: number): Primitive[] => pts.slice(1).map((p, i) => beam(role, pts[i], p, w));
/** A flat shape seen from both sides. */
const flap = (role: string, pts: Vec3[], t = 0.015): Primitive[] => [sheet(role, pts, t), sheet(role, [...pts].reverse(), t)].filter((p): p is Primitive => !!p);
const ball = (role: string, x: number, y: number, z: number, r: number, k = 1, h = r): Primitive => rock(role, x, y, z, r, r, h, () => 0.5, 0, k as 0 | 1);
/** A curved bench about x, y from angle a to b, its back on the outer side. */
const bench = (r: number, a: number, b: number, x = 0, y = 0, role = "cor6"): Primitive[] => [...ring("shell6B", r - 0.06, r + 0.03, 0, 0.11, a, a + 6, 1, x, y), ...ring("shell6B", r - 0.06, r + 0.03, 0, 0.11, b - 6, b, 1, x, y), ...ring("wood6", r - 0.08, r + 0.06, 0.11, 0.15, a, b, undefined, x, y), ...ring(role, r + 0.04, r + 0.08, 0.15, 0.3, a, b, undefined, x, y), ...ring("shell6C", r + 0.03, r + 0.09, 0.3, 0.325, a, b, undefined, x, y)];
/** Flowers strewn on a disc at height z. */
const flowers = (x: number, y: number, z: number, r: number, n: number, rng: Rng, seed = 0): Primitive[] => Array.from({ length: n }, (_, i) => { const a = (i + seed) * 137.5, d = r * Math.sqrt((i + 0.5) / n), [px, py] = xy(d, a, x, y); return ball(i % 4 === 0 ? "leaf" : ["rose", "yellow", "cor6", "shell6C"][(i + seed) % 4], px, py, z + rng() * 0.025, i % 4 === 0 ? 0.055 : 0.033, 0); });

// ---------- the central square ----------
function lagoon(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", disc(2.5, 0, 0, 48), 0, 0.012), slab("slab6", disc(2.43, 0, 0, 48), 0, 0.018), slab("slab6C", disc(1.5, 0, 0, 36), 0, 0.028)];
  // the curved inlays: waves of mint and lines of light that turn about the pool
  for (let i = 0; i < 8; i++) for (const [role, o, w, z] of [["min6", 0, 7, 0.022], ["glow6", 12, 1.3, 0.026], ["min6B", -10, 2.4, 0.024]] as const) for (let j = 0; j < 6; j++) {
    const t = (k: number) => i * 45 + o + Math.sin((k / 6) * Math.PI / 2) * 48, r = (k: number) => 1.5 + k * 0.142;
    out.push(slab(role, [xy(r(j), t(j)), xy(r(j + 1), t(j + 1)), xy(r(j + 1), t(j + 1) + w), xy(r(j), t(j) + w)], 0, z));
  }
  out.push(...ring("glow6", 2.36, 2.4, 0, 0.024), ...ring("glow6", 1.47, 1.51, 0, 0.035));
  for (let i = 0; i < 16; i++) out.push(cyl("slab6B", 0.11, 0.008, ...xy(2.15, i * 22.5 + 10), 0.018, 10));
  // the pool: rim of ivory, lit steps going down, the water
  out.push(slab("glass6B", disc(0.92, 0, 0, 32), 0, 0.055), ...ring("shell6B", 1.0, 1.14, 0, 0.17), ...ring("shell6C", 0.98, 1.16, 0.17, 0.2), ...ring("glow6", 1.14, 1.155, 0.07, 0.1));
  out.push(...ring("shell6", 0.88, 1.0, 0, 0.12), ...ring("glow6", 0.87, 0.89, 0.1, 0.115), ...ring("shell6C", 0.78, 0.88, 0, 0.085), ...ring("glow6", 0.765, 0.785, 0.065, 0.08), ...ring("glass6", 0.42, 0.62, 0.05, 0.062), ...ring("glass6C", 0.5, 0.53, 0.06, 0.066));
  // floating discs with their gardens
  for (const [a, r, k] of [[250, 0.57, 0.16], [182, 0.62, 0.12], [325, 0.6, 0.11], [65, 0.6, 0.14], [128, 0.56, 0.1]] as const) {
    const [x, y] = xy(r, a);
    out.push(cyl("shell6C", k, 0.045, x, y, 0.065, 16), cyl("leafB", k * 0.82, 0.02, x, y, 0.11, 14), rock("leaf", x, y, 0.16, k * 0.5, k * 0.5, k * 0.45, rng, 0.2, 0), ...flowers(x, y, 0.14, k * 0.75, 6, rng, a));
  }
  // the sculpture: a stepped foot, three loops of chrome and glass rising in a twist, a globe of light
  out.push(cyl("shell6B", 0.36, 0.15, 0, 0, 0.05, 20), cyl("glow6", 0.33, 0.03, 0, 0, 0.2, 20), cyl("shell6C", 0.27, 0.09, 0, 0, 0.23, 20), cyl("chr6", 0.06, 0.45, 0, 0, 0.32, 10, 0.035));
  [[0.55, 0.9, 20], [0.45, 1.35, 140], [0.34, 1.77, 260]].forEach(([r, z, turn], k) => {
    const u = [Math.cos(turn * DEG), Math.sin(turn * DEG)], loop = (s: number) => Array.from({ length: 25 }, (_, i): Vec3 => { const t = (i / 24) * TAU, c = Math.cos(t) * r * s, h = Math.sin(t) * r * s * 0.9; return [c * u[0] - h * u[1] * 0.3, c * u[1] + h * u[0] * 0.3, z + h * 0.92 + c * 0.2]; });
    out.push(...line("chr6", loop(1), 0.042), ...line(["glass6", "min6", "cor6"][k], loop(0.9), 0.055));
  });
  out.push(rod([0, 0, 0.75], [0, 0, 2.2], 0.022, 0.012, "chr6", 6), ball("glass6C", 0, 0, 1.35, 0.17), ball("lit6", -0.06, -0.06, 1.38, 0.11), ball("glow6", 0, 0, 2.26, 0.09));
  // thin jets from the rim to the middle
  for (let i = 0; i < 10; i++) { const a = i * 36 + 18, p = Array.from({ length: 9 }, (_, j) => { const t = j / 8; return at(0.93 - t * 0.57, a, 0.17 + t * 0.08 + 1.7 * t * (1 - t)); }); out.push(cyl("chr6", 0.035, 0.07, ...xy(0.94, a), 0.14, 8), ...line("ice6", p, 0.018), ball("ice6", ...at(0.36, a, 0.27), 0.035, 0)); }
  // about it: curved benches, round planters and lamps of discs, inside the walk
  for (const a of [45, 135, 225, 315]) out.push(...bench(1.29, a - 17, a + 17, 0, 0, a % 180 === 45 ? "cor6" : "min6"));
  for (const a of [0, 90, 180, 270]) { const [x, y] = xy(1.29, a); out.push(...planter(x, y, 0, 0.12, rng, a % 180 ? "rose" : "yellow")); }
  for (const x of [-1.27, 1.27]) for (const y of [-1.27, 1.27]) out.push(cyl("shell6B", 0.09, 0.07, x, y, 0, 10), rod([x, y, 0], [x, y, 0.82], 0.024, 0.018, "chr6", 6), cyl("shell6C", 0.05, 0.04, x, y, 0.8, 12, 0.13), cyl("lit6", 0.12, 0.025, x, y, 0.84, 12), cyl("shell6C", 0.135, 0.04, x, y, 0.865, 12, 0.04), ball("glow6", x, y, 0.93, 0.03));
  return out;
}

// ---------- the covered way ----------
function gallery(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", round([-0.5, 0.5, -0.5, 0.5], 0.2), 0, 0.012), slab("slab6C", round([-0.45, 0.45, -0.45, 0.45], 0.17), 0, 0.022), ...ring("min6", 0.2, 0.3, 0, 0.028), ...ring("glow6", 0.34, 0.36, 0, 0.028)];
  // two mushroom posts of chrome
  for (const [x, y] of [[-0.25, 0.22], [0.25, -0.22]]) out.push(cyl("shell6B", 0.1, 0.06, x, y, 0, 12), cyl("chr6", 0.06, 0.2, x, y, 0.04, 10, 0.03), cyl("chr6", 0.03, 0.5, x, y, 0.24, 10), cyl("chr6", 0.03, 0.22, x, y, 0.74, 14, 0.2), cyl("lit6", 0.22, 0.025, x, y, 0.95, 14), cyl("cor6", 0.04, 0.035, x, y, 0.5, 10));
  // the canopy, round at its corners, green on top
  const c = (role: string, g: number, z0: number, z1: number) => slab(role, round([-0.46, 0.46, -0.46, 0.46], 0.24, g), z0, z1);
  out.push(c("shell6", -0.05, 0.97, 1.01), c("glow6", -0.005, 1.01, 1.035), c("shell6C", 0.01, 1.035, 1.12), c("min6", -0.035, 1.12, 1.14), c("soil6", -0.09, 1.13, 1.15));
  for (const [x, y, k] of [[0.18, 0.2, 0.17], [-0.05, 0.26, 0.11], [0.27, 0, 0.11], [-0.26, -0.18, 0.09], [-0.25, 0.14, 0.08]]) out.push(rock(k > 0.1 ? "leaf" : "leafC", x, y, 1.15 + k * 0.5, k, k, k * 0.8, rng, 0.2, 0));
  out.push(...flowers(-0.02, -0.08, 1.17, 0.28, 12, rng), ...dome(-0.1, -0.02, 1.16, 0.11, 0.09, ["lit6", "glass6C"], "chr6", 10));
  for (const [x, y] of [[-0.42, -0.2], [-0.18, -0.43]]) out.push(rod([x, y, 0.82], [x, y, 0.99], 0.008, 0.008, "leafB", 4), ball("leaf", x, y, 0.9, 0.035, 0, 0.07), ball("leafC", x, y, 0.82, 0.03, 0));
  out.push(...bench(0.34, 100, 170, 0.02, -0.02, "min6"));
  return out;
}

// ---------- the spiral garden ----------
function garden(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", disc(0.98, 0, 0, 36), 0, 0.012), slab("slab6C", disc(0.93, 0, 0, 36), 0, 0.022), ...ring("glow6", 0.87, 0.89, 0, 0.026)];
  // the bed that climbs as it turns inwards
  const n = 30, step = 21;
  for (let i = 0; i < n; i++) {
    const a = -90 + i * step, r = 0.82 - i * 0.02, z = 0.05 + i * 0.014, inner = Math.max(0.05, r - 0.22);
    out.push(...ring("shell6B", inner, r - 0.04, 0, z, a, a + step, 2), ...ring("soil6", inner, r - 0.04, z, z + 0.012, a, a + step, 2), ...ring(i % 2 ? "shell6" : "shell6C", r - 0.04, r + 0.015, 0, z + 0.05, a, a + step, 2), ...ring("cor6", r - 0.04, r + 0.025, z + 0.05, z + 0.075, a, a + step, 2));
    const [x, y] = xy(r - 0.12, a + step / 2);
    out.push(rock(i % 2 ? "leaf" : "leafC", x, y, z + 0.035, 0.075, 0.075, 0.055, rng, 0.25, 0));
    if (i < 27) out.push(...flowers(x, y, z + 0.085, 0.075, 4, rng, Math.floor(i / 4)));
  }
  // the tree at the top
  out.push(cyl("shell6B", 0.19, 0.48, 0, 0, 0, 16), cyl("shell6C", 0.22, 0.05, 0, 0, 0.46, 16), rod([0, 0, 0.45], [0.02, 0.02, 1.14], 0.055, 0.035, "wood6B", 7), beam("wood6B", [0, 0, 0.9], [-0.18, -0.06, 1.14], 0.035));
  for (const [x, y, z, k, role] of [[0.02, 0.02, 1.2, 0.27, "leaf"], [-0.19, -0.08, 1.07, 0.16, "leafC"], [0.17, -0.08, 1.27, 0.16, "leafB"], [-0.03, 0.04, 1.42, 0.16, "leafC"]] as const) out.push(rock(role, x, y, z, k, k, k * 0.85, rng, 0.15, 1));
  for (let i = 0; i < 9; i++) out.push(ball(i % 2 ? "rose" : "ros6", ...at(0.24 - (i % 3) * 0.04, i * 80 + 190, 1.12 + (i % 4) * 0.1), 0.042, 0));
  // the curved bench, lamps of light by the path
  out.push(...bench(0.87, 190, 240, 0, 0, "cor6"), ...bench(0.87, 20, 70, 0, 0, "min6"));
  for (const a of [100, 160, 285, 345]) out.push(cyl("chr6", 0.022, 0.24, ...xy(0.87, a), 0, 6), ball("lit6", ...at(0.87, a, 0.28), 0.05));
  return out;
}

// ---------- the playground ----------
function play(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", round([-0.98, 0.98, -0.98, 0.98], 0.42), 0, 0.012), slab("shell6C", round([-0.93, 0.93, -0.93, 0.93], 0.38), 0, 0.02), slab("min6", round([-0.87, 0.87, -0.87, 0.87], 0.34), 0, 0.028)];
  for (const [x, y, r, role] of [[-0.45, -0.45, 0.28, "min6B"], [0.45, 0.1, 0.22, "ros6"], [-0.2, 0.55, 0.16, "shell6C"], [0.3, -0.62, 0.13, "min6B"]] as const) out.push(cyl(role, r, 0.008, x, y, 0.028, 20));
  // the rocket on three fins
  const [x, y] = [0.26, 0.44], R = 0.25;
  out.push(...spun([[0.17, 0.2], [R, 0.45], [R, 0.62]], 16, () => "cor6", x, y), ...spun([[R, 0.62], [R, 1.1]], 16, () => "shell6C", x, y), ...spun([[R, 1.1], [0.22, 1.3], [0.13, 1.52], [0, 1.68]], 16, () => "cor6", x, y), cyl("chr6", R + 0.012, 0.04, x, y, 0.6, 16), cyl("chr6", R + 0.012, 0.04, x, y, 1.08, 16), cyl("nav6", 0.13, 0.1, x, y, 0.12, 12, 0.17), rod([x, y, 1.64], [x, y, 1.84], 0.012, 0.008, "chr6", 5), ball("amb6", x, y, 1.86, 0.045));
  for (const a of [210, 330, 90]) out.push(...flap("cor6B", [at(0.19, a, 0.72, x, y), at(0.44, a, 0.28, x, y), at(0.45, a, 0.02, x, y), at(0.33, a, 0.03, x, y), at(0.17, a, 0.26, x, y)], 0.04));
  for (const [z, a] of [[0.9, 255], [0.9, 195]]) out.push(rod(at(R - 0.02, a, z, x, y), at(R + 0.025, a, z, x, y), 0.095, 0.095, "chr6", 14), rod(at(R + 0.02, a, z, x, y), at(R + 0.035, a, z, x, y), 0.068, 0.068, "lit6", 14));
  // the slide out of its side, down to the front
  const path: Vec3[] = [[0.4, 0.3, 0.64], [0.5, 0.14, 0.6], [0.62, -0.12, 0.36], [0.7, -0.33, 0.14], [0.74, -0.5, 0.1]];
  out.push(...line("och6", path, 0.17));
  for (const s of [-0.1, 0.1]) out.push(...line("shell6C", path.map(([a, b, z]): Vec3 => [a + s * 0.9, b + s * 0.42, z + 0.085]), 0.04));
  out.push(rod([0.62, -0.12, 0], [0.62, -0.12, 0.3], 0.028, 0.028, "chr6", 6), ball("glow6", 0.38, 0.33, 0.86, 0.035));
  // the swing
  const sw = -0.67;
  for (const sy of [-0.24, 0.46]) out.push(rod([sw - 0.18, sy, 0], [sw, sy, 0.86], 0.028, 0.025, "chr6", 6), rod([sw + 0.18, sy, 0], [sw, sy, 0.86], 0.028, 0.025, "chr6", 6), ball("cor6", sw, sy, 0.87, 0.05));
  out.push(rod([sw, -0.26, 0.86], [sw, 0.48, 0.86], 0.032, 0.032, "och6", 8));
  for (const [sy, sx, sz, role] of [[-0.05, sw - 0.09, 0.26, "cor6"], [0.25, sw + 0.04, 0.22, "azu6"]] as const) out.push(box(role, 0.1, 0.17, 0.03, sx, sy, sz), ...[-0.07, 0.07].map((d) => rod([sw, sy + d, 0.85], [sx, sy + d, sz + 0.02], 0.009, 0.009, "nav6", 4)));
  // the spring animal
  const [ax, ay] = [0.03, -0.36];
  out.push(cyl("slab6D", 0.12, 0.025, ax, ay, 0.02, 12), ...[0, 1, 2, 3].map((i) => cyl(i % 2 ? "chr6B" : "nav6", 0.07, 0.03, ax, ay, 0.045 + i * 0.033, 10)), rock("och6", ax, ay, 0.27, 0.2, 0.11, 0.11, () => 0.5, 0, 1), ball("och6", ax - 0.19, ay, 0.43, 0.095), ball("shell6C", ax - 0.27, ay - 0.015, 0.405, 0.05), ball("nav6", ax - 0.24, ay - 0.082, 0.47, 0.018, 0), ball("cor6", ax + 0.2, ay, 0.32, 0.04), rod([ax - 0.14, ay - 0.14, 0.34], [ax - 0.14, ay + 0.14, 0.34], 0.018, 0.018, "cor6", 6), ...[-0.06, 0.06].map((d) => rod([ax - 0.17, ay + d, 0.48], [ax - 0.14, ay + d * 1.5, 0.62], 0.035, 0.006, "cor6B", 5)), box("cor6", 0.14, 0.16, 0.035, ax + 0.02, ay, 0.36));
  // blocks, a ball, a bench and greens
  out.push(box("azu6", 0.14, 0.14, 0.14, -0.34, -0.68, 0.03, 0.4), box("och6", 0.11, 0.11, 0.11, -0.33, -0.67, 0.17, -0.2), box("cor6", 0.12, 0.12, 0.12, -0.19, -0.76, 0.03, -0.5), ball("red6", 0.34, -0.7, 0.11, 0.085), ball("shell6C", 0.32, -0.75, 0.15, 0.03, 0), ...bench(0.34, 130, 220, -0.3, -0.18, "azu6"), ...planter(-0.68, 0.72, 0, 0.13, rng), ...planter(0.74, 0.74, 0, 0.14, rng, "yellow"), ...planter(-0.72, -0.68, 0, 0.11, rng));
  return out;
}

// ---------- the open-air cinema ----------
function cinema(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", round([-0.98, 0.98, -0.98, 0.98], 0.36), 0, 0.012), slab("slab6", round([-0.92, 0.92, -0.92, 0.92], 0.32), 0, 0.022), slab("min6B", round([-0.19, 0.19, -0.9, 0.34], 0.04), 0, 0.028)];
  // the curved screen: its shell, the picture of a sunset over the sea
  const n = 12, yAt = (x: number) => 0.72 - 0.2 * (x / 0.85) ** 2, hill = [0.3, 0.42, 0.5, 0.4, 0.27, 0.2, 0.16, 0.18, 0.27, 0.36, 0.3, 0.22];
  out.push(cyl("shell6B", 0.14, 0.18, -0.76, yAt(0.76), 0, 12), cyl("shell6B", 0.14, 0.18, 0.76, yAt(0.76), 0, 12));
  for (let i = 0; i < n; i++) {
    const x0 = -0.84 + i * 0.14, x1 = x0 + 0.14, y0 = yAt(x0), y1 = yAt(x1), top = (x: number) => 1.45 + 0.16 * (1 - (x / 0.84) ** 2);
    const quad = (role: string, d0: number, d1: number, za: number, zb: number, zc = za, zd = zb) => out.push({ shape: "hull", role, planes: hull([[x0, y0 + d0, za], [x1, y1 + d0, zc], [x0, y0 + d1, za], [x1, y1 + d1, zc]], [[x0, y0 + d0, zb], [x1, y1 + d0, zd], [x0, y0 + d1, zb], [x1, y1 + d1, zd]]) });
    quad("shell6", 0, 0.1, 0.22, top(x0), 0.22, top(x1));
    quad("shell6C", -0.05, 0.13, top(x0), top(x0) + 0.09, top(x1), top(x1) + 0.09);
    quad("shell6C", -0.05, 0.13, 0.22, 0.34);
    quad("glow6", -0.056, -0.05, 0.27, 0.3);
    // sky in bands, the hills, the water
    const sky = top(Math.max(Math.abs(x0), Math.abs(x1))) - 0.06;
    quad("glass6C", -0.02, 0, 1.18, sky), quad("ice6", -0.02, 0, 0.96, 1.18), quad("lit6", -0.02, 0, 0.8, 0.96), quad("amb6", -0.02, 0, 0.66, 0.8);
    quad(i % 4 === 2 ? "glow6" : "azu6", -0.022, -0.02, 0.4, 0.66);
    if (i < 4 || i > 7) quad(i < 4 ? "leaf" : "min6B", -0.034, -0.022, 0.62, 0.66 + hill[i] * 0.8);
    // behind: a coral band, a ribbon of light, ribs
    quad("cor6", 0.1, 0.115, 0.95, 1.18), quad("shell6C", 0.115, 0.122, 1.04, 1.09), quad(i % 3 ? "glass6" : "lit6", 0.1, 0.112, 0.5, 0.78);
  }
  for (let i = 0; i <= 4; i++) { const x = -0.84 + i * 0.42; out.push(rod([x, yAt(x) + 0.13, 0], [x, yAt(x) + 0.12, 1.45], 0.028, 0.022, "chr6", 6)); }
  // the sun and its path on the water, a sail, the ends of the frame
  const y = yAt(0) - 0.04;
  out.push(rod([0.04, y, 0.8], [0.04, y - 0.012, 0.8], 0.21, 0.21, "cor6", 20), rod([0.04, y - 0.012, 0.8], [0.04, y - 0.018, 0.8], 0.14, 0.14, "amb6", 16), rod([0.04, y - 0.018, 0.8], [0.04, y - 0.024, 0.8], 0.075, 0.075, "lit6", 14), ...[0, 1, 2].map((i) => box("amb6", 0.26 - i * 0.08, 0.01, 0.025, 0.04, y - 0.004, 0.57 - i * 0.065)), ...flap("shell6C", [[-0.27, y - 0.01, 0.56], [-0.11, y - 0.01, 0.56], [-0.19, y - 0.01, 0.78]]), box("nav6", 0.19, 0.01, 0.035, -0.19, y - 0.01, 0.52));
  for (const x of [-0.85, 0.85]) out.push(rod([x, yAt(x) + 0.03, 0.15], [x, yAt(x) + 0.03, 1.55], 0.06, 0.06, "chr6", 10), ball("amb6", x, yAt(x) + 0.03, 1.62, 0.07));
  // the rows of curved seats that face it
  [[0.22, "cor6"], [-0.12, "och6"], [-0.46, "cor6"]].forEach(([row, role]) => {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = s * (0.29 + i * 0.19), sy = (row as number) - 0.14 * (1 - (x / 0.75) ** 2), t = x * 0.35;
      out.push(box("chr6", 0.04, 0.08, 0.07, x, sy, 0.02), box(role as string, 0.15, 0.13, 0.05, x, sy, 0.09, t), box(role as string, 0.15, 0.045, 0.17, x + Math.sin(t) * 0.07, sy - 0.075, 0.13, t), box("shell6C", 0.16, 0.055, 0.02, x + Math.sin(t) * 0.07, sy - 0.075, 0.3, t));
    }
  });
  // the projector on its stem and its little beam, lamps
  out.push(cyl("shell6B", 0.12, 0.08, 0, -0.76, 0, 12), cyl("chr6", 0.035, 0.4, 0, -0.76, 0.05, 8), rock("shell6C", 0, -0.76, 0.52, 0.11, 0.16, 0.09, () => 0.5, 0, 1), rod([0, -0.66, 0.52], [0, -0.55, 0.53], 0.05, 0.065, "nav6", 10), ball("lit6", 0, -0.545, 0.53, 0.045), ball("cor6", 0, -0.79, 0.62, 0.04));
  for (const x of [-0.76, 0.76]) out.push(rod([x, -0.72, 0], [x, -0.72, 0.5], 0.018, 0.015, "chr6", 6), cyl("shell6C", 0.04, 0.05, x, -0.72, 0.48, 10, 0.09), cyl("lit6", 0.085, 0.02, x, -0.72, 0.53, 10), ...planter(x * 1.02, 0.77, 0, 0.11, rng));
  return out;
}
/** The planes of a box whose ends are not square: its four low corners, its four high ones (x0, x1, x0, x1; near, near, far, far). */
function hull(low: number[][], high: number[][]): [number, number, number, number][] {
  const p = [...low, ...high], mid = [0, 1, 2].map((k) => p.reduce((s, v) => s + v[k], 0) / 8);
  return [[0, 1, 4], [2, 3, 6], [0, 2, 4], [1, 3, 5], [0, 1, 2], [4, 5, 6]].map(([a, b, c]) => {
    const u = [0, 1, 2].map((k) => p[b][k] - p[a][k]), v = [0, 1, 2].map((k) => p[c][k] - p[a][k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    const s = (n[0] * (p[a][0] - mid[0]) + n[1] * (p[a][1] - mid[1]) + n[2] * (p[a][2] - mid[2]) < 0 ? -1 : 1) / l, d = s * (n[0] * p[a][0] + n[1] * p[a][1] + n[2] * p[a][2]);
    return [n[0] * s, n[1] * s, n[2] * s, d];
  });
}

// ---------- small things ----------
/** A tree of light: a stem of chrome, three discs that glow. */
function thingA(rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("shell6B", 0.3, 0.07, 0, 0, 0, 16), cyl("glow6", 0.27, 0.012, 0, 0, 0.07, 16), cyl("soil6", 0.23, 0.015, 0, 0, 0.075, 16), cyl("chr6", 0.06, 0.5, 0, 0, 0.08, 10, 0.035), rod([0, 0, 0.55], [0, 0, 1.35], 0.032, 0.022, "chr6", 7), ...flowers(0, 0, 0.11, 0.2, 9, rng)];
  for (const [x, y, z, r, from, role] of [[-0.24, -0.08, 0.86, 0.19, 0.52, "cor6"], [0.22, 0.1, 1.14, 0.21, 0.7, "min6"], [-0.02, 0.02, 1.45, 0.24, 1.2, "shell6C"]] as const) out.push(...line("chr6", [[0, 0, from], [x * 0.7, y * 0.7, z - 0.16], [x, y, z - 0.04]], 0.03), cyl("shell6C", 0.05, 0.05, x, y, z - 0.07, 14, r), cyl("lit6", r, 0.03, x, y, z - 0.025, 14), cyl(role, r + 0.012, 0.04, x, y, z + 0.005, 14, 0.05), ball("glow6", x, y, z + 0.065, 0.028));
  return out;
}
/** A round bench about a small tree in blossom. */
function thingB(rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("slab6", 0.48, 0.015, 0, 0, 0, 20), cyl("shell6B", 0.3, 0.14, 0, 0, 0, 18), ...ring("wood6", 0.22, 0.43, 0.14, 0.18, 0, 360, 24), ...ring("wood6B", 0.32, 0.335, 0.18, 0.183, 0, 360, 24), ...ring("cor6", 0.18, 0.22, 0.14, 0.36, 0, 360, 24), ...ring("shell6C", 0.17, 0.23, 0.36, 0.385, 0, 360, 24), cyl("soil6", 0.18, 0.05, 0, 0, 0.28, 14), rod([0, 0, 0.3], [0, 0, 0.82], 0.042, 0.03, "wood6B", 7)];
  for (const [x, y, z, k] of [[0, 0, 0.98, 0.26], [-0.16, -0.06, 0.88, 0.15], [0.14, -0.08, 1.1, 0.15], [0.04, 0.12, 1.14, 0.13]]) out.push(rock(k > 0.2 ? "ros6" : "rose", x, y, z, k, k, k * 0.85, rng, 0.18, 1));
  for (let i = 0; i < 12; i++) out.push(ball(i % 2 ? "shell6C" : "rose", ...at(0.24, i * 67, 0.85 + (i % 5) * 0.07), 0.035, 0));
  out.push(box("azu6", 0.11, 0.08, 0.04, -0.32, -0.1, 0.18, 0.5), cyl("min6", 0.03, 0.08, 0.02, -0.34, 0.18, 8));
  return out;
}
/** Scooters at their stand, the screen that tells the way. */
function thingC(_rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", round([-0.47, 0.47, -0.36, 0.4], 0.16), 0, 0.012), slab("slab6C", round([-0.43, 0.43, -0.32, 0.36], 0.13), 0, 0.022), box("glow6", 0.62, 0.02, 0.008, -0.04, -0.24, 0.022)];
  // the rail they stand against
  for (const x of [-0.36, 0.14]) out.push(rod([x, 0.16, 0], [x, 0.16, 0.25], 0.022, 0.022, "chr6", 6));
  out.push(rod([-0.38, 0.16, 0.25], [0.16, 0.16, 0.25], 0.026, 0.026, "chr6", 6));
  for (const [x, role] of [[-0.24, "cor6"], [0.02, "min6"]] as const) {
    for (const y of [-0.15, 0.13]) out.push(rod([x - 0.028, y, 0.085], [x + 0.028, y, 0.085], 0.066, 0.066, "nav6", 12), rod([x - 0.033, y, 0.085], [x + 0.033, y, 0.085], 0.025, 0.025, "chr6", 8));
    out.push(box(role, 0.085, 0.22, 0.035, x, -0.005, 0.07), box(role, 0.075, 0.1, 0.07, x, 0.11, 0.11), beam(role, [x, -0.14, 0.1], [x, -0.1, 0.46], 0.04), rod([x - 0.09, -0.1, 0.46], [x + 0.09, -0.1, 0.46], 0.016, 0.016, "nav6", 6), ball("lit6", x, -0.135, 0.4, 0.028, 0));
  }
  // the screen on its stem, with a map
  out.push(cyl("shell6B", 0.08, 0.06, 0.3, 0.14, 0, 10), rod([0.3, 0.14, 0], [0.3, 0.14, 0.62], 0.028, 0.025, "chr6", 7), slab("shell6C", round([0.16, 0.44, 0.11, 0.18], 0.025), 0.56, 0.98), box("cor6", 0.29, 0.08, 0.035, 0.3, 0.145, 0.98), box("nav6", 0.23, 0.01, 0.32, 0.3, 0.108, 0.61), ...line("glow6", [[0.22, 0.1, 0.65], [0.25, 0.1, 0.77], [0.34, 0.1, 0.75], [0.37, 0.1, 0.87]], 0.016), ball("amb6", 0.37, 0.1, 0.88, 0.022, 0), box("min6", 0.07, 0.006, 0.05, 0.245, 0.101, 0.84), ball("glow6", 0.3, 0.145, 1.05, 0.035));
  return out;
}
const thing6: Model = { w: 1, d: 1, parts: { A: thingA, B: thingB, C: thingC } };

// ---------- the sign at the gate ----------
function sign(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", round([-0.5, 0.5, -0.24, 0.24], 0.2), 0, 0.02), slab("glow6", round([-0.45, 0.45, -0.19, 0.19], 0.16), 0, 0.03), slab("slab6C", round([-0.42, 0.42, -0.16, 0.16], 0.14), 0, 0.04)];
  // the open round arch, its line of light
  const arch = (r: number, y: number): Vec3[] => [[-r, y, 0.04], ...Array.from({ length: 15 }, (_, i): Vec3 => [-Math.cos((i / 14) * Math.PI) * r, y, 0.82 + Math.sin((i / 14) * Math.PI) * r]), [r, y, 0.04]];
  out.push(...line("shell6C", arch(0.39, 0), 0.13), ...line("glow6", arch(0.39, -0.072), 0.022), ...line("glow6", arch(0.39, 0.072), 0.022), ...line("min6", arch(0.465, 0), 0.035));
  // the round mark hung in it: a house with a domed roof, a leaf beside it
  out.push(rod([0, 0, 1.0], [0, 0, 1.17], 0.012, 0.012, "chr6", 5), rod([0, -0.03, 0.74], [0, 0.03, 0.74], 0.28, 0.28, "chr6", 24), rod([0, -0.045, 0.74], [0, 0.045, 0.74], 0.25, 0.25, "shell6", 24));
  for (const s of [-1, 1]) {
    const d = (role: string, pts: [number, number][], t: number) => drawn(role, pts.map(([a, u]): [number, number] => [-s * a, u]), "y", Math.min(s * 0.045, s * t), Math.max(s * 0.045, s * t));
    out.push(d("min6B", [[-0.17, 0.59], [0.04, 0.59], [0.04, 0.75], [-0.17, 0.75]], 0.066), d("min6", [[-0.2, 0.74], [0.07, 0.74], [0.05, 0.81], [-0.01, 0.86], [-0.065, 0.875], [-0.12, 0.86], [-0.18, 0.81]], 0.072), d("lit6", [[-0.095, 0.59], [-0.035, 0.59], [-0.035, 0.68], [-0.065, 0.71], [-0.095, 0.68]], 0.076));
    out.push(d("gre6", [[0.11, 0.61], [0.17, 0.68], [0.21, 0.77], [0.19, 0.91], [0.1, 0.84], [0.07, 0.73]], 0.07), d("min6", [[0.11, 0.62], [0.17, 0.69], [0.2, 0.77], [0.19, 0.9]], 0.076), d("shell6C", [[0.085, 0.57], [0.105, 0.57], [0.17, 0.8], [0.16, 0.81]], 0.082));
  }
  // greens and lamps at its feet, a vine on one side
  for (const x of [-0.39, 0.39]) out.push(...planter(x, -0.11, 0.03, 0.085, rng), ...planter(x * 0.92, 0.13, 0.03, 0.07, rng, "yellow"));
  for (const [i, p] of arch(0.39, 0).slice(9, 15).entries()) out.push(rock(i % 2 ? "leaf" : "leafC", p[0] + 0.02, p[1], p[2] + 0.05, 0.065, 0.085, 0.055, rng, 0.25, 0), ball(i % 2 ? "rose" : "leafB", p[0], -0.08, p[2] + (i % 3) * 0.03, 0.028, 0));
  out.push(ball("amb6", 0, 0, 1.33, 0.06));
  return out;
}

// ---------- plants ----------
/** A great round planter with its palm. */
function plantA(rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("slab6D", 0.45, 0.02, 0, 0, 0, 20), cyl("shell6B", 0.3, 0.2, 0, 0, 0.02, 20, 0.4), cyl("cor6", 0.385, 0.035, 0, 0, 0.17, 20, 0.4), cyl("shell6C", 0.42, 0.045, 0, 0, 0.22, 20), cyl("soil6", 0.35, 0.02, 0, 0, 0.255, 18), ...flowers(0, 0, 0.29, 0.31, 18, rng)];
  const trunk: Vec3[] = [[0, 0, 0.26], [0.02, 0.01, 0.6], [0.06, 0.03, 0.92], [0.12, 0.05, 1.2]];
  trunk.slice(1).forEach((p, i) => out.push(rod(trunk[i], p, 0.07 - i * 0.012, 0.055 - i * 0.012, i % 2 ? "wood6" : "wood6B", 8), cyl("wood6B", 0.066 - i * 0.012, 0.03, p[0], p[1], p[2] - 0.015, 8)));
  const [x, y, z] = trunk[3];
  for (let i = 0; i < 9; i++) {
    const a = i * 40 + 10, k = 0.36 + (i % 3) * 0.035, mid = at(k * 0.6, a, z + 0.2 - (i % 2) * 0.07, x, y), end = at(k, a, z - 0.08 - (i % 2) * 0.08, x, y), role = ["leaf", "leafC", "leafB"][i % 3];
    out.push(...flap(role, [[x, y, z], at(k * 0.55, a - 18, mid[2] - 0.03, x, y), mid]), ...flap(role, [[x, y, z], mid, at(k * 0.55, a + 18, mid[2] - 0.03, x, y)]), ...flap(role, [at(k * 0.55, a - 18, mid[2] - 0.03, x, y), end, mid]), ...flap(role, [mid, end, at(k * 0.55, a + 18, mid[2] - 0.03, x, y)]));
  }
  for (const a of [200, 300, 60]) out.push(ball("och6", ...at(0.065, a, z - 0.06, x, y), 0.05));
  return out;
}
/** Low shrubs round as bubbles, each in its ring of ivory. */
function plantB(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6", round([-0.47, 0.47, -0.47, 0.47], 0.24), 0, 0.015)];
  for (const [x, y, r, role] of [[0.12, 0.15, 0.25, "leaf"], [-0.24, -0.05, 0.17, "min6B"], [0.14, -0.25, 0.14, "leafC"], [-0.19, 0.29, 0.11, "leafB"]] as const) {
    out.push(cyl("shell6B", r, 0.1, x, y, 0, 18), ...ring("shell6C", r - 0.035, r + 0.015, 0.1, 0.13, 0, 360, 18, x, y), cyl("glow6", r + 0.006, 0.012, x, y, 0.05, 18), rock(role, x, y, 0.1 + r * 0.62, r * 0.87, r * 0.87, r * 0.82, () => 0.5, 0, 1));
    for (let i = 0; i < 4; i++) out.push(ball(i % 2 ? "shell6C" : "rose", ...at(r * 0.66, 190 + i * 40, 0.1 + r * (1.0 + (i % 2) * 0.2), x, y), 0.022, 0));
  }
  out.push(cyl("chr6", 0.018, 0.3, -0.26, -0.32, 0, 6), ball("lit6", -0.26, -0.32, 0.34, 0.055), ...flowers(0.35, -0.04, 0.04, 0.08, 5, rng));
  return out;
}
/** A ring of flowers about a little basin. */
function plantC(rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("slab6D", 0.48, 0.015, 0, 0, 0, 22), ...ring("shell6B", 0.4, 0.46, 0, 0.11, 0, 360, 22), ...ring("shell6C", 0.39, 0.47, 0.11, 0.13, 0, 360, 22), ...ring("soil6", 0.19, 0.4, 0, 0.09, 0, 360, 22), ...ring("shell6C", 0.15, 0.2, 0, 0.14, 0, 360, 18)];
  for (let i = 0; i < 40; i++) { const a = i * 9, r = 0.25 + (i % 3) * 0.055; out.push(ball(["rose", "rose", "yellow", "yellow", "cor6", "cor6", "shell6C", "ind6C"][Math.floor(i / 5)], ...at(r, a, 0.14 + rng() * 0.05), 0.045, 0)); if (i % 2) out.push(rock("leaf", ...at(0.3, a, 0.11), 0.07, 0.07, 0.05, rng, 0.25, 0)); }
  out.push(cyl("glass6", 0.15, 0.015, 0, 0, 0.1, 18), cyl("chr6", 0.03, 0.3, 0, 0, 0.1, 8), cyl("shell6C", 0.05, 0.05, 0, 0, 0.38, 14, 0.13), cyl("ice6", 0.11, 0.008, 0, 0, 0.43, 14), ball("glow6", 0, 0, 0.5, 0.045), ball("azu6", 0.11, -0.03, 0.47, 0.035), ball("azu6", 0.135, -0.05, 0.505, 0.022, 0));
  return out;
}

export const HOMES6_YARD: Record<string, Model> = {
  lagoon: one(5, 5, lagoon), gallery6: one(1, 1, gallery), garden6: one(2, 2, garden), play6: one(2, 2, play), cinema6: one(2, 2, cinema),
  thing6, sign6: one(1, 1, sign), plants6: { w: 1, d: 1, parts: { A: plantA, B: plantB, C: plantC } },
};
