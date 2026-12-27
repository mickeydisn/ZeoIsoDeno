/**
 * Homes of age 6 that stand apart: lift tower, winter garden, bistro, living pods, spiral spire, bubble houses, aerial
 * tram stop, twin towers, hive of cubes. Ivory, glass and light, gardens everywhere; chrome for ribs and posts, coral, mint and rose. Pure.
 */
import { apron, beam, box, cyl, disc, dome, drawn, lamp, type Model, moved, neck6, one, planter, polar, portal, type Primitive, Q, type Rect, ribbon, rock, rod, round, type Rng, sheet, slab, spun, TAU, turned, type Vec3 } from "./electricTools.ts";
import { stepped } from "./homes6Towers.ts";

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
const tree = (x: number, y: number, z: number, r: number, h: number, rng: Rng): Primitive[] => [rod([x, y, z], [x, y, z + h], 0.045, 0.03, "wood6B", 6), ball("leaf", x, y, z + h + r * 0.5, r, rng), ball("leafC", x - r * 0.45, y - r * 0.45, z + h + r * 0.75, r * 0.6, rng), ball("leafB", x + r * 0.5, y + r * 0.1, z + h + r * 0.25, r * 0.6, rng)];
/** A palm: its bent trunk, its fronds that fall. */
function palm(x: number, y: number, z: number, h: number, k: number, rng: Rng): Primitive[] {
  const top: Vec3 = [x + 0.12 * k, y + 0.05 * k, z + h], mid: Vec3 = [x + 0.03 * k, y, z + h * 0.55], out: Primitive[] = [rod([x, y, z], mid, 0.065 * k, 0.05 * k, "wood6", 7), rod(mid, top, 0.05 * k, 0.035 * k, "wood6B", 7)];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rng(), at = (d: number, up: number, s = 0): Vec3 => [top[0] + Math.cos(a) * d * k - Math.sin(a) * s * k, top[1] + Math.sin(a) * d * k + Math.cos(a) * s * k, top[2] + up * k], role = i % 2 ? "leaf" : "leafC";
    out.push(...leaf(role, [top, at(0.24, 0.17, 0.1), at(0.26, 0.19), at(0.24, 0.17, -0.1)]), ...leaf(role, [at(0.24, 0.17, 0.1), at(0.52, -0.05), at(0.24, 0.17, -0.1), at(0.26, 0.19)]));
  }
  return [...out, ball("och6", top[0], top[1], top[2] - 0.05 * k, 0.07 * k, rng)];
}
/** A round bed of ivory with its shrubs and flowers. */
const bed = (x: number, y: number, r: number, rng: Rng, flower = "rose"): Primitive[] => [cyl("shell6B", r, 0.12, x, y, 0, 12), cyl("soil6", r * 0.85, 0.02, x, y, 0.12, 12), ...[0, 1, 2, 3].map((i) => ball(i % 2 ? "leaf" : "leafC", x + Math.cos(i * 1.7) * r * 0.45, y + Math.sin(i * 1.7) * r * 0.45, 0.19, r * 0.42, rng)), ...[0, 1, 2].map((i) => ball(flower, x + Math.cos(i * 2.2 + 3) * r * 0.55, y + Math.sin(i * 2.2 + 3) * r * 0.55, 0.19 + r * 0.38, r * 0.14, rng, 0))];
/** A ribbon of windows on the side `s` (0 N, 1 E, 2 S, 3 W) of a rectangle whose corners have the radius `r`. */
function face(s: number, [x0, x1, y0, y1]: Rect, r: number, z: number, h: number, seed = 1, lit = 0.4): Primitive[] {
  const [a, b, y] = s === 0 ? [x0, x1, y0] : s === 1 ? [y0, y1, -x1] : s === 2 ? [-x1, -x0, -y1] : [-y1, -y0, x0];
  return turned(ribbon(a + r * 0.75, b - r * 0.75, y - 0.01, z, h, 0.22, lit, seed), s * Q);
}
/** A round window that looks along `n` out of the point p. */
function porthole(p: Vec3, n: Vec3, r: number, rim = "chr6", fill = "lit6"): Primitive[] {
  const l = Math.hypot(...n), at = (d: number): Vec3 => [p[0] + (n[0] / l) * d, p[1] + (n[1] / l) * d, p[2] + (n[2] / l) * d];
  return [rod(at(-0.09), at(0.04), r * 1.22, r * 1.22, rim, 12), rod(at(0.04), at(0.052), r, r, fill, 12), beam("chr6", [at(0.06)[0], at(0.06)[1], at(0.06)[2] - r], [at(0.06)[0], at(0.06)[1], at(0.06)[2] + r], 0.022)];
}
/** A bench of pale wood, its seat along x. */
const bench = (x: number, y: number, z: number, w: number, turn = 0): Primitive[] => moved(turned([box("chr6", 0.04, 0.16, 0.13, -w / 2 + 0.05, 0, 0), box("chr6", 0.04, 0.16, 0.13, w / 2 - 0.05, 0, 0), box("wood6", w, 0.19, 0.04, 0, 0, 0.13), box("wood6B", w, 0.04, 0.14, 0, 0.11, 0.19)], turn), x, y, z);

// ---------- the lift tower ----------
function lift(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-0.97, 0.97, -0.97, 0.97], 0.4, "slab6C", "min6")];
  // the house: stacked floors, each one set back a little, its terrace a garden
  for (let f = 0; f < 7; f++) {
    const z = 0.04 + f * 0.62, k = f % 2 ? 0.1 : 0, rect: Rect = [0.0 + k, 0.93 - k * 0.3, -0.5 + k * 1.6, 0.66], r = 0.27;
    out.push(slab(f % 2 ? "glass6" : "glass6B", round(rect, r, -0.06), z, z + 0.48), slab("shell6", round(rect, r, 0.02), z + 0.48, z + 0.62));
    for (const s of [0, 1, 2, 3]) out.push(...face(s, round_(rect, -0.05), r, z + 0.06, 0.4, f * 3 + s));
    if (f) {
      const role = ["cor6", "ros6", "min6", "cor6"][(f - 1) % 4];
      out.push(slab(role, round(rect, r, 0.035), z, z + 0.08));
      if (f % 2) out.push(box(role, rect[1] - rect[0] - 0.3, 0.1, 0.12, (rect[0] + rect[1]) / 2, -0.52, z), ...[0, 1, 2, 3].map((i) => ball(i % 2 ? "leaf" : "leafC", rect[0] + 0.18 + i * 0.18, -0.52, z + 0.18, 0.1, rng)));
    }
  }
  const T = 0.04 + 7 * 0.62;
  out.push(slab("leafB", round([0.05, 0.88, -0.42, 0.6], 0.25), T, T + 0.04), ...tree(0.6, 0.3, T, 0.17, 0.2, rng), ...tree(0.3, -0.12, T, 0.11, 0.1, rng), ...planter(0.72, -0.18, T, 0.12, rng));
  // the tower of glass: open to the front, its panes behind, the cabin lit inside
  const [tx, ty, R, H] = [-0.42, -0.2, 0.39, 6], at = (a: number, z: number, r = R): Vec3 => [tx + Math.cos(a) * r, ty + Math.sin(a) * r, z];
  out.push(cyl("shell6B", R + 0.08, 0.22, tx, ty, 0, 16), cyl("glow6", R + 0.095, 0.035, tx, ty, 0.14, 16));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.26, b = a + TAU / 12;
    if (Math.sin(a + 0.26) + Math.cos(a + 0.26) > -0.15) out.push(...leaf(i % 2 ? "glass6" : "glass6C", [at(a, 0.22), at(b, 0.22), at(b, H), at(a, H)], 0.012));
    if (i % 2 === 0) out.push(rod(at(a, 0.2), at(a, H), 0.022, 0.022, "chr6", 5));
  }
  for (let z = 0.95; z <= H; z += 0.88) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.26; out.push(beam("chr6", at(a, z, R + 0.01), at(a + TAU / 12, z, R + 0.01), 0.055)); }
  out.push(rod([tx + 0.1, ty + 0.1, 0.2], [tx + 0.1, ty + 0.1, H], 0.03, 0.03, "glow6", 6));
  // the cabin and who rides it
  out.push(cyl("cor6", 0.27, 0.1, tx, ty, 1.86, 12), cyl("lit6", 0.23, 0.42, tx, ty, 1.96, 12), cyl("cor6", 0.27, 0.09, tx, ty, 2.38, 12, 0.18), ...[3.1, 3.9, 4.7].map((a) => box("chr6", 0.025, 0.025, 0.42, tx + Math.cos(a) * 0.235, ty + Math.sin(a) * 0.235, 1.96, a)), box("nav6", 0.08, 0.07, 0.24, ...at(3.9, 1.98, 0.24), 3.9), ball("ros6", ...at(3.9, 2.27, 0.24), 0.05, rng, 0));
  // the crown: an ivory cap, a little lookout dome
  out.push(cyl("shell6C", R + 0.09, 0.12, tx, ty, H, 16), cyl("cor6", R + 0.11, 0.04, tx, ty, H + 0.04, 16), cyl("glow6", 0.34, 0.02, tx, ty, H + 0.06, 16), cyl("lit6", 0.3, 0.1, tx, ty, H + 0.08, 16));
  // the footbridges of glass out of its back
  for (const z of [1.5, 2.8]) {
    const x = tx - 0.02, y0 = ty + R - 0.04, y1 = 1.35, L = y1 - y0;
    out.push(box("shell6", 0.34, L, 0.08, x, (y0 + y1) / 2, z - 0.08), box("glow6", 0.36, L, 0.02, x, (y0 + y1) / 2, z - 0.06), drawn("glass6C", [[x - 0.16, z + 0.34], [x - 0.09, z + 0.43], [x + 0.09, z + 0.43], [x + 0.16, z + 0.34]], "y", y0, y1));
    for (let i = 0; i <= 3; i++) { const y = y0 + 0.05 + (i * (L - 0.1)) / 3; out.push(box("chr6", 0.035, 0.035, 0.34, x - 0.155, y, z), box("chr6", 0.035, 0.035, 0.34, x + 0.155, y, z), box("chr6", 0.34, 0.035, 0.035, x, y, z + 0.425)); }
    out.push(box("glass6", 0.02, L, 0.2, x + 0.155, (y0 + y1) / 2, z), box("chr6", 0.025, L, 0.025, x - 0.155, (y0 + y1) / 2, z + 0.16), box("min6", 0.38, 0.06, 0.5, x, y1 - 0.02, z - 0.09), box("lit6", 0.26, 0.062, 0.36, x, y1 - 0.018, z));
  }
  // the round entrance and its canopy, the passage at the back
  out.push(...portal(tx, ty - R - 0.04, 0.32, 0.52, "cor6"), slab("cor6", disc(0.27, tx, ty - R - 0.06), 0.68, 0.73), slab("shell6C", disc(0.21, tx, ty - R - 0.06), 0.73, 0.77), ...neck6(0.3, 0.6, 2, "chr6"));
  out.push(...planter(0.3, -0.76, 0, 0.14, rng), ...planter(0.72, -0.74, 0, 0.14, rng, "yellow"), ...lamp(-0.82, 0.55, 1.0, 0.2), ...bed(-0.74, -0.74, 0.17, rng));
  return out;
}
/** A rectangle grown by g. */
function round_([x0, x1, y0, y1]: Rect, g: number): Rect { return [x0 - g, x1 + g, y0 - g, y1 + g]; }

// ---------- the winter garden ----------
function winter(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.45, 1.45, -1.45, 1.45], 0.55, "slab6C", "min6")];
  const X0 = -1.12, X1 = 1.22, C = 0.16, HW = 1.08, Z = 0.36, RISE = 1.7;
  // the low wall of ivory, its line of light, the soil and the walk inside
  const wall: Rect = [X0, X1, C - HW, C + HW];
  out.push(slab("shell6B", round(wall, 0.2, 0.06), 0, Z - 0.1), slab("glow6", round(wall, 0.2, 0.075), Z - 0.1, Z - 0.07), slab("shell6C", round(wall, 0.2, 0.08), Z - 0.07, Z - 0.02), slab("soil6", round(wall, 0.18, -0.03), Z - 0.02, Z), box("slab6C", X1 - X0 - 0.2, 0.36, 0.015, 0.05, C - 0.28, Z));
  // the faceted arches and their purlins
  const arc: [number, number][] = [[-1, 0], [-0.93, 0.44], [-0.72, 0.76], [-0.4, 0.95], [0, 1], [0.4, 0.95], [0.72, 0.76], [0.93, 0.44], [1, 0]], p = (x: number, i: number): Vec3 => [x, C + arc[i][0] * HW, Z - 0.03 + arc[i][1] * RISE];
  const bays = 4, xs = Array.from({ length: bays + 1 }, (_, i) => X0 + 0.03 + ((X1 - X0 - 0.06) * i) / bays);
  for (const x of xs) for (let i = 0; i < 8; i++) out.push(beam(x === xs[0] || x === xs[bays] ? "shell6C" : "chr6", p(x, i), p(x, i + 1), x === xs[0] || x === xs[bays] ? 0.09 : 0.05));
  for (let i = 1; i < 8; i++) out.push(beam(i === 4 ? "min6" : "chr6B", p(X0, i), p(X1, i), i === 4 ? 0.09 : 0.028));
  // the panes: behind, and a few high ones; the far end closed
  for (let b = 0; b < bays; b++) for (let i = 3; i < 8; i++) if (i >= 4 || (i + b) % 2 === 0 && b % 2 === 1) out.push(...leaf((i + b) % 2 ? "glass6" : "glass6C", [p(xs[b], i), p(xs[b + 1], i), p(xs[b + 1], i + 1), p(xs[b], i + 1)], 0.012));
  for (let i = 0; i < 8; i++) out.push(...leaf(i % 2 ? "glass6" : "glass6B", [[X1, C, Z], p(X1, i), p(X1, i + 1)], 0.012));
  for (let i = 1; i < 8; i += 1) out.push(beam("chr6", [X1 + 0.02, C, Z], p(X1 + 0.02, i), 0.035));
  const P = X1 + 0.02;
  out.push(box("shell6C", 0.06, 2 * HW * 0.93, 0.09, P, C, Z + 0.7), box("min6", 0.07, 2 * HW * 0.93, 0.035, P, C, Z + 0.66), ...porthole([P + 0.02, C, Z + 1.08], [1, 0, 0], 0.22, "min6"), ...porthole([P + 0.02, C - 0.5, Z + 0.33], [1, 0, 0], 0.13, "cor6"), ...porthole([P + 0.02, C + 0.5, Z + 0.33], [1, 0, 0], 0.13, "cor6"), ...bed(1.33, C - 0.6, 0.11, rng), ...bed(1.33, C + 0.1, 0.11, rng, "yellow"), ...bed(1.33, C + 0.7, 0.11, rng, "cor6"));
  // the great plants: palms, a banana clump, shrubs
  out.push(...palm(0.45, C + 0.35, Z, 1.05, 0.95, rng), ...palm(-0.45, C + 0.45, Z, 0.75, 0.85, rng), ...palm(0.9, C - 0.35, Z, 0.55, 0.62, rng), ...tree(0.05, C + 0.72, Z, 0.22, 0.45, rng));
  for (let i = 0; i < 16; i++) { const x = X0 + 0.22 + (i % 8) * 0.28, y = i < 8 ? C + 0.82 - (i % 2) * 0.12 : C - 0.82 + (i % 3) * 0.06; out.push(ball(["leaf", "leafC", "leafB"][i % 3], x, y, Z + 0.09, i < 8 ? 0.17 : 0.11, rng)); if (i % 2) out.push(ball(["rose", "yellow", "cor6"][i % 3], x + 0.06, y - 0.08, Z + 0.2, 0.045, rng, 0)); }
  // the pond with its lilies, a bench, a lit globe
  out.push(cyl("shell6C", 0.43, 0.08, -0.35, C - 0.1, Z - 0.01, 16), cyl("water", 0.36, 0.02, -0.35, C - 0.1, Z + 0.06, 16), ...[[-0.5, -0.2], [-0.25, 0.06], [-0.18, -0.22]].map(([x, y]) => cyl("leafC", 0.07, 0.015, x, C + y, Z + 0.08, 8)), ball("ros6", -0.25, C + 0.06, Z + 0.13, 0.04, rng, 0), ...bench(0.4, C - 0.05, Z, 0.45, Q * 3), rod([-0.85, C - 0.3, Z], [-0.85, C - 0.3, Z + 0.5], 0.022, 0.02, "chr6", 6), ball("lit6", -0.85, C - 0.3, Z + 0.56, 0.1, rng, 0), rod([0.3, C - 0.45, Z], [0.3, C - 0.45, Z + 0.35], 0.02, 0.02, "chr6", 6), ball("lit6", 0.3, C - 0.45, Z + 0.4, 0.08, rng, 0));
  // the door of its west end, its steps and its porch
  const door: Primitive[] = [...portal(0, 0, 0.42, 0.72, "min6"), slab("shell6C", round([-0.34, 0.34, -0.22, 0.03], 0.12), 0.84, 0.9), slab("min6", round([-0.36, 0.36, -0.24, 0.03], 0.12), 0.9, 0.93)];
  out.push(...moved(turned(door, 3 * Q), X0 - 0.09, C, 0));
  // beds along the front, lamps, pots
  out.push(...bed(-0.7, -1.18, 0.19, rng), ...bed(-0.2, -1.22, 0.16, rng, "yellow"), ...bed(0.3, -1.18, 0.2, rng), ...bed(0.85, -1.2, 0.17, rng, "cor6"), ...lamp(-1.28, -1.05, 0.95), ...lamp(1.3, -1.1, 0.95, -0.22), ...planter(-1.3, 1.15, 0, 0.13, rng));
  return out;
}

// ---------- the bistro ----------
/** A round table with its two stools under a parasol of two colours. */
function table(x: number, y: number, role: string, rng: Rng): Primitive[] {
  const out: Primitive[] = [rod([x, y, 0], [x, y, 0.72], 0.022, 0.02, "chr6", 6), cyl("shell6C", 0.17, 0.035, x, y, 0.24, 12), cyl("chr6", 0.09, 0.02, x, y, 0.02, 10)];
  const top: Vec3 = [x, y, 0.8], rim = (i: number): Vec3 => [x + Math.cos((i / 10) * TAU) * 0.33, y + Math.sin((i / 10) * TAU) * 0.33, 0.64];
  for (let i = 0; i < 10; i++) out.push(...leaf(i % 2 ? role : "shell6C", [top, rim(i), rim(i + 1)], 0.018));
  for (const a of [3.5, 0.4]) { const sx = x + Math.cos(a) * 0.27, sy = y + Math.sin(a) * 0.27; out.push(cyl("chr6", 0.025, 0.15, sx, sy, 0, 6), cyl(role, 0.075, 0.035, sx, sy, 0.15, 10)); }
  return [...out, cyl("ivory", 0.035, 0.06, x + 0.06, y - 0.05, 0.275, 8), cyl("cor6B", 0.028, 0.08, x - 0.07, y + 0.02, 0.275, 8), ball("glow6", x, y, 0.83, 0.035, rng, 0)];
}
function bistro(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.47, 1.47, -0.97, 0.97], 0.45, "slab6C", "min6")];
  // the low house, its corners round, windows behind
  const house: Rect = [-1.25, 1.25, 0.18, 0.86], r = 0.34;
  out.push(slab("shell6B", round(house, r), 0, 0.22), slab("glass6B", round(house, r, -0.05), 0.22, 0.74), slab("shell6C", round(house, r, 0.02), 0.74, 0.9), slab("min6", round(house, r, 0.035), 0.74, 0.79));
  for (const s of [0, 1, 2, 3]) out.push(...face(s, house, r, 0.3, 0.4, s + 2, s ? 0.45 : 0.8));
  out.push(...moved(turned(portal(0, 0, 0.34, 0.6, "cor6"), 2 * Q), -0.6, 0.86), box("cor6", 0.9, 0.05, 0.16, 0.4, 0.88, 0.05));
  // the counter and its stools
  out.push(slab("cor6", round([-1.0, 0.7, -0.03, 0.2], [0, 0.12, 0, 0.12]), 0.02, 0.34), slab("shell6C", round([-1.03, 0.73, -0.07, 0.2], [0, 0.14, 0, 0.14]), 0.34, 0.39), box("glow6", 1.55, 0.02, 0.025, -0.15, -0.04, 0.09));
  for (let i = 0; i < 5; i++) out.push(cyl("chr6", 0.022, 0.2, -0.85 + i * 0.34, -0.16, 0, 6), cyl("min6", 0.075, 0.04, -0.85 + i * 0.34, -0.16, 0.2, 10));
  for (let i = 0; i < 7; i++) out.push(cyl(["ivory", "cor6B", "min6B", "och6"][i % 4], 0.035, 0.1, -0.85 + i * 0.22, 0.06, 0.39, 8));
  out.push(cyl("chr6", 0.1, 0.19, 0.58, 0.07, 0.39, 10), cyl("cor6", 0.11, 0.04, 0.58, 0.07, 0.58, 10));
  // the wavy canopy on its thin posts
  const n = 22, x = (i: number) => -1.38 + (2.76 * i) / n, z = (i: number) => 1.06 + 0.11 * Math.sin((i / n) * TAU * 2.5);
  for (let i = 0; i < n; i++) {
    const q = (a: number, b: number): [number, number][] => [[x(i), z(i) + a], [x(i + 1), z(i + 1) + a], [x(i + 1), z(i + 1) + b], [x(i), z(i) + b]];
    out.push(drawn("shell6C", q(0, 0.07), "y", 0.04, 0.9), drawn("cor6", q(-0.025, 0.045), "y", 0, 0.05), drawn("glow6", q(-0.012, 0.006), "y", 0.05, 0.14));
    if (i % 4 === 1) out.push(drawn("min6", q(0.068, 0.082), "y", 0.08, 0.86));
  }
  for (const px of [-1.18, -0.4, 0.4, 1.18]) out.push(rod([px, 0.04, 0], [px, 0.04, 1.1], 0.024, 0.02, "chr6", 7));
  // the giant cup of neon on the roof: saucer, coral cup, handle, steam of light
  const cx = -0.45, cy = 0.52, lift = 0.1;
  const n0 = out.length;
  out.push(cyl("chr6", 0.08, 0.2, cx, cy, 1.0, 8), cyl("shell6C", 0.44, 0.07, cx, cy, 1.17, 18), cyl("min6", 0.46, 0.03, cx, cy, 1.19, 18));
  out.push(...spun([[0.2, 1.24], [0.31, 1.38], [0.35, 1.76]], 16, () => "cor6", cx, cy), cyl("glow6", 0.352, 0.045, cx, cy, 1.55, 16), cyl("shell6C", 0.37, 0.06, cx, cy, 1.73, 16), cyl("wood6B", 0.31, 0.012, cx, cy, 1.79, 16));
  const hd: Vec3[] = [[cx + 0.31, cy, 1.69], [cx + 0.53, cy - 0.04, 1.66], [cx + 0.56, cy - 0.04, 1.49], [cx + 0.29, cy, 1.38]];
  for (let i = 0; i < 3; i++) out.push(beam("cor6", hd[i], hd[i + 1], 0.085));
  for (const [dx, h] of [[-0.15, 0.4], [0.03, 0.54], [0.19, 0.36]]) for (let j = 0; j < 4; j++) { const at = (t: number): Vec3 => [cx + dx + Math.sin(t * 6) * 0.07, cy, 1.84 + t * h]; out.push(beam("glow6", at(j / 4), at((j + 1) / 4), 0.04)); }
  out.push(...moved(out.splice(n0), 0, 0, lift));
  // the board of the day, the little pipe of the kitchen
  out.push(cyl("chr6", 0.1, 0.4, 0.85, 0.6, 1.0, 10), cyl("min6", 0.15, 0.05, 0.85, 0.6, 1.4, 10), box("nav6", 0.04, 0.26, 0.34, 1.33, -0.14, 0.06), box("amb6", 0.042, 0.18, 0.04, 1.33, -0.14, 0.28), box("glow6", 0.042, 0.14, 0.03, 1.33, -0.14, 0.18));
  // the terrace
  out.push(...table(-1.08, -0.6, "cor6", rng), ...table(0.3, -0.65, "min6", rng), ...table(1.08, -0.38, "cor6", rng), ...planter(1.3, -0.77, 0, 0.11, rng), ...planter(-1.34, 0.02, 0, 0.11, rng, "yellow"), ...planter(1.33, 0.3, 0, 0.11, rng), ...lamp(-0.55, -0.85, 0.75, 0.14));
  return out;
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

// ---------- the spire ----------
function spire(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.45, 1.45, -1.45, 1.45], 0.9, "slab6C", "min6")];
  const F = 0.6, N_F = 10, rad = (z: number) => 1.12 - z * 0.055;
  out.push(cyl("shell6B", 1.14, 0.1, 0, 0, 0, 20));
  // ten full floors that narrow slowly
  for (let f = 0; f < N_F; f++) {
    const z = 0.1 + f * F, r = rad(z);
    out.push(cyl(f % 2 ? "glass6" : "glass6B", r - 0.04, F - 0.12, 0, 0, z, 16, r - 0.08), cyl("shell6C", r, 0.12, 0, 0, z + F - 0.12, 16));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + f * 0.31; out.push(box("chr6", 0.05, 0.03, F - 0.12, Math.cos(a) * (r - 0.055), Math.sin(a) * (r - 0.055), z, a)); if ((i * 7 + f * 3) % 10 < 4) out.push(box("lit6", 0.03, r * 0.42, F - 0.18, Math.cos(a + 0.31) * (r - 0.085), Math.sin(a + 0.31) * (r - 0.085), z + 0.03, a + 0.31)); }
  }
  // the terrace that turns round it, planted, all the way up
  const N = 62, dz = (5.95 - 0.68) / (N - 1);
  for (let i = 0; i < N; i++) {
    const a = 3.6 + (i / 16) * TAU, b = a + TAU / 16, z = 0.68 + i * dz, r = rad(z), o = r + 0.26;
    out.push(slab("shell6", [polar(r - 0.08, a), polar(o, a), polar(o, b), polar(r - 0.08, b)], z - 0.06, z + 0.02));
    const [p, q] = [polar(o, a), polar(o, b)];
    out.push(beam("cor6", [p[0], p[1], z + 0.04], [q[0], q[1], z + 0.126], 0.075));
    const g = polar(o - 0.12, a + 0.2);
    out.push(ball(["leaf", "leafC", "leafB"][i % 3], g[0], g[1], z + 0.13, 0.1 + (i % 4) * 0.012, rng));
    if (i % 5 === 2) out.push(ball("ros6", g[0], g[1], z + 0.24, 0.045, rng, 0));
  }
  // the bulb of glass that is the lounge
  const T = 0.1 + N_F * F, k: [number, number][] = [[0.27, T + 0.1], [0.3, T + 0.24], [0.5, T + 0.46], [0.6, T + 0.74], [0.55, T + 1.01], [0.38, T + 1.22], [0.02, T + 1.34]];
  out.push(cyl("shell6C", 0.46, 0.09, 0, 0, T, 16), cyl("chr6", 0.33, 0.06, 0, 0, T + 0.09, 14), cyl("chr6B", 0.31, 0.05, 0, 0, T + 0.15, 14));
  out.push(...spun(k, 16, (i, j) => j < 2 ? "lit6" : j === 3 ? "lit6" : i % 2 ? "glass6C" : "lit6", 0, 0));
  for (let i = 0; i < 8; i++) for (let j = 0; j + 1 < k.length; j++) { const a = (i / 8) * TAU, at = (n: number): Vec3 => [Math.cos(a) * (k[n][0] + 0.008), Math.sin(a) * (k[n][0] + 0.008), k[n][1]]; out.push(beam("chr6", at(j), at(j + 1), 0.028)); }
  out.push(cyl("cor6", 0.615, 0.055, 0, 0, T + 0.72, 16), cyl("shell6C", 0.14, 0.07, 0, 0, T + 1.31, 10), rod([0, 0, T + 1.36], [0, 0, T + 1.6], 0.018, 0.01, "chr6", 5), ball("glow6", 0, 0, T + 1.62, 0.06, rng, 0));
  // the door and the garden round its foot
  out.push(...portal(0, -1.1, 0.34, 0.5, "cor6"), slab("cor6", disc(0.3, 0, -1.13), 0.62, 0.66), ...bed(-1.05, -0.55, 0.24, rng), ...bed(0.85, -0.95, 0.27, rng, "yellow"), ...bed(-0.6, 1.1, 0.25, rng, "cor6"), ...tree(1.1, 0.65, 0, 0.23, 0.35, rng), ...tree(-1.15, 0.45, 0, 0.18, 0.25, rng), ...lamp(-0.7, -1.15, 0.85), ...bench(1.15, -0.2, 0, 0.45, Q));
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

// ---------- the aerial tram stop ----------
/** A mushroom of ivory that bears the track. */
const pillar = (x: number, y: number, h: number): Primitive[] => [cyl("slab6D", 0.34, 0.1, x, y, 0, 14), ...spun([[0.26, 0.08], [0.15, 0.4], [0.12, h - 0.55], [0.18, h - 0.3], [0.45, h - 0.07], [0.46, h]], 14, (_, k) => k === 3 ? "shell6C" : "shell6", x, y), cyl("shell6C", 0.46, 0.04, x, y, h, 14), cyl("min6", 0.475, 0.04, x, y, h - 0.06, 14), cyl("glow6", 0.14, 0.04, x, y, h * 0.55, 14)];
function tram(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.95, 1.95, -1.45, 1.45], 0.6, "slab6C", "min6")];
  const H = 1.62, yt = (x: number) => 0.66 - 0.13 * x * x + 0.13;
  out.push(...pillar(-1.3, yt(-1.3), H), ...pillar(1.3, yt(1.3), H));
  // the curved track: its deck, two rails, a line of light below
  for (let i = 0; i < 16; i++) {
    const a = -1.98 + (i * 3.96) / 16, b = a + 3.96 / 16, p = (x: number, d: number, z: number): Vec3 => [x, yt(x) + d, z];
    out.push(slab("shell6B", [[a, yt(a) - 0.24], [b, yt(b) - 0.24], [b, yt(b) + 0.24], [a, yt(a) + 0.24]], H + 0.04, H + 0.15));
    for (const d of [-0.17, 0.17]) out.push(beam("chr6", p(a, d, H + 0.19), p(b, d, H + 0.19), 0.055));
    out.push(beam("glow6", p(a, -0.25, H + 0.075), p(b, -0.25, H + 0.075), 0.035), beam("cor6", p(a, -0.245, H + 0.135), p(b, -0.245, H + 0.135), 0.03));
  }
  // the capsule tram: round at both ends, mint below, ivory above, its windows lit
  const Y = yt(0) - 0.05, Z = H + 0.27, body = (hw: number, z0: number, z1: number, r: number): [number, number][] => [[-hw + r, z0], [hw - r, z0], [hw, z0 + r * 0.9], [hw, z1 - r], [hw - r * 0.35, z1 - r * 0.3], [hw - r, z1], [-hw + r, z1], [-hw + r * 0.35, z1 - r * 0.3], [-hw, z1 - r], [-hw, z0 + r * 0.9]];
  out.push(drawn("min6", body(0.95, Z, Z + 0.34, 0.16), "y", Y - 0.3, Y + 0.3), drawn("shell6C", body(0.95, Z + 0.34, Z + 0.86, 0.3), "y", Y - 0.29, Y + 0.29), box("cor6", 1.93, 0.61, 0.045, 0, Y, Z + 0.3), box("chr6B", 1.4, 0.45, 0.08, 0, Y, Z - 0.07), box("shell6", 0.8, 0.34, 0.07, -0.05, Y, Z + 0.86), box("glow6", 0.5, 0.36, 0.02, -0.05, Y, Z + 0.89));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) { const x = -0.65 + i * 0.26; out.push(box("chr6", 0.23, 0.02, 0.29, x, Y + s * 0.3, Z + 0.405), box(i === 2 ? "glass6" : "lit6", 0.19, 0.022, 0.25, x, Y + s * 0.31, Z + 0.425)); }
    out.push(box("lit6", 0.03, 0.34, 0.27, s * 0.945, Y, Z + 0.41), box("chr6", 0.035, 0.025, 0.27, s * 0.952, Y, Z + 0.41), rod([s * 0.93, Y - 0.14, Z + 0.13], [s * 0.985, Y - 0.14, Z + 0.13], 0.07, 0.07, "amb6", 10));
  }
  for (const x of [-0.6, 0.6]) out.push(rod([x, Y - 0.26, Z - 0.02], [x, Y - 0.16, Z - 0.02], 0.11, 0.11, "nav6", 10));
  // the stop below: a platform, a roof of glass on round ribs, benches
  out.push(slab("shell6B", round([-1.55, 0.3, -0.95, 0.05], 0.3), 0.02, 0.13), slab("min6", round([-1.55, 0.3, -0.95, 0.05], 0.3, -0.07), 0.13, 0.14), box("amb6", 1.3, 0.05, 0.012, -0.62, -0.88, 0.14));
  const arc: [number, number][] = [[-1.0, 1.0], [-0.82, 1.19], [-0.55, 1.29], [-0.28, 1.27], [0.0, 1.14]], xs = [-1.42, -0.9, -0.38, 0.14];
  for (const x of xs) for (let i = 0; i < 4; i++) out.push(beam("shell6C", [x, arc[i][0], arc[i][1]], [x, arc[i + 1][0], arc[i + 1][1]], 0.06));
  for (let b = 0; b < 3; b++) for (let i = 0; i < 4; i++) if (i > 1 || b !== 1) out.push(...leaf((i + b) % 2 ? "glass6" : "glass6C", [[xs[b], arc[i][0], arc[i][1]], [xs[b + 1], arc[i][0], arc[i][1]], [xs[b + 1], arc[i + 1][0], arc[i + 1][1]], [xs[b], arc[i + 1][0], arc[i + 1][1]]], 0.012));
  out.push(box("cor6", 1.6, 0.05, 0.08, -0.64, -1.0, 0.95), box("glow6", 1.56, 0.03, 0.025, -0.64, -1.01, 0.93));
  for (const x of [-1.42, 0.14]) for (const y of [-0.85, -0.05]) out.push(rod([x, y, 0.13], [x, y, y < -0.5 ? 1.12 : 1.16], 0.03, 0.025, "chr6", 7));
  out.push(...bench(-1.0, -0.28, 0.14, 0.55), ...bench(-0.3, -0.28, 0.14, 0.55), box("nav6", 0.3, 0.04, 0.3, -0.64, -0.02, 0.55), box("lit6", 0.24, 0.042, 0.04, -0.64, -0.025, 0.74), box("glow6", 0.18, 0.042, 0.04, -0.64, -0.025, 0.64), rod([-0.64, -0.02, 0.13], [-0.64, -0.02, 0.55], 0.02, 0.02, "chr6", 5));
  // the stair up to the track, its rail of chrome
  const n = 14, sx = (i: number) => 0.34 + i * 0.09, sz = (i: number) => (i + 1) * ((H + 0.12) / n), sy = -0.2;
  for (let i = 0; i < n; i++) out.push(box("shell6C", 0.11, 0.42, 0.05, sx(i), sy, sz(i) - 0.05), box(i % 2 ? "min6" : "min6B", 0.02, 0.42, 0.07, sx(i) - 0.05, sy, sz(i) - 0.11));
  for (const d of [-0.22, 0.22]) { out.push(beam("shell6", [sx(0) - 0.05, sy + d, 0.03], [sx(n - 1), sy + d, sz(n - 1) - 0.09], 0.075), beam("chr6", [sx(0), sy + d, sz(0) + 0.34], [sx(n - 1), sy + d, sz(n - 1) + 0.34], 0.035)); for (let i = 0; i < n; i += 3) out.push(rod([sx(i), sy + d, sz(i)], [sx(i), sy + d, sz(i) + 0.34], 0.016, 0.016, "chr6", 4)); }
  out.push(box("shell6C", 0.42, yt(1.65) - sy - 0.05, 0.08, 1.72, (sy - 0.2 + yt(1.65) - 0.2) / 2, H + 0.07), rod([1.72, sy, 0], [1.72, sy, H + 0.08], 0.05, 0.05, "chr6", 8), beam("chr6", [1.92, sy - 0.2, H + 0.49], [1.92, 0.25, H + 0.49], 0.035), ...[sy - 0.18, 0.23].map((y) => rod([1.92, y, H + 0.14], [1.92, y, H + 0.5], 0.016, 0.016, "chr6", 4)));
  // the round clock on its stem
  const [cx, cy, cz] = [-1.68, -1.0, 1.42];
  out.push(rod([cx, cy, 0], [cx, cy, cz - 0.2], 0.04, 0.03, "chr6", 8), cyl("shell6B", 0.13, 0.08, cx, cy, 0, 10), rod([cx, cy - 0.07, cz], [cx, cy + 0.07, cz], 0.25, 0.25, "cor6", 16), rod([cx, cy - 0.085, cz], [cx, cy - 0.07, cz], 0.2, 0.2, "ivory", 16), beam("nav6", [cx, cy - 0.095, cz], [cx, cy - 0.095, cz + 0.15], 0.028), beam("nav6", [cx, cy - 0.095, cz], [cx + 0.11, cy - 0.095, cz], 0.028), ball("glow6", cx, cy, cz + 0.29, 0.05, rng, 0));
  // green, lamps and a ticket post
  out.push(...tree(0.0, 1.12, 0, 0.25, 0.4, rng), ...tree(-1.75, 1.05, 0, 0.18, 0.25, rng), ...tree(1.75, -1.15, 0, 0.19, 0.28, rng), ...bed(-0.6, 1.15, 0.22, rng), ...bed(0.65, 1.1, 0.2, rng, "yellow"), ...bed(0.75, -0.95, 0.28, rng), ...bed(1.3, -0.95, 0.18, rng, "cor6"), ...planter(0.35, -1.2, 0, 0.13, rng), ...lamp(1.2, -1.25, 0.9, -0.2), box("cor6", 0.14, 0.12, 0.42, 0.14, -1.18, 0), box("lit6", 0.1, 0.13, 0.1, 0.14, -1.18, 0.27));
  return out;
}

// ---------- the twin towers ----------
/** Twin: two full blocks, stepped back toward each other, joined by a sky garden over a common hall of three floors. The towers start on the hall roof. */
function twin(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.95, 1.95, -1.45, 1.45], 0.5, "slab6C", "min6")];
  // the common hall: glass on every side, a door in front, a garden on its roof (H0)
  const HR: Rect = [-1.88, 1.88, -1.36, 1.36], H0 = 2.28;
  // the ground floor, up to z 1.0
  out.push(slab("shell6B", round(HR, 0.3, 0.02), 0.03, 0.12), slab("glass6", round(HR, 0.3, -0.12), 0.12, 0.9), slab("shell6", round(HR, 0.3, 0.03), 0.9, 1.0));
  for (let d = 0; d < 4; d++) { const odd = d % 2 === 1, L = (odd ? 1.36 : 1.88) - 0.25, D = odd ? 1.88 : 1.36; out.push(...turned(ribbon(-L, L, -D + 0.11, 0.2, 0.62, 0.3, 0.4, 70 + d), d * Q)); }
  // two upper floors of 0.64 each, the same ribbons on each
  for (let f = 0; f < 2; f++) {
    const zf = 1.0 + f * 0.64;
    out.push(slab(f ? "glass6B" : "glass6", round(HR, 0.3, -0.12), zf, zf + 0.52), slab("shell6", round(HR, 0.3, 0.03), zf + 0.52, zf + 0.64), slab(f ? "shell6C" : "cor6", round(HR, 0.3, 0.05), zf, zf + 0.13));
    for (let d = 0; d < 4; d++) { const odd = d % 2 === 1, L = (odd ? 1.36 : 1.88) - 0.25, D = odd ? 1.88 : 1.36; out.push(...turned(ribbon(-L, L, -D + 0.11, zf + 0.14, 0.37, 0.3, 0.4, 80 + f * 4 + d), d * Q)); }
  }
  // the garden on the hall roof, the planters on it, the portal on the ground
  out.push(slab("leafB", round(HR, 0.3, -0.08), H0, H0 + 0.03));
  out.push(...portal(0, -1.37, 0.5, 0.62, "cor6"), ...planter(0, -1.0, H0, 0.16, rng), ...planter(0, 0.9, H0, 0.14, rng, "cor6"));
  // the two blocks, starting on the hall roof: wide bodies, the upper floors set back on a terrace of plants
  // A has five floors and one more set back; B has five floors and no more
  const A = stepped(H0, [{ at: [-1.8, -0.3, -1.15, 1.15], r: 0.3, floors: 5, lawn: true, balc: ["cor6", "shell6C"] }, { at: [-1.74, -0.55, -0.7, 1.05], r: 0.3, floors: 1, role: "ros6", lawn: true }], "cor6", rng, 71, 0.6);
  const B = stepped(H0, [{ at: [0.3, 1.8, -1.15, 1.15], r: 0.3, floors: 5, lawn: true, balc: ["min6", "shell6C"] }], "min6", rng, 72, 0.6);
  out.push(...A.body, ...B.body);
  // the crowns: a lounge of glass under a wide roof on each
  for (const [x, z, role] of [[-1.14, A.top, "cor6"], [1.14, B.top, "min6"]] as const) { const R: Rect = [x - 0.4, x + 0.4, -0.3, 0.75]; out.push(slab("lit6", round(R, 0.2, -0.05), z, z + 0.38), slab("glass6C", round(R, 0.2), z + 0.06, z + 0.36), slab("shell6C", round(R, 0.2, 0.14), z + 0.38, z + 0.46), slab(role, round(R, 0.2, 0.08), z + 0.46, z + 0.5)); }
  // the sky garden between them: a hall of glass two floors high, trees inside and on its roof
  const zg = 2.75 + 1.28, G: Rect = [-0.4, 0.4, -0.6, 0.6];
  out.push(slab("shell6C", round(G, 0, 0.04), zg, zg + 0.1), box("glass6C", 0.8, 1.1, 0.95, 0, 0, zg + 0.1), slab("shell6C", round(G, 0, 0.06), zg + 1.05, zg + 1.15), slab("leafB", round(G, 0, -0.04), zg + 1.15, zg + 1.18), box("chr6", 0.8, 1.14, 0.04, 0, 0, zg + 0.55));
  for (const d of [-1, 1]) for (const x of [-0.27, 0, 0.27]) out.push(box("chr6", 0.03, 0.03, 0.95, x, d * 0.56, zg + 0.1));
  for (const y of [-0.35, 0, 0.35]) out.push(ball(y ? "leaf" : "leafC", 0, y, zg + 1.32, 0.18, rng));
  return out;
}

// ---------- the hive ----------
/** Hive: a hill of home cubes, stacked and shifted, eight levels, each with a big window to the front and glass round. */
function hive(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.95, 1.95, -1.95, 1.95], 1.0, "slab6C", "min6")];
  // a hill of 18 cubes: 7 below, then 5, 3, 2, 1; each [x, y, half]; a cube sits on the ones under it
  const LEVELS: [number, number, number][][] = [
    [[-0.62, -0.5, 0.5], [0.1, -0.62, 0.5], [0.8, -0.42, 0.5], [-0.5, 0.3, 0.5], [0.2, 0.22, 0.5], [0.9, 0.3, 0.5], [-0.1, 0.95, 0.5]],
    [[-0.3, -0.55, 0.46], [0.5, -0.5, 0.46], [-0.2, 0.25, 0.46], [0.55, 0.25, 0.46], [0.25, 0.7, 0.46]],
    [[-0.1, -0.5, 0.42], [0.4, 0.0, 0.42], [0.35, 0.5, 0.42]],
    [[0.15, -0.1, 0.38], [0.2, 0.4, 0.38]],
    [[0.18, 0.1, 0.34]],
  ];
  const FRAME = ["cor6", "min6", "azu6", "shell6C"];
  const cubes: { x: number; y: number; hk: number; k: number; lvl: number }[] = [];
  LEVELS.forEach((row, lvl) => row.forEach(([x, y, hk], i) => cubes.push({ x, y, hk, k: lvl * 7 + i, lvl })));
  const above = (x: number, y: number, lvl: number) => LEVELS[lvl + 1]?.some(([ax, ay, ah]) => Math.abs(ax - x) < ah + 0.12 && Math.abs(ay - y) < ah + 0.12) ?? false;
  for (const { x: cx, y: cy, hk, k, lvl } of cubes) {
    const z0 = 0.03 + lvl * 0.8, z1 = z0 + 0.8, c: Primitive[] = [];
    // the shell, its band of enamel on top, a big window to the front, ribbons of glass round the other sides
    c.push(slab("shell6B", round([-hk, hk, -hk, hk], 0.25, 0.03), z0, z0 + 0.08), slab("shell6", round([-hk, hk, -hk, hk], 0.12), z0 + 0.08, z0 + 0.18), slab(k % 2 ? "glass6" : "glass6B", round([-hk, hk, -hk, hk], 0.25, -0.12), z0 + 0.18, z1 - 0.1), slab(FRAME[k % 4], round([-hk, hk, -hk, hk], 0.25, 0.05), z1 - 0.1, z1));
    c.push(box("chr6", 0.96 * hk, 0.03, 0.56, 0, -hk, z0 + 0.15), box("glass6", 0.84 * hk, 0.04, 0.44, 0, -hk - 0.01, z0 + 0.22), box("lit6", 0.2, 0.02, 0.3, 0.2 * hk, -hk - 0.02, z0 + 0.28));
    c.push(...ribbon(-hk + 0.2, -0.5 * hk, -hk + 0.11, z0 + 0.18, 0.5, 0.3, 0.4, k * 7 + 1), ...ribbon(0.5 * hk, hk - 0.2, -hk + 0.11, z0 + 0.18, 0.5, 0.3, 0.4, k * 7 + 2));
    // two sides with a big window and light, the back with a balcony rail
    for (let d = 1; d < 4; d++) c.push(...turned(ribbon(-(hk - 0.25), hk - 0.25, -hk + 0.11, z0 + 0.18, 0.5, 0.3, 0.4, k * 7 + d + 2), d * Q));
    c.push(box("slab6C", 0.8 * hk, 0.22, 0.04, 0, -hk - 0.1, z0 + 0.42), box("chr6", 0.8 * hk, 0.02, 0.14, 0, -hk - 0.2, z0 + 0.44));
    out.push(...moved(c, cx, cy));
    // plants on the roof where the cube above leaves it free, a lantern on the top cube
    const corners: [number, number][] = [[-hk + 0.25, -hk + 0.25], [hk - 0.25, hk - 0.25], [hk - 0.25, -hk + 0.25], [-hk + 0.25, hk - 0.25]];
    if (!above(cx, cy, lvl)) out.push(rock("glow6", cx, cy, z1 + 0.1, 0.1, 0.1, 0.1, rng, 0, 1), rock("leaf", cx - 0.4, cy, z1 + 0.1, 0.12, 0.12, 0.1, rng, 0.2, 0));
    else for (const [lx, ly] of corners) {
      const px = cx + lx, py = cy + ly;
      if (!LEVELS[lvl + 1].some(([ax, ay, ah]) => Math.abs(px - ax) < ah && Math.abs(py - ay) < ah)) out.push(rock(k % 2 ? "leaf" : "leafC", px, py, z1 + 0.1, 0.13, 0.13, 0.11, rng, 0.2, 0));
    }
  }
  return out;
}

export const HOMES6_APART: Record<string, Model> = { lift6: one(2, 2, lift), winter6: one(3, 3, winter), bistro6: one(3, 2, bistro), pods6: one(4, 4, pods), spire6: one(3, 3, spire), bubble6: one(3, 3, bubbles), tram6: one(4, 3, tram), twin6: one(4, 3, twin), hive6: one(4, 4, hive) };
