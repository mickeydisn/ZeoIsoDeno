/**
 * The courts and ornaments of the coast salters (age 4), drawn about the middle of their tiles: x from -w/2 to w/2, y
 * from -h/2 to h/2, fronts to -y. Listed by outpostsDecor.ts; the outpost generator does not build them. Pure.
 */
import { box, cyl, flat, type Primitive, rock, rod, type Rng, type Vec3 } from "./homesTools.ts";
import { cone, dot, face, type P, pennant, pyramid, range } from "./outpostsCutShell.ts";
import type { Decor } from "./outpostsDecor.ts";

const TAU = Math.PI * 2;
const ring = (role: string, x: number, y: number, z: number, r: number, k: number, n = 14): P => range(n).map((i) => { const p = (j: number): Vec3 => [x + Math.cos(j / n * TAU) * r, y + Math.sin(j / n * TAU) * r, z]; return rod(p(i), p(i + 1), k, k, role, 5); });
/** An irregular patch of ground, round at its corners: no square slab. */
const patch = (role: string, w: number, h: number, rng: Rng): P => range(w * 2).flatMap((i) => range(h * 2).map((j) => flat(role, 0.25 + rng() * 0.09, 0.001 + (i * 7 + j) * 0.00009, 0.004, 9, (-w / 2 + 0.25 + i * 0.5) * (0.9 + rng() * 0.08), (-h / 2 + 0.25 + j * 0.5) * (0.9 + rng() * 0.08), rng() * 3)));
/** The sand of the strand with its darker patches and a few grains of salt. */
const strand = (w: number, h: number, rng: Rng): P => [...patch("strand", w, h, rng), ...range(w * h * 7).map((i) => flat(i % 5 ? "strandB" : "saltB", 0.07 + rng() * 0.12, 0.014 + i * 0.00008, 0.003, 8, (rng() - 0.5) * (w - 0.4), (rng() - 0.5) * (h - 0.4)))];
const tuft = (x: number, y: number, rng: Rng): P => range(9).map(() => { const a = x + (rng() - 0.5) * 0.16, b = y + (rng() - 0.5) * 0.16; return rod([a, b, 0], [a + (rng() - 0.5) * 0.14, b, 0.16 + rng() * 0.18], 0.015, 0.004, "marram", 4); });
const boulder = (x: number, y: number, r: number, h: number, rng: Rng, role = "stoneB"): Primitive => rock(role, x, y, h * 0.4, r, r * 0.9, h, rng, 0.3, 1);
const heap = (x: number, y: number, r: number, h: number, z = 0): P => [cyl("salt", r, h, x, y, z, 11, 0.015), ...range(5).map((i) => dot(i % 2 ? "saltB" : "salt", x + Math.cos(i * 2.4) * r, y + Math.sin(i * 2.4) * r, z + 0.02, 0.06, 0.04))];
const barrel = (x: number, y: number, z = 0, k = 1, top = "salt"): P => [cyl("driftB", 0.11 * k, 0.26 * k, x, y, z, 10), cyl("iron", 0.117 * k, 0.025, x, y, z + 0.05 * k, 10), cyl("iron", 0.117 * k, 0.025, x, y, z + 0.19 * k, 10), cyl(top, 0.09 * k, 0.02, x, y, z + 0.26 * k, 10)];
const sack = (x: number, y: number, z = 0, role = "clothB"): P => [dot(role, x, y, z + 0.11, 0.12, 0.13), cyl("rope", 0.05, 0.05, x, y, z + 0.22, 7, 0.02)];
const lamp = (x: number, y: number, h = 0.8): P => [rod([x, y, 0], [x, y, h], 0.04, 0.03, "driftB", 6), box("flameB", 0.11, 0.11, 0.13, x, y, h), box("tar", 0.17, 0.17, 0.04, x, y, h + 0.13)];
/** A rack of drying fish along x. */
const rack = (x: number, y: number, len: number, h = 0.62): P => [...[-1, 1].map((k) => rod([x + k * len / 2, y, 0], [x + k * len / 2, y, h + 0.04], 0.028, 0.024, "driftB", 6)), rod([x - len / 2 - 0.04, y, h], [x + len / 2 + 0.04, y, h], 0.018, 0.018, "driftB", 5),
  ...range(Math.floor(len / 0.11)).flatMap((i) => { const a = x - len / 2 + 0.08 + i * 0.11; return [rod([a, y, h], [a, y, h - 0.07], 0.005, 0.005, "rope", 4), rod([a, y, h - 0.07], [a, y, h - 0.24], 0.032, 0.008, i % 3 ? "fish" : "plankB", 6)]; })];
/** A boat: a clinker hull of length len about (x, y), turned by a, its keel at z. */
function boat(x: number, y: number, z: number, len: number, w: number, a: number, paint = "sea"): P {
  const n = 8, c = Math.cos(a), s = Math.sin(a), out: P = [];
  const at = (i: number, k: number, lift: number): Vec3 => {
    const t = i * 2 / n - 1, b = Math.max(0.04, Math.sqrt(1 - t * t * 0.96)), u = t * len / 2, v = k * w * b;
    return [x + u * c - v * s, y + u * s + v * c, z + lift + t * t * 0.14];
  };
  for (let i = 0; i < n; i++) for (const k of [-1, 1]) out.push(...face("seaD", [at(i, 0, 0), at(i + 1, 0, 0), at(i + 1, k * 0.8, 0.12), at(i, k * 0.8, 0.12)]), ...face(paint, [at(i, k * 0.8, 0.12), at(i + 1, k * 0.8, 0.12), at(i + 1, k, 0.27), at(i, k, 0.27)]), rod(at(i, k, 0.28), at(i + 1, k, 0.28), 0.028, 0.028, "salt", 5));
  for (const i of [3, 5]) out.push(rod(at(i, -0.85, 0.2), at(i, 0.85, 0.2), 0.035, 0.035, "plankC", 5));
  return out;
}
/** A mast and its sail over a boat. */
const sail = (x: number, y: number, z: number, h: number, cloth: string): P => [rod([x, y, z], [x, y, z + h], 0.03, 0.02, "driftB", 6), ...face(cloth, [[x + 0.03, y, z + h - 0.04], [x + 0.55, y, z + 0.4], [x + 0.03, y, z + 0.4]], 0.02), rod([x, y, z + 0.38], [x + 0.6, y, z + 0.38], 0.018, 0.018, "driftB", 5), ...pennant(x, y, z + h - 0.02, 0.14, "driftB", "cloth")];
/** A low house of bleached boards under a pitched blue roof, its door and windows to -y. */
function shed(x: number, y: number, w: number, d: number, h: number, rise: number, z = 0): P {
  const top = z + h + rise, out: P = [box("tar", w + 0.04, d + 0.04, 0.12, x, y, z), box("plankC", w, d, h, x, y, z), ...range(Math.floor(w / 0.16)).map((i) => box("plankB", 0.02, d + 0.01, h - 0.12, x - w / 2 + 0.1 + i * 0.16, y, z + 0.12)),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => box("salt", 0.08, 0.08, h, x + i * w / 2, y + j * d / 2, z)), box("salt", 0.26, 0.04, 0.42, x - w * 0.18, y - d / 2 - 0.01, z), box("sea", 0.2, 0.03, 0.38, x - w * 0.18, y - d / 2 - 0.03, z),
    box("salt", 0.25, 0.04, 0.22, x + w * 0.22, y - d / 2 - 0.01, z + h * 0.38), box("flameB", 0.19, 0.03, 0.16, x + w * 0.22, y - d / 2 - 0.028, z + h * 0.38 + 0.03)];
  const e = d / 2 + 0.1, l = w / 2 + 0.1;
  for (const k of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const a = e * (1 - i / 3), b = e * (1 - (i + 1) / 3), z0 = z + h - 0.04 + (rise + 0.04) * i / 3, z1 = z + h - 0.04 + (rise + 0.04) * (i + 1) / 3;
      out.push(...face(["sea", "seaB", "seaC"][i], [[x - l, y + k * a, z0 + 0.025], [x + l, y + k * a, z0 + 0.025], [x + l, y + k * b, z1], [x - l, y + k * b, z1]], 0.045));
    }
    out.push(...face("plank", [[x + k * w / 2, y - d / 2, z + h - 0.02], [x + k * w / 2, y + d / 2, z + h - 0.02], [x + k * w / 2, y, top - 0.08]]), rod([x + k * l, y - e, z + h - 0.02], [x + k * l, y, top + 0.02], 0.026, 0.026, "salt", 4), rod([x + k * l, y + e, z + h - 0.02], [x + k * l, y, top + 0.02], 0.026, 0.026, "salt", 4));
  }
  out.push(rod([x - l - 0.02, y, top + 0.02], [x + l + 0.02, y, top + 0.02], 0.034, 0.034, "salt", 5));
  return out;
}

/** The light on its rock: a tall banded tower, the keeper's house at its foot, the surf about it. */
const lightRock = (rng: Rng): P => {
  const out: P = [...strand(2, 2, rng), flat("brine", 0.6, 0.018, 0.006, 14, -0.3, -0.36), flat("salt", 0.3, 0.02, 0.004, 12, -0.2, -0.3)];
  for (const [x, y, r, h] of [[0.34, 0.34, 0.6, 0.3], [0.62, 0.0, 0.26, 0.2], [-0.02, 0.62, 0.3, 0.2], [0.04, -0.02, 0.24, 0.14], [-0.66, -0.56, 0.18, 0.12], [-0.1, -0.78, 0.12, 0.09]]) out.push(boulder(x, y, r, h, rng, x > 0 ? "stoneB" : "stone"));
  const x = 0.34, y = 0.34, z = 0.3, round = (i: number, r: number, v: number): Vec3 => [x + Math.cos(i * TAU / 10) * r, y + Math.sin(i * TAU / 10) * r, v];
  out.push(cyl("stone", 0.42, 0.22, x, y, z, 12), cyl("salt", 0.36, 0.7, x, y, z + 0.2, 12, 0.31), cyl("sea", 0.315, 0.5, x, y, z + 0.9, 12, 0.28), cyl("salt", 0.285, 0.7, x, y, z + 1.4, 12, 0.23), box("sea", 0.17, 0.05, 0.32, x, y - 0.35, z + 0.22), ...[1.05, 1.75].map((v) => box("flameB", 0.11, 0.05, 0.18, x, y - (v > 1.4 ? 0.25 : 0.3), z + v)),
    cyl("driftB", 0.38, 0.08, x, y, z + 2.1, 12), ...range(10).map((i) => rod(round(i, 0.35, z + 2.18), round(i, 0.35, z + 2.34), 0.013, 0.013, "iron", 4)), ...ring("iron", x, y, z + 2.34, 0.35, 0.012, 10), cyl("flameB", 0.18, 0.34, x, y, z + 2.18, 8), ...range(6).map((i) => rod([x + Math.cos(i * TAU / 6) * 0.19, y + Math.sin(i * TAU / 6) * 0.19, z + 2.18], [x + Math.cos(i * TAU / 6) * 0.19, y + Math.sin(i * TAU / 6) * 0.19, z + 2.52], 0.018, 0.018, "tar", 4)),
    cyl("salt", 0.27, 0.06, x, y, z + 2.52, 8), ...cone(["seaD", "seaB"], x, y, z + 2.58, 0.3, 0.36, 8, "salt"), ...pennant(x, y, z + 2.9, 0.28, "iron", "cloth"));
  out.push(...shed(-0.46, 0.4, 0.62, 0.5, 0.42, 0.3), ...boat(-0.28, -0.42, 0.02, 0.72, 0.18, 0.4, "salt"), ...lamp(0.72, -0.7, 0.6), ...barrel(-0.8, -0.08), ...tuft(-0.82, 0.82, rng), ...tuft(0.84, -0.3, rng));
  return out;
};

/** The great salt pans: nine basins between their dykes, the rakes, the heaps drawn up, the wind wheel that feeds them. */
const marsh = (rng: Rng): P => {
  const out: P = [...strand(3, 3, rng)];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    if (i === 2 && j === 2) continue;
    const x = -0.9 + i * 0.9, y = -0.9 + j * 0.9, stage = (i + j * 2) % 4;
    out.push(box(["brine", "brine", "saltB", "salt"][stage], 0.78, 0.78, 0.025, x, y, 0), ...[-1, 1].flatMap((k) => [box("strandB", 0.88, 0.08, 0.09, x, y + k * 0.42, 0), box("strandB", 0.08, 0.76, 0.088, x + k * 0.42, y, 0)]));
    for (let n = 0; n < 5; n++) out.push(flat("salt", 0.04 + rng() * 0.08, 0.03 + n * 0.0002, 0.003, 7, x + (rng() - 0.5) * 0.55, y + (rng() - 0.5) * 0.55));
    if (stage === 2) for (const [a, b] of [[-0.18, -0.14], [0.16, 0.12], [-0.12, 0.2], [0.2, -0.2]]) out.push(...heap(x + a, y + b, 0.12, 0.19, 0.02));
    if (stage === 3) out.push(...heap(x, y, 0.28, 0.46, 0.02), rod([x + 0.3, y - 0.3, 0.04], [x + 0.14, y - 0.1, 0.6], 0.014, 0.014, "driftB", 5), box("plankB", 0.2, 0.06, 0.04, x + 0.31, y - 0.31, 0.04, 0.8));
  }
  // the wheel house in the last corner, the sluices
  const x = 0.9, y = 0.9, h = 1.5;
  out.push(box("strandB", 0.82, 0.82, 0.09, x, y, 0), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => rod([x + i * 0.3, y + j * 0.3, 0.06], [x + i * 0.1, y + j * 0.1, h], 0.04, 0.032, "driftB", 6)), ...[0.55, 1.05].map((z) => box("plank", 0.6 - z * 0.26, 0.6 - z * 0.26, 0.05, x, y, z)), box("plankC", 0.28, 0.28, 0.2, x, y, h - 0.05), ...pyramid(["sea", "seaB"], x, y, h + 0.15, 0.2, 0.22, "salt"));
  const hub: Vec3 = [x, y - 0.22, h + 0.06];
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3, p = (r: number, o: number): Vec3 => [hub[0] + Math.cos(a) * r - Math.sin(a) * o, hub[1], hub[2] + Math.sin(a) * r + Math.cos(a) * o]; out.push(rod(hub, p(0.55, 0), 0.018, 0.014, "driftB", 5), ...face("salt", [p(0.2, 0.02), p(0.55, 0.02), p(0.55, 0.19), p(0.2, 0.09)])); }
  for (const [a, b] of [[0.45, 0], [-0.45, 0.9], [0.9, -0.45]]) out.push(box("driftB", 0.2, 0.14, 0.04, a, b, 0.1), ...[-1, 1].map((k) => box("driftB", 0.035, 0.14, 0.18, a + k * 0.09, b, 0.02)));
  out.push(...barrel(0.6, 1.28, 0.08, 1, "brine"), ...sack(-1.32, -1.32), ...sack(-1.12, -1.36, 0, "block"), ...lamp(1.34, -1.34, 0.6), ...tuft(-1.34, 1.34, rng), ...tuft(1.34, 0.45, rng));
  return out;
};

/** The harbour: the water, a jetty on its posts, two boats moored, the crates on the quay. */
const harbour = (rng: Rng): P => {
  const out: P = [...strand(3, 3, rng), box("seaC", 2.94, 1.85, 0.03, 0, -0.55, 0)];
  for (let i = 0; i < 26; i++) out.push(box(i % 3 ? "brine" : "salt", 0.1 + rng() * 0.18, 0.022, 0.005, (rng() - 0.5) * 2.6, -0.55 + (rng() - 0.5) * 1.6, 0.031));
  // the quay of stone and the jetty out over the water
  for (let i = 0; i < 12; i++) out.push(box(i % 2 ? "stone" : "stoneB", 0.23, 0.2, 0.2 + (i % 3) * 0.015, -1.34 + i * 0.244, 0.44, 0));
  for (let i = 0; i < 9; i++) out.push(box(["plank", "plankC", "plankB"][i % 3], 0.56, 0.15, 0.04, 0, 0.3 - i * 0.165, 0.18));
  for (const x of [-0.3, 0.3]) for (const y of [0.3, -0.36, -1.04]) out.push(rod([x, y, 0], [x, y, 0.38], 0.046, 0.042, "driftB", 7), cyl("salt", 0.05, 0.035, x, y, 0.38, 7, 0.03));
  out.push(...boat(-0.78, -0.62, 0.02, 1.1, 0.26, Math.PI / 2, "salt"), ...sail(-0.78, -0.62, 0.2, 1.35, "clothB"), ...boat(0.82, -0.78, 0.02, 0.92, 0.23, Math.PI / 2 + 0.25, "cloth"), ...sack(0.82, -0.78, 0.12), rod([-0.3, -0.36, 0.34], [-0.7, -0.45, 0.3], 0.008, 0.008, "rope", 4), rod([0.3, -1.04, 0.34], [0.72, -0.95, 0.3], 0.008, 0.008, "rope", 4));
  // the warehouse, the stores, the light at the end of the quay
  out.push(...shed(-0.66, 1.0, 1.1, 0.66, 0.62, 0.44), ...shed(0.6, 1.04, 0.68, 0.58, 0.46, 0.34), ...barrel(0.55, 0.46, 0.2), ...barrel(0.77, 0.5, 0.2, 1, "brine"), ...barrel(0.66, 0.48, 0.46, 0.9), ...sack(1.04, 0.48, 0.2), ...sack(1.2, 0.46, 0.2, "block"), ...rack(1.22, 0.9, 0.4), ...lamp(-1.3, 0.46, 0.85), ...lamp(0.3, -1.3, 0.55));
  for (const [x, y] of [[-1.28, -1.28], [1.32, -0.3]]) out.push(rod([x, y, 0], [x, y, 0.22], 0.05, 0.045, "driftB", 7), dot("cloth", x, y, 0.27, 0.08));
  return out;
};

/** The careening slip: a great hull on its stocks, its ribs still bare, the scaffold and the sheer legs. */
const careen = (rng: Rng): P => {
  const out: P = [...strand(3, 2, rng)];
  for (let i = 0; i < 6; i++) out.push(box("driftB", 0.12, 0.9, 0.07, -1.05 + i * 0.36, 0.05, 0));
  for (const y of [-0.22, 0.32]) out.push(rod([-1.2, y, 0.11], [1.0, y, 0.11], 0.04, 0.04, "drift", 6));
  const at = (t: number, k: number, v: number): Vec3 => { const b = Math.sqrt(1 - t * t * 0.9); return [t * 1.1 - 0.1, 0.05 + k * 0.46 * b, 0.18 + v * (0.62 + t * t * 0.22) + t * t * 0.08]; };
  const curve: [number, number][] = [[0, 0], [0.5, 0.06], [0.82, 0.3], [0.97, 0.65], [1, 1]];
  for (let i = 0; i < 8; i++) {
    const t = -0.95 + i * 0.27, u = Math.min(0.95, t + 0.27);
    for (const k of [-1, 1]) for (let j = 0; j < 4; j++) {
      // planked at the stern, the ribs bare toward the bow
      if (i < 4 || j < 2) out.push(...face(j < 2 ? "seaD" : j === 2 ? "plankC" : "salt", [at(t, k * curve[j][0], curve[j][1]), at(u, k * curve[j][0], curve[j][1]), at(u, k * curve[j + 1][0], curve[j + 1][1]), at(t, k * curve[j + 1][0], curve[j + 1][1])]));
      out.push(rod(at(u, k * curve[j][0], curve[j][1]), at(u, k * curve[j + 1][0], curve[j + 1][1]), 0.022, 0.022, "drift", 5));
    }
  }
  for (const k of [-1, 1]) for (let i = 0; i < 8; i++) out.push(rod(at(-0.95 + i * 0.237, k, 1), at(-0.95 + (i + 1) * 0.237, k, 1), 0.035, 0.035, "driftB", 5));
  out.push(rod(at(0.95, 0, 0), [1.08, 0.05, 1.45], 0.045, 0.03, "driftB", 6), rod(at(-0.95, 0, 0), [-1.22, 0.05, 1.18], 0.045, 0.035, "driftB", 6), ...[-0.55, 0.2, 0.7].flatMap((x) => [-1, 1].map((k) => rod([x, 0.05 + k * 0.72, 0], [x, 0.05 + k * 0.42, 0.58], 0.028, 0.024, "driftB", 5))));
  // the scaffold before the hull, the sheer legs behind with their load
  for (const x of [-0.7, -0.05, 0.6]) out.push(rod([x, -0.68, 0], [x, -0.68, 0.72], 0.028, 0.028, "driftB", 6));
  out.push(box("plank", 1.46, 0.2, 0.035, -0.05, -0.68, 0.46), rod([0.62, -0.72, 0], [0.86, -0.72, 0.48], 0.016, 0.016, "hide", 4), rod([0.76, -0.72, 0], [1.0, -0.72, 0.48], 0.016, 0.016, "hide", 4), ...barrel(-0.4, -0.68, 0.5, 0.6, "tar"));
  for (const x of [0.9, 1.34]) out.push(rod([x, 0.72, 0], [1.1, 0.46, 1.8], 0.045, 0.032, "drift", 6));
  out.push(rod([1.1, 0.46, 1.8], [0.5, 0.2, 1.62], 0.03, 0.025, "driftB", 5), rod([0.5, 0.2, 1.62], [0.5, 0.2, 1.05], 0.008, 0.008, "rope", 4), box("plankC", 0.5, 0.08, 0.08, 0.5, 0.2, 0.98),
    ...range(4).map((i) => box(i % 2 ? "plank" : "plankC", 0.8, 0.11, 0.045, -1.0, -0.82 + (i % 2) * 0.03, i * 0.046, 0.05 * i)), ...barrel(1.26, -0.66, 0, 1, "tar"), rock("stoneB", 1.0, -0.72, 0.08, 0.13, 0.11, 0.1, rng, 0.3, 0), box("iron", 0.2, 0.12, 0.1, 0.96, -0.72, 0.16), ...lamp(-1.34, 0.72, 0.75), ...pennant(1.1, 0.46, 1.8, 0.35, "driftB", "cloth"), ...tuft(-1.3, 0.3, rng));
  return out;
};

/** The arch of the whale: its jaws set up over the way, the great skull and ribs on the sand. */
const whale = (rng: Rng): P => {
  const out: P = [...strand(2, 2, rng), flat("stone", 0.7, 0.02, 0.006, 18, 0, 0), flat("salt", 0.55, 0.027, 0.004, 16, 0, 0)];
  for (const k of [-1, 1]) {
    const pts: Vec3[] = [[k * 0.7, -0.34, 0], [k * 0.72, -0.34, 0.7], [k * 0.56, -0.34, 1.25], [k * 0.3, -0.34, 1.65], [k * 0.02, -0.34, 1.82]];
    for (let i = 0; i + 1 < pts.length; i++) out.push(rod(pts[i], pts[i + 1], 0.09 - i * 0.015, 0.075 - i * 0.015, "salt", 8));
    out.push(cyl("stoneB", 0.14, 0.16, k * 0.7, -0.34, 0, 8, 0.11), cyl("rope", 0.1, 0.1, k * 0.715, -0.34, 0.5, 8));
  }
  // the ribs behind, lower and lower
  out.push(rod([0, 0.08, 0.16], [0, 0.88, 0.1], 0.07, 0.05, "saltB", 7));
  for (let i = 0; i < 4; i++) {
    const y = 0.16 + i * 0.22, s = 1 - i * 0.16;
    for (const k of [-1, 1]) out.push(rod([0, y, 0.16], [k * 0.38 * s, y, 0.3 * s], 0.035, 0.03, "salt", 6), rod([k * 0.38 * s, y, 0.3 * s], [k * 0.4 * s, y, 0.68 * s], 0.03, 0.022, "salt", 6), rod([k * 0.4 * s, y, 0.68 * s], [k * 0.22 * s, y, 0.9 * s], 0.022, 0.012, "salt", 6));
  }
  out.push(rock("salt", 0.02, -0.02, 0.17, 0.2, 0.22, 0.15, rng, 0.15, 1), rock("saltB", 0.02, -0.22, 0.1, 0.1, 0.18, 0.08, rng, 0.15, 1), ...[-1, 1].map((k) => dot("dark", 0.02 + k * 0.13, -0.16, 0.24, 0.035)),
    ...pennant(0, -0.34, 1.82, 0.36, "driftB", "cloth"), ...lamp(-0.78, -0.78, 0.6), ...lamp(0.78, -0.78, 0.6), ...tuft(-0.76, 0.6, rng), ...tuft(0.74, 0.72, rng), ...barrel(0.78, 0.2), rock("stone", -0.78, 0.02, 0.07, 0.14, 0.12, 0.11, rng, 0.3, 0));
  return out;
};

/** The brine screw: a long trough climbing from its pool on trestles, the screw within, the crank at the top. */
const brineScrew = (rng: Rng): P => {
  const out: P = [...patch("strand", 3, 1, rng), flat("strandB", 0.42, 0.02, 0.05, 12, -1.06, 0), flat("brine", 0.35, 0.03, 0.05, 12, -1.06, 0)];
  const a: Vec3 = [-1.15, 0, 0.1], b: Vec3 = [0.85, 0, 1.35], at = (t: number, dy: number, dz: number): Vec3 => [a[0] + (b[0] - a[0]) * t, dy, a[2] + (b[2] - a[2]) * t + dz];
  out.push(...face("plank", [at(0, -0.19, 0), at(1, -0.19, 0), at(1, 0.19, 0), at(0, 0.19, 0)], 0.04), ...face("plankC", [at(0, 0.19, 0), at(1, 0.19, 0), at(1, 0.21, 0.24), at(0, 0.21, 0.24)], 0.035), rod(at(0, -0.2, 0.09), at(1, -0.2, 0.09), 0.025, 0.025, "driftB", 5), rod(at(0, 0, 0.14), at(1.04, 0, 0.14), 0.035, 0.035, "iron", 6));
  for (let i = 0; i < 90; i++) { const p = (j: number): Vec3 => { const q = at(j / 90, 0, 0.14), w = j / 90 * TAU * 7; return [q[0] - Math.sin(w) * 0.06, Math.cos(w) * 0.17, q[2] + Math.sin(w) * 0.16]; }; out.push(rod(p(i), p(i + 1), 0.025, 0.025, "salt", 4)); }
  for (const t of [0.3, 0.55, 0.8, 1]) for (const k of [-1, 1]) out.push(rod([at(t, 0, 0)[0], k * 0.34, 0], at(t, k * 0.22, 0), 0.03, 0.025, "drift", 5), rod([at(t, 0, 0)[0], -0.3, 0.06], at(t, 0.2, -0.08), 0.014, 0.014, "driftB", 4));
  const [x, , z] = at(1.04, 0, 0.14);
  out.push(...ring("driftB", x, 0, z, 0.001, 0.03, 4), ...range(8).map((i) => rod([x, 0, z], [x, Math.cos(i * TAU / 8) * 0.34, z + Math.sin(i * TAU / 8) * 0.34], 0.022, 0.022, "driftB", 4)), ...range(12).map((i) => rod([x, Math.cos(i * TAU / 12) * 0.34, z + Math.sin(i * TAU / 12) * 0.34], [x, Math.cos((i + 1) * TAU / 12) * 0.34, z + Math.sin((i + 1) * TAU / 12) * 0.34], 0.03, 0.03, "plankB", 5)));
  out.push(...face("brine", [[0.9, -0.08, 1.3], [1.06, -0.08, 0.38], [1.06, 0.08, 0.38], [0.9, 0.08, 1.3]], 0.02), cyl("driftB", 0.26, 0.38, 1.14, 0, 0, 10), cyl("brine", 0.22, 0.015, 1.14, 0, 0.38, 10), ...ring("iron", 1.14, 0, 0.26, 0.265, 0.015, 10), ...heap(0.2, -0.36, 0.11, 0.16), ...barrel(1.3, -0.34, 0, 0.7));
  return out;
};

/** The cod flakes: a long frame of crossed poles, the split fish hung down both its slopes. */
const flakes = (rng: Rng): P => {
  const out: P = [...patch("strand", 1, 3, rng)], h = 1.15, w = 0.42;
  for (const y of [-1.3, -0.65, 0, 0.65, 1.3]) out.push(...[-1, 1].map((k) => rod([k * w, y, 0], [-k * 0.09, y, h + 0.14], 0.032, 0.024, "driftB", 6)), boulder(-w, y, 0.07, 0.07, rng), boulder(w, y, 0.07, 0.07, rng));
  out.push(rod([0, -1.42, h], [0, 1.42, h], 0.035, 0.035, "drift", 6));
  for (const k of [-1, 1]) for (const [u, z] of [[0.36, 0.84], [0.66, 0.46]]) {
    const x = k * w * u * 0.95;
    out.push(rod([x, -1.36, z], [x, 1.36, z], 0.014, 0.014, "driftB", 4), ...range(19).flatMap((i) => { const y = -1.26 + i * 0.14; return rng() < 0.12 ? [] : [rod([x + k * 0.035, y, z], [x + k * 0.09, y, z - 0.25], 0.05, 0.008, i % 4 ? "fish" : "salt", 4)]; }));
  }
  out.push(...barrel(0.3, -1.34, 0, 0.7), ...tuft(-0.36, 1.36, rng));
  return out;
};

/** The seamark: a tall thin mast on its cairn, its ball and its two triangles for the boats, guyed to the rocks. */
const beacon = (rng: Rng): P => {
  const out: P = [...patch("strand", 1, 1, rng)];
  for (const [x, y, z, r] of [[-0.18, -0.06, 0.02, 0.2], [0.18, -0.02, 0.02, 0.19], [0.02, 0.18, 0.02, 0.2], [0, -0.14, 0.1, 0.15], [-0.05, 0.05, 0.2, 0.17]]) out.push(rock("stoneB", x, y, z + r * 0.4, r, r * 0.9, r * 0.8, rng, 0.3, 1));
  out.push(cyl("salt", 0.055, 0.85, 0, 0, 0.3, 8), cyl("sea", 0.052, 0.6, 0, 0, 1.15, 8), cyl("salt", 0.045, 0.75, 0, 0, 1.75, 8));
  out.push(dot("cloth", 0, 0, 1.95, 0.17, 0.17), ...ring("driftB", 0, 0, 1.95, 0.172, 0.012, 10), ...cone(["sea", "seaD"], 0, 0, 2.5, 0.2, 0.26, 8, "salt"), cyl("salt", 0.008, 0.24, 0, 0, 2.26, 8, 0.2), ...pennant(0, 0, 2.74, 0.3, "iron", "cloth"));
  for (const [x, y] of [[-0.44, -0.3], [0.44, -0.24], [0.06, 0.45]]) out.push(rod([0, 0, 1.7], [x, y, 0.05], 0.007, 0.007, "rope", 4), boulder(x, y, 0.06, 0.06, rng));
  out.push(...tuft(-0.34, 0.3, rng), ...tuft(0.36, 0.26, rng));
  return out;
};

export const COAST_DECOR: readonly Decor[] = [
  { id: "saltLightRock", name: "Phare sur son rocher", w: 2, h: 2, draw: lightRock },
  { id: "saltGreatPans", name: "Les grands marais salants", w: 3, h: 3, draw: marsh },
  { id: "saltHarbour", name: "Le port aux barques", w: 3, h: 3, draw: harbour },
  { id: "saltCareen", name: "La cale de carénage", w: 3, h: 2, draw: careen },
  { id: "saltFlakes", name: "Les claies à morue", w: 1, h: 3, draw: flakes },
  { id: "saltWhale", name: "L’arche de la baleine", w: 2, h: 2, draw: whale },
  { id: "saltBeacon", name: "L’amer", w: 1, h: 1, draw: beacon },
  { id: "saltScrew", name: "La vis à saumure", w: 3, h: 1, draw: brineScrew },
];
