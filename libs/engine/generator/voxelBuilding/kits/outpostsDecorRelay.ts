/**
 * The courts and ornaments of the hidden station of the woods (age 6), drawn about the middle of their tiles: x from -w/2
 * to w/2, y from -h/2 to h/2, fronts to -y. Listed by outpostsDecor.ts; the outpost generator does not build them yet. Pure.
 */
import { box, cyl, flat, type Primitive, rock, rod, type Rng, sheet, type Vec3 } from "./homesTools.ts";
import type { Decor } from "./outpostsDecor.ts";
import { crates, dish, lampAt, lattice, pipe } from "./outpostsLate.ts";

type P = Primitive[];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const face = (role: string, pts: Vec3[], thick = 0.035): P => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const dot = (role: string, x: number, y: number, z: number, r: number, h = r): Primitive => rock(role, x, y, z, r, r, h, () => 0.5, 0, 1);
const fir = (x: number, y: number, s: number): P => [cyl("fsoot", 0.07 * s, 0.4 * s, x, y, 0, 7), ...range(4).map((i) => cyl(i % 2 ? "rfirB" : "rfir", (0.4 - i * 0.07) * s, 0.6 * s, x, y, (0.28 + i * 0.32) * s, 8, 0.01))];
const stone = (x: number, y: number, r: number, rng: Rng, z = r * 0.5): Primitive => rock(rng() < 0.5 ? "rbase" : "rbaseB", x, y, z, r, r * 0.9, r * 0.7, rng, 0.3, 0);
const tuft = (x: number, y: number, rng: Rng, k = 1): Primitive => rock(rng() < 0.5 ? "rmoss" : "rmossB", x, y, 0.05 * k, 0.15 * k, 0.13 * k, 0.09 * k, rng, 0.3, 1);
const fern = (x: number, y: number, rng: Rng): P => range(6).flatMap((i) => { const a = i + rng(), c = Math.cos(a), s = Math.sin(a); return face(i % 2 ? "rmoss" : "rfirB", [[x, y, 0.02], [x + c * 0.12 - s * 0.05, y + s * 0.12 + c * 0.05, 0.14], [x + c * 0.24, y + s * 0.24, 0.08]], 0.012); });
/** An irregular patch of ground, round at its corners: no square slab. */
const patch = (role: string, w: number, h: number, rng: Rng): P => range(w * 2).flatMap((i) => range(h * 2).map((j) => flat(role, 0.25 + rng() * 0.09, 0.001 + (i * 7 + j) * 0.00009, 0.004, 9, (-w / 2 + 0.25 + i * 0.5) * (0.9 + rng() * 0.08), (-h / 2 + 0.25 + j * 0.5) * (0.9 + rng() * 0.08), rng() * 3)));
/** The floor of the woods. */
const floor = (w: number, h: number, rng: Rng): P => [...patch("rsoil", w, h, rng), ...range(w * h * 9).map((i) => cyl(i % 3 ? "rmossB" : "rmoss", 0.08 + rng() * 0.11, 0.004, (rng() - 0.5) * (w - 0.45), (rng() - 0.5) * (h - 0.45), 0.008 + i * 0.0001, 8))];
/** A round of rods, flat at height z. */
const hoop = (role: string, x: number, y: number, z: number, r: number, k = 0.025, n = 16): P => range(n).map((i) => { const p = (j: number): Vec3 => [x + Math.cos(j / n * Math.PI * 2) * r, y + Math.sin(j / n * Math.PI * 2) * r, z]; return rod(p(i), p(i + 1), k, k, role, 5); });
const lantern = (x: number, y: number, z: number): P => [rod([x, y, z + 0.14], [x, y, z + 0.06], 0.008, 0.008, "fsoot", 4), box("moltenB", 0.07, 0.07, 0.08, x, y, z - 0.03), box("rwoodB", 0.1, 0.1, 0.02, x, y, z + 0.05)];
const log = (a: Vec3, b: Vec3, r: number): P => [rod(a, b, r, r, "rwoodB", 8), ...[[a, b], [b, a]].map(([p, q]) => rod(p.map((v, i) => v + (v - q[i]) * 0.03) as Vec3, p, r * 0.75, r * 0.75, "rwoodC", 8))];
/** A rail of timber from (x0, y0) to (x1, y1) at height z. */
const rail = (x0: number, y0: number, x1: number, y1: number, z: number): P => {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.3));
  return [rod([x0, y0, z + 0.22], [x1, y1, z + 0.22], 0.018, 0.018, "rwoodC", 4), ...range(n + 1).map((i) => rod([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, z], [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, z + 0.23], 0.018, 0.018, "rwoodB", 4))];
};

/** The great ear of the woods: a bowl sunk in a ring of stones, its receiver hung from three masts among the firs. */
const greatEar = (rng: Rng): P => {
  const out = floor(3, 3, rng), R = 1.12, at = (i: number, k: number): Vec3 => { const a = i / 16 * Math.PI * 2; return [Math.cos(a) * R * k, Math.sin(a) * R * k, 0.04 + 0.34 * k * k]; };
  const ks = [0.18, 0.45, 0.72, 1];
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 3; j++) out.push(...face((i + j) % 2 ? "rdish" : "rwhite", [at(i, ks[j]), at(i + 1, ks[j]), at(i + 1, ks[j + 1]), at(i, ks[j + 1])], 0.025));
    out.push(rod(at(i, 1), at(i + 1, 1), 0.04, 0.04, "rsteelB", 5), rod(at(i, 0.18), at(i, 1), 0.01, 0.01, "rsteelB", 4));
    const a = (i + 0.5) / 16 * Math.PI * 2;
    out.push(stone(Math.cos(a) * 1.22, Math.sin(a) * 1.22, 0.14, rng, 0.14));
  }
  out.push(cyl("rsteelB", 0.2, 0.06, 0, 0, 0.04, 8));
  const tops: Vec3[] = [0, 1, 2].map((i) => { const a = Math.PI / 2 + i * Math.PI * 2 / 3; return [Math.cos(a) * 1.28, Math.sin(a) * 1.28, 1.55]; });
  for (const [x, y, z] of tops) out.push(box("rbase", 0.26, 0.26, 0.14, x, y, 0), ...lattice(x, y, 0.1, z, 0.11, 0.05, "rsteel", 5, 0.022), dot("rred", x, y, z + 0.06, 0.05), rod([x, y, z], [0, 0, 1.12], 0.009, 0.009, "fsoot", 4));
  out.push(cyl("rpanelB", 0.17, 0.16, 0, 0, 1.02, 8), cyl("rglow", 0.09, 0.1, 0, 0, 0.92, 8, 0.13), rod([0, 0, 0.92], [0, 0, 0.74], 0.02, 0.008, "rsteel", 5));
  out.push(...fir(-1.22, -1.18, 0.75), ...fir(1.22, 1.15, 0.9), ...fir(1.25, -1.2, 0.5), ...fir(-1.25, 1.1, 1.05), box("rpanel", 0.4, 0.26, 0.34, 0.55, -1.3, 0), box("rmossB", 0.48, 0.34, 0.06, 0.55, -1.3, 0.34), box("rglow", 0.24, 0.02, 0.1, 0.55, -1.44, 0.17), ...lampAt(-0.55, -1.35, 0.5, "rsteelB", "rglow"), ...fern(-0.1, -1.33, rng));
  return out;
};

/** The pool of the woods and its arched bridge of timber, lanterns at its ends, reeds and lilies. */
const pool = (rng: Rng): P => {
  const out = floor(3, 2, rng), rim = (i: number): [number, number] => { const a = i / 18 * Math.PI * 2; return [Math.cos(a) * 1.18, Math.sin(a) * 0.7]; };
  out.push(...face("lwaterB", range(18).map((i): Vec3 => [...rim(i), 0.016]), 0.008), ...face("lwater", range(18).map((i): Vec3 => [rim(i)[0] * 0.82, rim(i)[1] * 0.78, 0.028]), 0.008));
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; if (Math.abs(Math.cos(a) * 1.22) > 0.34) out.push(stone(Math.cos(a) * 1.22, Math.sin(a) * 0.73, 0.1, rng)); }
  const z = (y: number) => 0.06 + 0.32 * (1 - (y / 0.92) ** 2);
  for (let i = 0; i < 12; i++) { const a = -0.92 + i * 1.84 / 12, b = a + 1.84 / 12; out.push(...face(i % 2 ? "rwood" : "rwoodC", [[-0.24, a, z(a)], [0.24, a, z(a)], [0.24, b - 0.015, z(b)], [-0.24, b - 0.015, z(b)]], 0.035)); }
  for (const x of [-0.26, 0.26]) {
    for (let i = 0; i < 6; i++) { const a = -0.92 + i * 1.84 / 6, b = a + 1.84 / 6; out.push(rod([x, a, z(a) - 0.04], [x, b, z(b) - 0.04], 0.04, 0.04, "rwoodB", 5), rod([x, a, z(a) + 0.26], [x, b, z(b) + 0.26], 0.022, 0.022, "rwoodB", 4), rod([x, a, z(a)], [x, a, z(a) + 0.27], 0.02, 0.02, "rwoodB", 4)); }
    for (const y of [-0.94, 0.94]) out.push(rod([x, y, 0], [x, y, 0.56], 0.035, 0.03, "rwoodB", 6), ...lantern(x, y, 0.6));
  }
  for (const [x, y] of [[-0.62, 0.2], [-0.8, -0.14], [0.7, -0.28], [0.55, 0.3], [-0.45, -0.32]]) out.push(cyl("rfirB", 0.1, 0.008, x, y, 0.037, 8), dot("rwhite", x + 0.03, y, 0.06, 0.03));
  for (const [x, y] of [[-1.02, 0.34], [-0.9, 0.46], [0.98, 0.36], [1.1, 0.24]]) out.push(rod([x, y, 0], [x + 0.02, y, 0.42], 0.012, 0.008, "rmoss", 4), rod([x + 0.02, y, 0.34], [x + 0.022, y, 0.46], 0.026, 0.026, "rwoodB", 5));
  out.push(...fir(-1.28, 0.76, 0.7), ...fir(1.3, -0.72, 0.45), ...fern(1.25, 0.72, rng), ...fern(-1.25, -0.72, rng));
  return out;
};

/** The lookout in the great fir: a round stage and its hut of moss, a ladder up, a rope bridge to a second trunk. */
const treeLookout = (rng: Rng): P => {
  const out = floor(2, 2, rng), x = -0.3, y = 0.3, z = 1.15, X = 0.6, Y = -0.42;
  out.push(cyl("rwoodB", 0.17, 2.2, x, y, 0, 8, 0.1), ...range(3).map((i) => cyl(i % 2 ? "rfir" : "rfirB", 0.5 - i * 0.13, 0.62, x, y, 1.95 + i * 0.36, 9, 0.01)));
  out.push(cyl("rwood", 0.6, 0.07, x, y, z, 10), ...hoop("rwoodC", x, y, z + 0.29, 0.58, 0.018, 10), ...range(10).map((i) => { const a = i / 10 * Math.PI * 2; return rod([x + Math.cos(a) * 0.58, y + Math.sin(a) * 0.58, z], [x + Math.cos(a) * 0.58, y + Math.sin(a) * 0.58, z + 0.3], 0.018, 0.018, "rwoodB", 4); }));
  for (const a of [0.4, 2.0, 3.6, 5.2]) out.push(rod([x + Math.cos(a) * 0.14, y + Math.sin(a) * 0.14, z - 0.45], [x + Math.cos(a) * 0.48, y + Math.sin(a) * 0.48, z], 0.03, 0.03, "rwoodB", 5));
  out.push(cyl("rwoodC", 0.34, 0.42, x, y, z + 0.07, 8), box("rglow", 0.2, 0.02, 0.13, x, y - 0.335, z + 0.24), box("rglow", 0.02, 0.2, 0.13, x - 0.335, y, z + 0.24), cyl("rmossB", 0.46, 0.34, x, y, z + 0.49, 8, 0.12));
  // the ladder down the front
  for (const d of [-0.11, 0.11]) out.push(rod([x + d, y - 1.02, 0], [x + d, y - 0.58, z + 0.2], 0.022, 0.022, "rwoodB", 4));
  for (let k = 1; k < 8; k++) out.push(rod([x - 0.11, y - 1.02 + k * 0.058, k * 0.15], [x + 0.11, y - 1.02 + k * 0.058, k * 0.15], 0.015, 0.015, "rwoodC", 4));
  // the far post, its little stage and the bridge of ropes
  out.push(cyl("rwoodB", 0.09, z + 0.62, X, Y, 0, 7), box("rwood", 0.42, 0.42, 0.06, X, Y, z - 0.1), ...rail(X + 0.19, Y - 0.19, X + 0.19, Y + 0.19, z - 0.04), ...rail(X - 0.19, Y - 0.19, X + 0.19, Y - 0.19, z - 0.04), ...lantern(X, Y - 0.14, z + 0.46), rod([X, Y, z + 0.56], [X, Y - 0.14, z + 0.6], 0.015, 0.015, "rwoodB", 4));
  const a: Vec3 = [x + 0.4, y - 0.34, z + 0.06], b: Vec3 = [X - 0.14, Y + 0.14, z - 0.05], on = (t: number, d: number, h = 0): Vec3 => [a[0] + (b[0] - a[0]) * t + d * 0.09, a[1] + (b[1] - a[1]) * t + d * 0.09, a[2] + (b[2] - a[2]) * t - Math.sin(t * Math.PI) * 0.12 + h];
  for (let i = 0; i < 6; i++) { out.push(...face(i % 2 ? "rwood" : "rwoodC", [on(i / 6, -1), on(i / 6, 1), on((i + 0.85) / 6, 1), on((i + 0.85) / 6, -1)], 0.025)); for (const d of [-1, 1]) out.push(rod(on(i / 6, d, 0.24), on((i + 1) / 6, d, 0.24), 0.01, 0.01, "rwoodC", 4), rod(on(i / 6, d), on(i / 6, d, 0.24), 0.008, 0.008, "rwoodC", 4)); }
  out.push(...fir(0.62, 0.66, 0.75), ...fir(-0.78, -0.62, 0.45), ...fern(0.2, -0.72, rng), stone(0.72, 0.1, 0.13, rng), tuft(0.3, 0.7, rng));
  return out;
};

/** The listening post under its net of leaves: the radio table and its lamps, crates, an aerial. */
const netPost = (rng: Rng): P => {
  const out = floor(2, 2, rng), posts: Vec3[] = [[-0.7, -0.4, 0.82], [0.7, -0.4, 0.95], [0.7, 0.66, 1.2], [-0.7, 0.66, 1.05]];
  out.push(box("rwood", 1.24, 0.96, 0.05, 0, 0.12, 0), ...posts.map((p) => rod([p[0], p[1], 0], p, 0.035, 0.028, "rwoodB", 6)));
  // the net: its meshes, and the tufts knotted to them, thin in front
  const at = (u: number, v: number): Vec3 => { const mix = (i: number) => (posts[0][i] * (1 - u) + posts[1][i] * u) * (1 - v) + (posts[3][i] * (1 - u) + posts[2][i] * u) * v; return [mix(0), mix(1), mix(2) - Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.1]; };
  for (let i = 0; i <= 6; i++) for (let j = 0; j < 6; j++) out.push(rod(at(i / 6, j / 6), at(i / 6, (j + 1) / 6), 0.008, 0.008, "rwoodC", 4), rod(at(j / 6, i / 6), at((j + 1) / 6, i / 6), 0.008, 0.008, "rwoodC", 4));
  for (let i = 0; i < 6; i++) for (let j = 2; j < 6; j++) if (rng() < 0.8) { const [a, b, c] = at((i + 0.5) / 6, (j + 0.5) / 6); out.push(rock(["rmoss", "rmossB", "rfir", "rfirB"][Math.floor(rng() * 4)], a, b, c + 0.02, 0.13, 0.11, 0.035, rng, 0.35, 1)); }
  for (const i of [0, 1]) out.push(rod(posts[i], [posts[i][0] * 1.33, posts[i][1] - 0.42, 0], 0.007, 0.007, "fsoot", 4));
  out.push(box("rwoodC", 0.66, 0.3, 0.05, -0.1, -0.08, 0.3), ...[-0.38, 0.18].map((x) => box("rwoodB", 0.05, 0.26, 0.26, x, -0.08, 0.04)), box("rpanelB", 0.3, 0.18, 0.18, -0.24, -0.06, 0.35), box("rglow", 0.14, 0.02, 0.08, -0.28, -0.16, 0.41), dot("rred", -0.14, -0.16, 0.44, 0.022), box("rpanel", 0.2, 0.16, 0.13, 0.1, -0.06, 0.35), ...dish([0.1, -0.08, 0.6], 0.14, -0.4, -1), cyl("rwoodB", 0.11, 0.2, -0.1, -0.5, 0, 9), ...lantern(0.34, -0.36, 0.64));
  out.push(...crates(-0.55, 0.45, "rpanelC", "rsteel", rng, 3), ...crates(0.3, 0.48, "rwoodC", "rwoodB", rng, 2), rod([0.82, 0.3, 0], [0.82, 0.3, 1.85], 0.02, 0.01, "rsteel", 5), dot("rred", 0.82, 0.3, 1.87, 0.04), ...[1.4, 1.65].map((v) => rod([0.66, 0.3, v], [0.98, 0.3, v], 0.01, 0.01, "rsteelB", 4)), ...fir(-0.82, 0.82, 0.55), ...fern(0.72, -0.72, rng), ...fern(-0.8, -0.75, rng));
  return out;
};

/** The hatch of the old shelter: a mossy mound, its door of steel between two walls of stone, a vent and an aerial. */
const bunker = (rng: Rng): P => {
  const out = floor(2, 2, rng);
  out.push(rock("rmossB", 0, 0.3, 0.18, 0.82, 0.62, 0.55, rng, 0.14, 1), rock("rmoss", 0.3, 0.45, 0.45, 0.45, 0.38, 0.32, rng, 0.2, 1), box("rbaseB", 0.76, 0.5, 0.66, 0, -0.14, 0), box("rbase", 0.88, 0.56, 0.1, 0, -0.14, 0.66), box("rmoss", 0.82, 0.5, 0.05, 0, -0.14, 0.76));
  out.push(box("fsoot", 0.5, 0.04, 0.56, 0, -0.4, 0), box("rsteelB", 0.44, 0.05, 0.52, 0, -0.415, 0), ...hoop("rsteel", 0, -0.45, 0.28, 0.001, 0.02, 4), rod([0, -0.44, 0.3], [0, -0.48, 0.3], 0.11, 0.11, "rsteel", 10), rod([0, -0.48, 0.3], [0, -0.49, 0.3], 0.04, 0.04, "rred", 8), ...[0.1, 0.46].map((z) => box("rsteel", 0.46, 0.02, 0.03, 0, -0.445, z)), box("rglow", 0.2, 0.03, 0.05, 0, -0.42, 0.57));
  for (const k of [-1, 1]) out.push(box("rbase", 0.14, 0.46, 0.34, k * 0.44, -0.55, 0), box("rbaseB", 0.18, 0.5, 0.05, k * 0.44, -0.55, 0.34), ...lantern(k * 0.44, -0.72, 0.46), box("rbaseB", 0.16, 0.16, 0.34, k * 0.44, -0.72, 0));
  for (let i = 0; i < 3; i++) out.push(box(i % 2 ? "rbase" : "rbaseB", 0.56, 0.11, 0.015, 0, -0.52 - i * 0.14, 0.012));
  out.push(...pipe([[-0.45, 0.35, 0.5], [-0.45, 0.35, 0.92], [-0.45, 0.22, 0.98]], 0.075, "rsteel"), rod([0.4, 0.4, 0.6], [0.4, 0.4, 1.55], 0.018, 0.008, "rsteel", 5), dot("rred", 0.4, 0.4, 1.57, 0.035), ...dish([0.18, 0.2, 0.95], 0.2, -0.4, -1), ...fir(-0.7, 0.68, 0.75), ...fir(0.75, 0.7, 0.55), ...fern(-0.75, -0.35, rng), ...fern(0.76, -0.2, rng), stone(0.72, -0.72, 0.12, rng), ...log([-0.85, -0.78, 0.08], [-0.55, -0.82, 0.08], 0.08));
  return out;
};

/** The false fir: a mast of steel dressed as a tree, its boughs wide apart enough to see the dishes within. */
const falseTree = (rng: Rng): P => {
  const out = [...patch("rsoil", 1, 1, rng), ...lattice(0, 0, 0, 2.7, 0.14, 0.05, "rsteel", 9, 0.02), cyl("rwoodB", 0.13, 0.7, 0, 0, 0, 8, 0.1)];
  for (const [z, r] of [[0.95, 0.46], [1.58, 0.38], [2.18, 0.3], [2.72, 0.2]]) out.push(cyl("rfir", r, 0.16, 0, 0, z, 9, r * 0.45), ...range(9).map((i) => { const a = i * 0.7 + z; return rock(i % 2 ? "rfirB" : "rfir", Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, z + 0.02, 0.1, 0.09, 0.05, rng, 0.3, 1); }));
  out.push(cyl("rfirB", 0.1, 0.34, 0, 0, 2.86, 8, 0.008), ...dish([0.02, -0.2, 1.4], 0.17, -0.3, -1), ...dish([0.18, -0.05, 2.0], 0.14, 1, -0.6), rod([0, 0, 3.1], [0, 0, 3.4], 0.012, 0.008, "rsteel", 4), dot("rred", 0, 0, 3.42, 0.035));
  out.push(box("rpanel", 0.24, 0.18, 0.3, 0.27, -0.3, 0), box("rglow", 0.12, 0.02, 0.07, 0.27, -0.4, 0.16), ...pipe([[0.27, -0.24, 0.03], [0.05, -0.05, 0.03]], 0.025, "rcopper"), ...fern(-0.3, -0.28, rng), tuft(-0.32, 0.28, rng), stone(0.33, 0.25, 0.09, rng));
  return out;
};

/** The hollow log: a fallen giant of the wood lived in, its door and round windows lit, its roots torn up at one end. */
const hollowLog = (rng: Rng): P => {
  const out = [...patch("rmossB", 3, 1, rng)], z = 0.45;
  out.push(rod([-1.0, 0.05, z], [1.22, 0.05, z - 0.04], 0.45, 0.4, "rwoodB", 12), rod([1.22, 0.05, z - 0.04], [1.25, 0.05, z - 0.04], 0.33, 0.33, "rwoodC", 12), rod([1.25, 0.05, z - 0.04], [1.265, 0.05, z - 0.04], 0.21, 0.21, "rwood", 12), rod([1.265, 0.05, z - 0.04], [1.275, 0.05, z - 0.04], 0.09, 0.09, "rwoodB", 10));
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28; out.push(rod([-1.0, 0.05, z], [-1.3 - rng() * 0.16, 0.05 + Math.cos(a) * (0.4 + rng() * 0.14), Math.max(0.03, z + Math.sin(a) * (0.5 + rng() * 0.2))], 0.09, 0.015, i % 2 ? "rwoodB" : "rwood", 5)); }
  out.push(box("rwoodC", 0.34, 0.14, 0.58, -0.2, -0.36, 0), box("fsoot", 0.24, 0.04, 0.5, -0.2, -0.44, 0), box("moltenB", 0.07, 0.02, 0.09, -0.16, -0.465, 0.3), box("rbase", 0.4, 0.14, 0.04, -0.2, -0.5, 0));
  for (const x of [0.35, 0.8]) out.push(rod([x, -0.34, z + 0.04], [x, -0.43, z + 0.04], 0.14, 0.14, "rwoodC", 10), rod([x, -0.4, z + 0.04], [x, -0.44, z + 0.04], 0.095, 0.095, "rglow", 10), rod([x - 0.09, -0.445, z + 0.04], [x + 0.09, -0.445, z + 0.04], 0.012, 0.012, "rwoodB", 4));
  for (let i = 0; i < 22; i++) out.push(rock(i % 2 ? "rmoss" : "rmossB", -0.85 + rng() * 1.9, 0.05 + (rng() - 0.5) * 0.35, z + 0.4, 0.15, 0.12, 0.07, rng, 0.3, 1));
  out.push(...pipe([[0.55, 0.15, z + 0.4], [0.55, 0.15, z + 0.82]], 0.055, "rsteel"), cyl("rsteelB", 0.11, 0.06, 0.55, 0.15, z + 0.84, 8, 0.02), ...lantern(0.04, -0.5, 0.56), ...fern(-0.75, -0.4, rng), ...fern(1.15, -0.38, rng), ...[[-0.6, -0.42], [-0.52, -0.46], [0.6, -0.46]].flatMap(([a, b]) => [cyl("rwhite", 0.022, 0.09, a, b, 0, 6), cyl("rred", 0.065, 0.05, a, b, 0.08, 8, 0.01)]));
  return out;
};

/** The hung cabins: three pods of wood under the great bough laid between two trunks, a rope ladder down. */
const hungPods = (rng: Rng): P => {
  const out = floor(3, 2, rng);
  for (const x of [-1.3, 1.3]) out.push(cyl("rwoodB", 0.16, 2.55, x, 0.15, 0, 8, 0.1), ...range(3).map((i) => cyl(i % 2 ? "rfir" : "rfirB", 0.38 - i * 0.09, 0.42, x, 0.15, 2.45 + i * 0.26, 9, 0.01)), ...[-1, 1].map((k) => rod([x, 0.15, 0.5], [x, 0.15 + k * 0.5, 0], 0.07, 0.03, "rwoodB", 5)));
  out.push(rod([-1.36, 0.15, 2.28], [0, 0.0, 2.42], 0.09, 0.075, "rwoodB", 8), rod([0, 0.0, 2.42], [1.36, 0.15, 2.28], 0.075, 0.09, "rwoodB", 8));
  for (const [x, y, z, r] of [[-0.68, 0.06, 0.95, 0.34], [0.06, -0.04, 0.42, 0.4], [0.72, 0.06, 1.25, 0.28]]) {
    const roof = z + r * 1.25;
    out.push(cyl("rwoodB", r * 0.3, r * 0.6, x, y, z - r * 0.6, 10, r), cyl("rwoodC", r, r * 0.85, x, y, z, 10), cyl("rwood", r + 0.04, 0.05, x, y, z + r * 0.4, 10), cyl("rmossB", r * 1.18, r * 0.7, x, y, z + r * 0.85, 10, 0.03), cyl("rmoss", r * 0.6, r * 0.42, x, y, z + r * 1.2, 10, 0.02));
    out.push(box("rglow", r * 0.42, 0.03, r * 0.34, x, y - r, z + r * 0.45), box("rglow", 0.03, r * 0.4, r * 0.34, x - r, y, z + r * 0.45), rod([x, y, roof + r * 0.25], [x, y * 0.5, 2.36], 0.014, 0.014, "rwoodC", 4));
  }
  for (const d of [-0.09, 0.09]) out.push(rod([0.06 + d, -0.5, 0.55], [0.06 + d, -0.72, 0.02], 0.009, 0.009, "rwoodC", 4));
  out.push(...range(4).map((i) => rod([-0.03, -0.69 + i * 0.05, 0.1 + i * 0.12], [0.15, -0.69 + i * 0.05, 0.1 + i * 0.12], 0.012, 0.012, "rwood", 4)), ...lantern(-0.32, 0.02, 2.08), ...lantern(0.4, 0.02, 2.02), ...fern(-0.8, -0.6, rng), ...fern(0.85, -0.5, rng), stone(0.6, 0.6, 0.14, rng), tuft(-0.4, 0.62, rng));
  return out;
};

/** The ring of the lamp mushrooms: the station's own light, grown tall and pale in a crooked round. */
const lampShrooms = (rng: Rng): P => {
  const out = [...patch("rmossB", 2, 2, rng)];
  const grow = (x: number, y: number, h: number, r: number, cap: string, lean: number): void => {
    const top: Vec3 = [x + lean, y, h];
    out.push(rod([x, y, 0], top, r * 0.3, r * 0.17, "rwhite", 8), cyl("rglow", r * 0.82, 0.05, top[0], y, h - 0.03, 12), { shape: "lathe", sides: 12, role: cap, pos: [top[0], y, h], profile: [[r, 0], [r * 0.86, r * 0.3], [r * 0.5, r * 0.55], [0, r * 0.64]] });
    out.push(...range(6).map((i) => { const a = i * 1.05 + x; return dot("rwhite", top[0] + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, h + r * 0.47, r * 0.09, r * 0.06); }));
  };
  grow(0.18, 0.34, 1.55, 0.54, "rred", -0.1);
  grow(-0.55, 0.3, 0.9, 0.34, "rred", -0.08);
  grow(-0.66, -0.34, 0.42, 0.22, "rglass", 0.03);
  grow(0.68, -0.1, 0.62, 0.26, "rglass", 0.08);
  grow(0.34, -0.66, 0.26, 0.16, "rred", 0);
  grow(-0.18, -0.7, 0.18, 0.11, "rglass", 0);
  grow(0.72, 0.66, 0.34, 0.15, "rglass", 0.03);
  out.push(...range(16).map(() => dot("rglow", (rng() - 0.5) * 1.6, (rng() - 0.5) * 1.6, 0.25 + rng() * 1.1, 0.018)), ...fern(-0.6, 0.72, rng), ...fern(0.05, -0.3, rng), ...log([-0.3, -0.2, 0.08], [0.25, -0.28, 0.08], 0.09));
  return out;
};

/** The mail line: a cable slung from the high stump to the low post, the basket riding down it. */
const mailLine = (rng: Rng): P => {
  const out = [...patch("rsoil", 3, 1, rng)];
  out.push(cyl("rwoodB", 0.24, 1.75, -1.2, 0.05, 0, 9, 0.18), ...[[-1, 0], [0, -1], [0, 1]].map(([i, j]) => rod([-1.2, 0.05, 0.32], [-1.2 + i * 0.28, 0.05 + j * 0.36, 0], 0.08, 0.03, "rwoodB", 5)), box("rwood", 0.56, 0.62, 0.06, -1.16, 0.05, 1.75));
  out.push(...rail(-1.42, -0.24, -0.92, -0.24, 1.81), ...rail(-1.42, -0.24, -1.42, 0.34, 1.81), ...rail(-1.42, 0.34, -0.92, 0.34, 1.81), rod([-1.36, 0.28, 1.81], [-1.36, 0.28, 2.55], 0.03, 0.025, "rwoodB", 5), ...face("rmossB", [[-1.46, -0.3, 2.34], [-0.96, -0.3, 2.34], [-0.96, 0.36, 2.55], [-1.46, 0.36, 2.55]], 0.04), ...lantern(-0.98, -0.2, 2.18));
  for (const d of [-0.1, 0.1]) out.push(rod([-0.5, d, 0], [-0.9, d, 1.78], 0.02, 0.02, "rwoodB", 4));
  out.push(...range(8).map((i) => rod([-0.54 - i * 0.046, -0.1, 0.18 + i * 0.205], [-0.54 - i * 0.046, 0.1, 0.18 + i * 0.205], 0.014, 0.014, "rwoodC", 4)));
  out.push(...[-0.2, 0.3].map((d) => rod([1.3, d, 0], [1.3, 0.05, 0.95], 0.04, 0.03, "rwoodB", 6)));
  const at = (t: number): Vec3 => [-1.2 + 2.5 * t, 0.05, 2.3 - 1.35 * t - Math.sin(t * Math.PI) * 0.18];
  out.push(...range(10).map((i) => rod(at(i / 10), at((i + 1) / 10), 0.012, 0.012, "rsteel", 4)));
  const [x, y, z] = at(0.55);
  out.push(rod([x - 0.04, y - 0.05, z + 0.03], [x - 0.04, y + 0.05, z + 0.03], 0.06, 0.06, "brass", 8), ...[-0.15, 0.15].map((d) => rod([x - 0.04, y, z], [x + d, y, z - 0.34], 0.008, 0.008, "rwoodC", 4)), box("rwoodC", 0.36, 0.26, 0.22, x, y, z - 0.56), box("rwhite", 0.2, 0.18, 0.06, x, y, z - 0.34), dot("rred", x, y - 0.14, z - 0.45, 0.035));
  out.push(...crates(0.9, -0.22, "rpanelC", "rsteel", rng, 3), ...fir(0.35, 0.3, 0.45), ...fern(-0.35, -0.3, rng), ...fern(0.2, -0.35, rng), stone(-0.75, 0.32, 0.1, rng), tuft(1.1, 0.36, rng));
  return out;
};

export const RELAY_DECOR: readonly Decor[] = [
  { id: "rlyEar", name: "La grande oreille", w: 3, h: 3, draw: greatEar },
  { id: "rlyFalseTree", name: "Le faux sapin", w: 1, h: 1, draw: falseTree },
  { id: "rlyPool", name: "Étang et passerelle", w: 3, h: 2, draw: pool },
  { id: "rlyPods", name: "Les cabanes suspendues", w: 3, h: 2, draw: hungPods },
  { id: "rlyTreePost", name: "Vigie dans le grand sapin", w: 2, h: 2, draw: treeLookout },
  { id: "rlyMail", name: "La tyrolienne du courrier", w: 3, h: 1, draw: mailLine },
  { id: "rlyShrooms", name: "Le rond des champignons", w: 2, h: 2, draw: lampShrooms },
  { id: "rlyNet", name: "Poste d'écoute sous filet", w: 2, h: 2, draw: netPost },
  { id: "rlyBunker", name: "Entrée de l'abri", w: 2, h: 2, draw: bunker },
  { id: "rlyLog", name: "Le tronc habité", w: 3, h: 1, draw: hollowLog },
];
