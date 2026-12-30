/**
 * The ornaments of the reed fishers (age 2): water and low things, long nets and boats, a tree over the pool, each on its
 * own footprint and with its own outline. Drawn about the middle of their tiles: x from -w/2 to w/2, y from -h/2 to h/2,
 * fronts to -y. Listed by outpostsDecor.ts; the outpost generator does not build them. Pure.
 */
import { box, cyl, flat, type Primitive, rock, rod, type Rng, type Vec3 } from "../../homes/homesTools.ts";
import { cone, dot, face, type P, range } from "../cut/outpostsCutShell.ts";
import type { Decor } from "../outpostsDecor.ts";

const TAU = Math.PI * 2;
/** Open water as overlapping round patches, never a square slab. */
const water = (spots: readonly (readonly [number, number, number])[]): P => spots.flatMap(([x, y, r], i) => [flat("mud", r + 0.07, 0.004 + i * 0.0003, 0.004, 14, x, y, i), flat("water", r, 0.012 + i * 0.0003, 0.006, 14, x, y, i * 2)]);
const ripple = (x: number, y: number, r: number): Primitive => flat("waterB", r, 0.024, 0.003, 9, x, y);
const reeds = (x: number, y: number, rng: Rng, n = 7, h = 0.55): P => range(n).flatMap((i) => {
  const px = x + (rng() - 0.5) * 0.24, py = y + (rng() - 0.5) * 0.24, z = h * (0.6 + rng() * 0.6), top: Vec3 = [px + (rng() - 0.5) * 0.14, py + (rng() - 0.5) * 0.14, z];
  return [rod([px, py, 0], top, 0.018, 0.007, i % 2 ? "reedG" : "reedGB", 4), ...i % 3 ? [] : [rod(top, [top[0], top[1], z + 0.11], 0.027, 0.025, "logD", 6)]];
});
const lily = (x: number, y: number, flower = false): P => [flat("reedG", 0.09, 0.028, 0.006, 9, x, y, x * 7), ...flower ? [cyl("tealB", 0.015, 0.05, x, y, 0.03, 7, 0.05), dot("flameB", x, y, 0.09, 0.018)] : []];
/** A canoe from a to b: a hollow hull, its two ends rising. */
function canoe(a: readonly [number, number], b: readonly [number, number], z: number, role = "log"): P {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
  const at = (t: number, s: number, h: number): Vec3 => [a[0] + ux * t * l - uy * s, a[1] + uy * t * l + ux * s, z + h];
  const beam = (t: number) => 0.17 * Math.sin(Math.PI * (0.08 + t * 0.84)) ** 0.7, lift = (t: number) => 0.2 * Math.abs(t * 2 - 1) ** 3;
  return range(10).flatMap((i) => {
    const t = i / 10, u = (i + 1) / 10;
    return [...face("logD", [at(t, -beam(t) * 0.6, lift(t)), at(u, -beam(u) * 0.6, lift(u)), at(u, beam(u) * 0.6, lift(u)), at(t, beam(t) * 0.6, lift(t))], 0.03),
      ...[-1, 1].flatMap((k) => [...face(role, [at(t, k * beam(t) * 0.6, lift(t)), at(u, k * beam(u) * 0.6, lift(u)), at(u, k * beam(u), 0.15 + lift(u)), at(t, k * beam(t), 0.15 + lift(t))], 0.035),
        rod(at(t, k * beam(t), 0.155 + lift(t)), at(u, k * beam(u), 0.155 + lift(u)), 0.022, 0.022, "cut", 5)])];
  });
}
const paddle = (a: Vec3, b: Vec3): P => [rod(a, b, 0.016, 0.016, "cut", 5), rock("logB", b[0], b[1], b[2], 0.035, 0.035, 0.09, () => 0.5, 0, 1)];
/** A fish trap lying along a to b: hoops narrowing and their ribs. */
function trap(a: Vec3, b: Vec3, r: number): P {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1]) || 1, px = -d[1] / l, py = d[0] / l;
  const at = (t: number, i: number): Vec3 => { const k = r * (1 - t * 0.82), q = i / 9 * TAU; return [a[0] + d[0] * t + px * Math.cos(q) * k, a[1] + d[1] * t + py * Math.cos(q) * k, a[2] + d[2] * t + Math.sin(q) * k]; };
  return [...[0, 0.34, 0.66, 1].flatMap((t) => range(9).map((i) => rod(at(t, i), at(t, i + 1), 0.014, 0.014, "reedD", 4))), ...range(9).map((i) => rod(at(0, i), at(1, i), 0.01, 0.01, i % 2 ? "reed" : "reedC", 4))];
}
const basket = (x: number, y: number, z: number, full = "fish"): P => [cyl("reedB", 0.1, 0.17, x, y, z, 10, 0.13), cyl("reedD", 0.136, 0.028, x, y, z + 0.16, 10), cyl(full, 0.1, 0.035, x, y, z + 0.17, 9, 0.05)];

/** The fish weir: two long wings of stakes closing on the round chamber, open water, one canoe working it. */
const weir = (rng: Rng): P => {
  const out: P = [...water([[0, 0.1, 1.3], [-0.6, -0.7, 0.7], [0.7, 0.6, 0.72]])];
  const fence = (a: [number, number], b: [number, number], n: number) => {
    for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; out.push(rod([x, y, 0], [x + (rng() - 0.5) * 0.04, y, 0.34 + rng() * 0.12], 0.025, 0.018, i % 2 ? "reed" : "reedB", 5)); }
    out.push(rod([a[0], a[1], 0.22], [b[0], b[1], 0.22], 0.016, 0.016, "reedD", 4));
  };
  fence([-1.38, -1.3], [-0.16, 0.22], 20); fence([1.38, -1.3], [0.16, 0.22], 20);
  const at = (i: number): [number, number] => [Math.cos(-Math.PI / 2 + i / 16 * TAU) * 0.6, 0.78 + Math.sin(-Math.PI / 2 + i / 16 * TAU) * 0.58];
  for (let i = 1; i < 15; i += 1) fence(at(i), at(i + 1), 3);
  for (let i = 0; i < 9; i++) { const x = (rng() - 0.5) * 0.7, y = 0.78 + (rng() - 0.5) * 0.7; out.push(rock("fish", x, y, 0.03, 0.09, 0.028, 0.016, rng, 0.05, 1), ripple(x + 0.06, y, 0.04)); }
  out.push(...canoe([0.42, -0.55], [1.25, -0.18], 0.04), ...paddle([0.7, -0.42, 0.18], [1.0, -0.72, 0.03]), ...basket(0.84, -0.36, 0.1), ...trap([-0.85, -0.55, 0.14], [-0.55, -1.05, 0.14], 0.17), ...reeds(-1.15, 0.7, rng, 11, 0.8), ...reeds(1.2, 0.95, rng, 9, 0.7), ...reeds(-0.9, 1.2, rng, 8, 0.6), ...lily(1.0, 0.1, true), ...lily(-1.0, -0.1), ripple(0, -0.9, 0.16));
  return out;
};
/** The great reed boat on the stocks: a long crescent of bound bundles, prow and stern curled high. */
const reedBoat = (rng: Rng): P => {
  const out: P = [], N = 18;
  const zk = (t: number) => 0.3 + 0.95 * Math.abs(t * 2 - 1) ** 3.2, wk = (t: number) => 0.08 + 0.3 * Math.sin(Math.PI * t) ** 0.6;
  const at = (t: number, s: number, h = 0): Vec3 => [-1.34 + t * 2.68, s * wk(t), zk(t) + h];
  for (const x of [-0.6, 0, 0.6]) out.push(...[-1, 1].map((k) => rod([x, k * 0.46, 0], [x, k * 0.2, 0.34], 0.045, 0.04, "greyD", 6)), rod([x, -0.44, 0.2], [x, 0.44, 0.2], 0.035, 0.035, "greyD", 6));
  for (let i = 0; i < N; i++) {
    const t = i / N, u = (i + 1) / N;
    for (const [s, h, r, role] of [[-1, 0.16, 0.11, "reed"], [1, 0.16, 0.11, "reed"], [-0.55, 0.04, 0.11, "reedB"], [0.55, 0.04, 0.11, "reedB"], [0, 0, 0.11, "reedC"]] as const) out.push(rod(at(t, s, h), at(u, s, h), r * (0.45 + wk(t) * 1.4), r * (0.45 + wk(u) * 1.4), role, 7));
    if (i % 3 === 1) out.push(...[-1, 1].map((k) => rod(at(t, k * 1.3, 0.2), at(t, 0, -0.1), 0.022, 0.022, "reedD", 5)));
  }
  for (const t of [0, 1]) { const [x, , z] = at(t, 0, 0.16), k = t ? 1 : -1; out.push(rod([x, 0, z], [x + k * 0.04, 0, z + 0.28], 0.07, 0.05, "reed", 7), rod([x + k * 0.04, 0, z + 0.28], [x - k * 0.16, 0, z + 0.42], 0.05, 0.03, "reedC", 7), dot("teal", x - k * 0.18, 0, z + 0.42, 0.05)); }
  out.push(...[-0.95, -0.7, -0.45].flatMap((x, i) => range(5).map((j) => rod([x + j * 0.035, -0.92, 0.06 + i * 0.01 + (j % 2) * 0.04], [x + 0.55 + j * 0.035, -0.74, 0.08 + i * 0.02], 0.032, 0.032, j % 2 ? "reed" : "reedB", 5))), cyl("rope", 0.13, 0.08, 0.6, -0.76, 0, 11), cyl("rope", 0.09, 0.07, 0.6, -0.76, 0.08, 11), ...basket(1.0, -0.7, 0, "flax"), ...reeds(1.25, 0.75, rng, 9, 0.7));
  return out;
};
/** The long nets: a line of poles, the nets hanging in deep folds with their floats. */
const nets = (rng: Rng): P => {
  const out: P = [...water([[-0.9, 0.2, 0.2], [1.1, -0.24, 0.16]])];
  const xs = [-1.4, -0.7, 0, 0.7, 1.4], top = (i: number) => 1.02 + (i % 2) * 0.16;
  xs.forEach((x, i) => out.push(rod([x, 0, 0], [x, 0, top(i)], 0.04, 0.028, "greyD", 6), rod([x, 0, top(i) * 0.7], [x, 0.26, 0], 0.022, 0.022, "greyD", 5)));
  for (let k = 0; k + 1 < xs.length; k++) {
    const at = (u: number, v: number): Vec3 => [xs[k] + (xs[k + 1] - xs[k]) * u, Math.sin(u * Math.PI * 3) * 0.035, top(k) + (top(k + 1) - top(k)) * u - Math.sin(u * Math.PI) * 0.14 - v * (0.62 + (k % 2) * 0.1)];
    for (let i = 0; i < 8; i++) out.push(rod(at(i / 8, 0), at((i + 1) / 8, 0), 0.016, 0.016, "rope", 4), rod(at(i / 8, 1), at((i + 1) / 8, 1), 0.011, 0.011, "rope", 4), rod(at(i / 8, 0), at((i + 1) / 8, 1), 0.006, 0.006, "greyB", 4), rod(at((i + 1) / 8, 0), at(i / 8, 1), 0.006, 0.006, "greyB", 4));
    for (let i = 1; i < 4; i++) { const p = at(i / 4, 1); out.push(dot(i % 2 ? "teal" : "clayC", p[0], p[1], p[2], 0.045)); }
  }
  out.push(...basket(-1.05, -0.28, 0), ...basket(0.35, -0.3, 0, "teal"), ...reeds(1.34, 0.3, rng, 6, 0.6));
  return out;
};
/** The landing: canoes drawn up side by side on their rollers, stretching from the water to the land. */
const landing = (rng: Rng): P => {
  const out: P = [...water([[0.02, -1.2, 0.3], [-0.2, -1.05, 0.22]])];
  for (const y of [-0.55, 0.15, 0.85]) out.push(rod([-0.44, y, 0.04], [0.44, y, 0.04], 0.045, 0.045, "greyD", 7));
  out.push(...canoe([-0.22, -1.1], [-0.24, 0.9], 0.08), ...canoe([0.22, -0.55], [0.24, 1.38], 0.08, "logB"), ...paddle([-0.22, -0.1, 0.24], [-0.2, 0.6, 0.24]), ...basket(-0.23, 0.35, 0.11), ...trap([0.22, 0.2, 0.3], [0.23, 0.85, 0.3], 0.13), rod([-0.24, -1.1, 0.34], [-0.4, -1.38, 0], 0.009, 0.009, "rope", 4), rod([-0.42, -1.4, 0], [-0.42, -1.4, 0.34], 0.035, 0.03, "greyD", 6), ...reeds(0.36, -1.3, rng, 6, 0.65));
  return out;
};
/** The floating home: a raft of bound reeds on the pool, a round hut of bent reeds, its hearth and its line. */
const raft = (rng: Rng): P => {
  const out: P = [...water([[0, 0, 0.92], [0.3, -0.3, 0.66], [-0.3, 0.3, 0.66]])];
  for (let i = 0; i < 11; i++) { const y = -0.6 + i * 0.12, w = 0.78 - Math.abs(y - 0) ** 2 * 0.5 + (rng() - 0.5) * 0.08; out.push(rod([-w, y, 0.07], [w, y, 0.07], 0.072, 0.072, i % 2 ? "reed" : "reedB", 7), ...[-1, 1].map((k) => cyl("reedD", 0.03, 0.06, k * w * 0.7, y, 0.09, 6))); }
  const dome = (a: number, t: number): Vec3 => [-0.18 + Math.cos(a) * 0.42 * Math.cos(t), 0.14 + Math.sin(a) * 0.38 * Math.cos(t), 0.12 + Math.sin(t) * 0.66];
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; if (i === 11 || i === 12) continue; for (let j = 0; j < 5; j++) out.push(...face(["reed", "reedC", "reedB"][(i + j) % 3], [dome(a, j * 0.3), dome(a + TAU / 16, j * 0.3), dome(a + TAU / 16, (j + 1) * 0.3), dome(a, (j + 1) * 0.3)], 0.04)); out.push(...range(5).map((j) => rod(dome(a, j * 0.3), dome(a, (j + 1) * 0.3), 0.014, 0.014, "reedD", 4))); }
  out.push(cyl("dark", 0.2, 0.3, -0.18, -0.02, 0.12, 8, 0.14), dot("reedD", -0.18, 0.14, 0.8, 0.1, 0.07), cyl("clayB", 0.11, 0.07, 0.42, -0.24, 0.14, 9, 0.13), cyl("flame", 0.07, 0.14, 0.42, -0.24, 0.2, 6, 0.005),
    ...[0.3, 0.72].map((x) => rod([x, 0.3, 0.12], [x, 0.3, 0.72], 0.022, 0.02, "greyD", 5)), rod([0.3, 0.3, 0.68], [0.72, 0.3, 0.68], 0.009, 0.009, "rope", 4), box("teal", 0.14, 0.025, 0.24, 0.42, 0.3, 0.43), box("tealB", 0.12, 0.025, 0.18, 0.6, 0.3, 0.49), rod([0.78, -0.55, 0.05], [0.95, -0.2, 0.95], 0.018, 0.018, "grey", 5), ...lily(-0.75, -0.6, true), ...lily(0.62, 0.72), ...reeds(-0.8, 0.72, rng, 7, 0.6));
  return out;
};
/** The old willow over the pool, its hanging withies, the little platform and hammock in its fork. */
const willow = (rng: Rng): P => {
  const out: P = [...water([[0.2, -0.3, 0.66], [-0.3, -0.1, 0.5]])];
  const trunk: Vec3[] = [[-0.45, 0.45, 0], [-0.3, 0.32, 0.55], [-0.12, 0.2, 1.0], [-0.08, 0.14, 1.45]];
  for (let i = 0; i < 3; i++) out.push(rod(trunk[i], trunk[i + 1], 0.2 - i * 0.035, 0.165 - i * 0.035, "logB", 8));
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; out.push(rod([-0.45, 0.45, 0.22], [-0.45 + Math.cos(a) * 0.38, 0.45 + Math.sin(a) * 0.34, 0], 0.07, 0.02, "logB", 6)); }
  const crowns: Vec3[] = [[-0.5, 0.35, 1.9], [0.25, 0.4, 2.05], [0.3, -0.2, 1.7], [-0.35, -0.2, 1.85], [-0.05, 0.12, 2.3]];
  crowns.forEach(([x, y, z], i) => {
    out.push(rod(trunk[2], [x, y, z - 0.1], 0.06, 0.03, "logB", 6), rock(i % 2 ? "reedG" : "reedGB", x, y, z, 0.42, 0.4, 0.24, rng, 0.25, 1));
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + i, px = x + Math.cos(a) * 0.4, py = y + Math.sin(a) * 0.38, low = 0.6 + rng() * 0.5; out.push(rod([px, py, z], [px + Math.cos(a) * 0.08, py + Math.sin(a) * 0.08, z - low], 0.022, 0.006, k % 2 ? "reedG" : "reedGB", 4)); }
  });
  out.push(box("grey", 0.56, 0.42, 0.05, 0.16, -0.02, 0.86), ...[[0.4, -0.18], [0.4, 0.16]].map(([x, y]) => rod([x, y, 0], [x, y, 0.86], 0.028, 0.028, "greyD", 5)), ...[-0.1, 0.1].map((d) => rod([0.62 + d, -0.55, 0], [0.34 + d, -0.2, 0.86], 0.018, 0.018, "grey", 5)), ...range(4).map((i) => rod([0.53 - i * 0.065, -0.44 + i * 0.08, 0.2 + i * 0.2], [0.73 - i * 0.065, -0.44 + i * 0.08, 0.2 + i * 0.2], 0.012, 0.012, "grey", 4)),
    ...basket(0.3, 0.06, 0.91), ...canoe([0.05, -0.82], [0.85, -0.55], 0.03), ...lily(-0.6, -0.4, true), ...lily(-0.35, -0.65), ripple(0.3, -0.45, 0.2), ...reeds(-0.8, -0.1, rng, 8, 0.65));
  return out;
};
/** The fish traps of one family, stacked and leaning. */
const traps = (rng: Rng): P => [...trap([-0.3, 0.2, 0.19], [0.32, 0.12, 0.19], 0.19), ...trap([-0.32, -0.18, 0.17], [0.28, -0.26, 0.17], 0.17), ...trap([-0.24, 0.02, 0.45], [0.34, -0.06, 0.45], 0.15), ...trap([0.3, 0.34, 0.2], [0.02, 0.36, 0.82], 0.15), rock("greyB", -0.36, -0.36, 0.05, 0.09, 0.08, 0.06, rng, 0.25, 0), ...reeds(-0.34, 0.34, rng, 5, 0.5)];
/** The smoke hut: a tall narrow cone of reed, fish seen at its open flap. */
const smokeHut = (rng: Rng): P => {
  const out: P = [flat("mudB", 0.44, 0.008, 0.008, 12, 0, 0), ...cone(["reedB", "reed", "reedD"], 0, 0.04, 0.02, 0.4, 1.55, 12, "reedD"), box("dark", 0.26, 0.05, 0.6, 0, -0.31, 0.04), rod([-0.16, -0.36, 0.56], [0.16, -0.36, 0.56], 0.012, 0.012, "greyD", 4), ...range(3).map((i) => rock("fish", -0.09 + i * 0.09, -0.37, 0.43, 0.028, 0.02, 0.1, rng, 0.05, 1))];
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; out.push(rod([Math.cos(a) * 0.05, 0.04 + Math.sin(a) * 0.05, 1.5], [-Math.cos(a) * 0.14, 0.04 - Math.sin(a) * 0.14, 1.86], 0.018, 0.012, "greyD", 4)); }
  out.push(...range(3).map((i) => rock(i % 2 ? "greyB" : "grey", 0.04 + i * 0.07, 0.04 + i * 0.04, 1.85 + i * 0.2, 0.09 + i * 0.035, 0.09 + i * 0.035, 0.07 + i * 0.025, rng, 0.1, 1)), ...basket(0.34, -0.34, 0), rod([-0.42, -0.26, 0.04], [-0.3, -0.42, 0.1], 0.05, 0.05, "logB", 6));
  return out;
};
/** A water buffalo, its back and great horns out of the wallow. */
function buffalo(x: number, y: number, k: number, lying: boolean): P {
  const z = lying ? 0.08 : 0.34, legs = lying ? [] : [-0.22, 0.22].flatMap((a) => [-0.12, 0.12].map((b) => rod([x + a * k, y + b * k, 0], [x + a * k, y + b * k, z * k], 0.055 * k, 0.065 * k, "logD", 7)));
  return [...legs, rock("greyD", x, y, (z + 0.16) * k, 0.37 * k, 0.23 * k, 0.22 * k, () => 0.5, 0.05, 1), rock("greyD", x - 0.36 * k, y - 0.03, (z + 0.22) * k, 0.16 * k, 0.13 * k, 0.14 * k, () => 0.5, 0.05, 1), box("dark", 0.1 * k, 0.16 * k, 0.09 * k, x - 0.5 * k, y - 0.03, (z + 0.12) * k),
    ...[-1, 1].flatMap((s) => [rod([x - 0.36 * k, y - 0.03 + s * 0.09 * k, (z + 0.32) * k], [x - 0.34 * k, y - 0.03 + s * 0.28 * k, (z + 0.36) * k], 0.035 * k, 0.026 * k, "cut", 6), rod([x - 0.34 * k, y - 0.03 + s * 0.28 * k, (z + 0.36) * k], [x - 0.26 * k, y - 0.03 + s * 0.32 * k, (z + 0.52) * k], 0.026 * k, 0.006, "cut", 6)])];
}
/** The buffalo wallow: a muddy pool, one beast standing, one sunk in it, a child's perch of a fence. */
const wallow = (rng: Rng): P => {
  const out: P = [flat("mudB", 0.96, 0.005, 0.005, 16, 0, 0), ...water([[-0.1, -0.15, 0.6], [0.25, -0.3, 0.45]]), ...buffalo(0.12, 0.4, 1.05, false), ...buffalo(-0.12, -0.34, 0.9, true), ripple(-0.45, -0.3, 0.12), ripple(0.28, -0.42, 0.09)];
  for (let i = 0; i < 9; i++) { const a = -0.25 + i * 0.2, x = Math.cos(a) * 0.92, y = Math.sin(a) * 0.92; out.push(rod([x, y, 0], [x, y, 0.34 + (i % 2) * 0.08], 0.032, 0.026, "greyD", 6), ...i < 8 ? [rod([x, y, 0.24], [Math.cos(a + 0.2) * 0.92, Math.sin(a + 0.2) * 0.92, 0.24], 0.018, 0.018, "reedD", 4)] : []); }
  out.push(dot("tealB", 0.3, 0.42, 1.02, 0.055, 0.1), rod([0.3, 0.42, 1.0], [0.3, 0.42, 1.08], 0.03, 0.02, "tealB", 5), ...reeds(-0.75, 0.55, rng, 10, 0.75), ...reeds(-0.6, -0.72, rng, 6, 0.45), ...lily(0.5, -0.55, true));
  return out;
};

export const REED_DECOR: readonly Decor[] = [
  { id: "reedWeir", name: "Le parc à poissons", w: 3, h: 3, draw: weir },
  { id: "reedBoat", name: "La grande barque de roseaux", w: 3, h: 2, draw: reedBoat },
  { id: "reedNets", name: "Les longs filets", w: 3, h: 1, draw: nets },
  { id: "reedLanding", name: "La rampe aux pirogues", w: 1, h: 3, draw: landing },
  { id: "reedRaft", name: "La maison flottante", w: 2, h: 2, draw: raft },
  { id: "reedWillow", name: "Le saule sur l’eau", w: 2, h: 2, draw: willow },
  { id: "reedWallow", name: "La mare aux buffles", w: 2, h: 2, draw: wallow },
  { id: "reedTraps", name: "Les nasses", w: 1, h: 1, draw: traps },
  { id: "reedSmoke", name: "La hutte à fumer", w: 1, h: 1, draw: smokeHut },
];
