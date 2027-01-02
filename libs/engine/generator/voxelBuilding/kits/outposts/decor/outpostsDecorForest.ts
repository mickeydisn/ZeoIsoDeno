/**
 * The ornaments of the forest folk (age 2): living trees and clearings, each on its own footprint and with its own
 * outline. Drawn about the middle of their tiles: x from -w/2 to w/2, y from -h/2 to h/2, fronts to -y. Listed by
 * outpostsDecor.ts; the outpost generator does not build them. Pure.
 */
import { box, cyl, flat, type Primitive, rock, rod, type Rng, type Vec3 } from "../../homes/homesTools.ts";
import { cone, dot, face, type P, range } from "../cut/outpostsCutShell.ts";
import { pine } from "../outposts.ts";
import type { Decor } from "../outpostsDecor.ts";

const TAU = Math.PI * 2;
const moss = (spots: readonly (readonly [number, number, number])[], role = "mossB"): P => spots.map(([x, y, r], i) => flat(role, r, 0.005 + i * 0.0004, 0.004, 11, x, y, i));
const tuft = (x: number, y: number, rng: Rng, flower?: string): P => [...range(5).map(() => rod([x, y, 0], [x + (rng() - 0.5) * 0.16, y + (rng() - 0.5) * 0.16, 0.07 + rng() * 0.08], 0.014, 0.004, "pineC", 4)), ...flower ? [dot(flower, x + 0.02, y, 0.14, 0.03)] : []];
const mushroom = (x: number, y: number, z: number, k: number, cap = "red"): P => [cyl("cut", 0.03 * k, 0.1 * k, x, y, z, 7), cyl(cap, 0.095 * k, 0.065 * k, x, y, z + 0.09 * k, 9, 0.015), dot("tealB", x + 0.03 * k, y - 0.04 * k, z + 0.135 * k, 0.014 * k)];
/** A crown of leaves: a few rough masses. */
const crown = (x: number, y: number, z: number, r: number, rng: Rng, i = 0): Primitive => rock(["pine", "pineB", "pineC"][i % 3], x, y, z, r, r, r * 0.62, rng, 0.28, 1);
const logAt = (a: Vec3, b: Vec3, r: number, role = "log"): P => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...u);
  const end = (p: Vec3, s: number) => rod(p, [p[0] + u[0] / l * 0.016 * s, p[1] + u[1] / l * 0.016 * s, p[2] + u[2] / l * 0.016 * s], r * 0.8, r * 0.8, "cut", 9);
  return [rod(a, b, r, r, role, 9), end(a, -1), end(b, 1)];
};

/** The great tree of the clan: roots, a door and windows in its bole, a stair winding to the decks, a vast crown. */
const elderTree = (rng: Rng): P => {
  const out: P = [...moss([[0, 0, 1.3], [-0.7, -0.6, 0.6], [0.8, 0.5, 0.55]])];
  out.push(cyl("logB", 0.62, 1.0, 0, 0.1, 0, 11, 0.46), cyl("logB", 0.46, 1.3, 0, 0.1, 1.0, 11, 0.32));
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, far = 0.95 + rng() * 0.35; out.push(rod([Math.cos(a) * 0.45, 0.1 + Math.sin(a) * 0.45, 0.5], [Math.cos(a) * far, 0.1 + Math.sin(a) * far, 0], 0.14, 0.035, i % 2 ? "logB" : "logD", 7)); }
  out.push(box("cut", 0.4, 0.1, 0.62, 0, -0.5, 0), box("red", 0.3, 0.06, 0.55, 0, -0.55, 0), ...face("shake", [[-0.3, -0.45, 0.82], [0.3, -0.45, 0.82], [0.3, -0.72, 0.64], [-0.3, -0.72, 0.64]], 0.04), box("flameB", 0.06, 0.16, 0.2, -0.5, 0.1, 0.75), box("flameB", 0.15, 0.06, 0.18, 0.18, -0.34, 1.35));
  const step = (i: number): Vec3 => { const a = -1.0 + i * 0.3; return [Math.cos(a) * 0.66, 0.1 + Math.sin(a) * 0.66, 0.12 + i * 0.105]; };
  for (let i = 0; i < 15; i++) { const p = step(i); out.push(box("cut", 0.24, 0.13, 0.04, p[0], p[1], p[2], -1.0 + i * 0.3), rod([p[0], p[1], p[2]], [p[0] * 1.14, 0.1 + (p[1] - 0.1) * 1.14, p[2] + 0.32], 0.016, 0.016, "logD", 4)); }
  const deck = (z: number, r: number) => { out.push(cyl("logD", r, 0.07, 0, 0.1, z, 12)); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = a + TAU / 12, p = (q: number, h: number): Vec3 => [Math.cos(q) * r * 0.95, 0.1 + Math.sin(q) * r * 0.95, h]; out.push(rod(p(a, z), p(a, z + 0.32), 0.022, 0.022, "cut", 5), rod(p(a, z + 0.3), p(b, z + 0.3), 0.022, 0.022, "logD", 5)); } };
  deck(1.7, 0.82);
  out.push(box("flameB", 0.16, 0.05, 0.16, -0.06, -0.24, 2.0));
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU, x = Math.cos(a) * 0.85, y = 0.2 + Math.sin(a) * 0.75, z = 2.55 + (i % 3) * 0.2;
    out.push(rod([0, 0.1, 2.05], [x, y, z], 0.11, 0.05, "logB", 7), crown(x, y, z + 0.12, 0.52, rng, i), crown(x * 0.55, y * 0.6 + 0.04, z + 0.42, 0.5, rng, i + 1));
  }
  out.push(crown(0, 0.15, 3.45, 0.66, rng, 2), ...[[-0.8, -0.2], [0.75, -0.25]].flatMap(([x, y]) => [rod([x, y, 2.5], [x, y, 2.0], 0.008, 0.008, "rope", 4), box("flameB", 0.1, 0.1, 0.13, x, y, 1.87), box("logD", 0.14, 0.14, 0.03, x, y, 2.0)]),
    ...mushroom(-1.05, -0.7, 0, 1.6), ...mushroom(-0.88, -0.85, 0, 1.1), ...tuft(1.1, -0.8, rng, "flameB"), ...tuft(0.9, -1.0, rng), ...tuft(-1.2, 0.4, rng));
  return out;
};
/** The rope walk: two tall pines, their platforms and the sagging bridge slung between them. */
const ropeBridge = (rng: Rng): P => {
  const out: P = [...moss([[-1.1, 0, 0.36], [1.1, 0, 0.36]])];
  for (const k of [-1, 1]) {
    const x = k * 1.12;
    out.push(rod([x, 0.04, 0], [x, 0.04, 2.5], 0.16, 0.07, "logB", 9), ...[0, 1, 2].flatMap((i) => [cyl(["pine", "pineB", "pineC"][i], 0.4 - i * 0.08, 0.6, x, 0.04, 2.05 + i * 0.36, 9, 0.01)]), cyl("logD", 0.34, 0.07, x, 0.04, 1.2, 9), rod([x, -0.1, 0.8], [x - k * 0.2, -0.2, 1.2], 0.03, 0.03, "logD", 5));
  }
  const at = (t: number, s: number, h: number): Vec3 => [-0.82 + t * 1.64, s, 1.24 - Math.sin(t * Math.PI) * 0.3 + h];
  for (let i = 0; i < 15; i++) { const [x, , z] = at((i + 0.5) / 15, 0, 0); out.push(box(i % 2 ? "cut" : "cutB", 0.09, 0.38, 0.035, x, 0, z)); }
  for (let i = 0; i < 10; i++) for (const s of [-0.2, 0.2]) out.push(rod(at(i / 10, s, 0.36), at((i + 1) / 10, s, 0.36), 0.016, 0.016, "rope", 4), rod(at(i / 10, s, 0), at((i + 1) / 10, s, 0), 0.014, 0.014, "rope", 4), rod(at(i / 10, s, 0), at(i / 10, s, 0.36), 0.008, 0.008, "rope", 4));
  for (const y of [-0.3, -0.12]) out.push(rod([-1.22, y, 0], [-1.14, y + 0.08, 1.2], 0.018, 0.018, "cut", 5));
  out.push(...range(6).map((i) => rod([-1.215 + i * 0.012, -0.3 + i * 0.012, 0.15 + i * 0.18], [-1.215 + i * 0.012, -0.12 + i * 0.012, 0.15 + i * 0.18], 0.012, 0.012, "cut", 4)), ...mushroom(0.1, 0.22, 0, 1.2), ...tuft(-0.35, -0.2, rng, "tealB"), ...tuft(0.45, 0.1, rng), rock("mossB", 0.0, -0.18, 0.06, 0.18, 0.14, 0.1, rng, 0.25, 1));
  return out;
};
/** A straw skep on its stump. */
const skep = (x: number, y: number, z: number): P => [...range(5).map((i) => cyl(i % 2 ? "cutB" : "rope", 0.17 - i * i * 0.007, 0.075, x, y, z + i * 0.07, 11, 0.16 - (i + 1) ** 2 * 0.007)), dot("dark", x, y - 0.165, z + 0.07, 0.03)];
/** The bee garden: skeps on stumps and hollow log hives among the flowers, the bees about. */
const bees = (rng: Rng): P => {
  const out: P = [...moss([[0, 0, 0.9], [0.4, -0.4, 0.55]], "moss")];
  for (const [x, y, z] of [[-0.55, 0.45, 0.32], [0.05, 0.62, 0.18], [0.62, 0.34, 0.42], [-0.62, -0.25, 0.14]]) out.push(cyl("logB", 0.19, z, x, y, 0, 9, 0.17), cyl("cut", 0.175, 0.015, x, y, z, 9), ...skep(x, y, z + 0.015));
  for (const [x, y, h] of [[0.34, -0.2, 0.72], [-0.12, 0.06, 0.58]]) out.push(cyl("log", 0.14, h, x, y, 0, 9, 0.13), ...face("shake", [[x - 0.2, y - 0.2, h], [x + 0.2, y - 0.2, h], [x + 0.2, y + 0.2, h + 0.14], [x - 0.2, y + 0.2, h + 0.14]], 0.05), dot("dark", x, y - 0.14, h * 0.62, 0.035), box("cut", 0.14, 0.07, 0.025, x, y - 0.16, h * 0.5));
  for (let i = 0; i < 26; i++) { const a = rng() * TAU, d = 0.35 + rng() * 0.55; out.push(...tuft(Math.cos(a) * d, Math.sin(a) * d - 0.1, rng, ["flameB", "tealB", "red", "amber"][i % 4])); }
  for (let i = 0; i < 12; i++) { const x = (rng() - 0.5) * 1.4, y = (rng() - 0.5) * 1.3, z = 0.5 + rng() * 0.5; out.push(dot("amberB", x, y, z, 0.022), dot("dark", x + 0.025, y, z, 0.016)); }
  return out;
};
/** The charcoal stack: the earth-covered mound smoking from its vents, the bark hut of the watcher, the cord of wood. */
const charcoal = (rng: Rng): P => {
  const out: P = [flat("dark", 0.66, 0.006, 0.006, 16, -0.24, -0.1), flat("earthB", 0.5, 0.012, 0.004, 12, 0.3, -0.36)];
  out.push({ shape: "lathe", sides: 14, role: "earthB", pos: [-0.3, -0.12, 0], profile: [[0.6, 0], [0.55, 0.24], [0.42, 0.48], [0.22, 0.64], [0, 0.68]] });
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; out.push(...logAt([-0.3 + Math.cos(a) * 0.66, -0.12 + Math.sin(a) * 0.66, 0.02], [-0.3 + Math.cos(a) * 0.52, -0.12 + Math.sin(a) * 0.52, 0.2], 0.04, i % 2 ? "log" : "logB")); }
  for (let i = 0; i < 6; i++) { const a = i * 1.1; out.push(dot(i % 2 ? "flame" : "dark", -0.3 + Math.cos(a) * 0.45, -0.12 + Math.sin(a) * 0.45, 0.38, 0.045)); }
  out.push(cyl("dark", 0.12, 0.05, -0.3, -0.12, 0.66, 8), ...range(5).map((i) => rock(i % 2 ? "stone" : "stoneB", -0.3 + i * 0.09, -0.12 + i * 0.06, 0.86 + i * 0.26, 0.09 + i * 0.04, 0.09 + i * 0.04, 0.07 + i * 0.028, rng, 0.14, 1)));
  out.push(...cone(["logB", "log", "logD"], 0.56, 0.52, 0, 0.36, 0.95, 9, "logD"), box("dark", 0.2, 0.05, 0.36, 0.56, 0.21, 0), rod([0.56, 0.52, 0.9], [0.56, 0.52, 1.2], 0.018, 0.012, "logD", 5));
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) out.push(...logAt([0.4 + (i + j / 2) * 0.13, -0.78, 0.065 + j * 0.11], [0.4 + (i + j / 2) * 0.13, -0.38, 0.065 + j * 0.11], 0.062, (i + j) % 2 ? "log" : "logB"));
  out.push(rod([0.2, -0.7, 0.02], [0.36, -0.5, 0.56], 0.018, 0.018, "cut", 5), box("iron", 0.18, 0.04, 0.1, 0.2, -0.7, 0.02), rock("dark", -0.74, -0.68, 0.08, 0.16, 0.14, 0.1, rng, 0.35, 0), ...pine(-0.66, 0.62, 0.7, rng));
  return out;
};
/** The totem of the clan: one carved pole, its beasts and spread wings. */
const totem = (rng: Rng): P => {
  const out: P = [...moss([[0, 0, 0.42]]), cyl("log", 0.17, 1.9, 0, 0, 0, 9, 0.14)];
  for (const [z, role, k] of [[0.22, "red", 1.1], [0.82, "amber", 1], [1.38, "teal", 0.92]] as const) out.push(box("logB", 0.38 * k, 0.34 * k, 0.4, 0, -0.02, z), box(role, 0.4 * k, 0.36 * k, 0.06, 0, -0.02, z + 0.4), ...[-1, 1].flatMap((s) => [box("tealB", 0.09, 0.02, 0.08, s * 0.09 * k, -0.2 * k, z + 0.25), box("dark", 0.04, 0.02, 0.04, s * 0.09 * k, -0.215 * k, z + 0.27)]), box(role, 0.09, 0.1, 0.13, 0, -0.22 * k, z + 0.11), box("cut", 0.24 * k, 0.03, 0.05, 0, -0.19 * k, z + 0.03));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) out.push(...face(["red", "amber", "teal", "cutB"][i], [[s * 0.1, 0, 1.92 - i * 0.09], [s * (0.56 - i * 0.07), 0, 2.16 - i * 0.14], [s * (0.5 - i * 0.07), 0, 2.02 - i * 0.14], [s * 0.1, 0, 1.82 - i * 0.09]], 0.05));
  out.push(dot("logB", 0, 0, 2.02, 0.14, 0.16), box("amber", 0.07, 0.16, 0.07, 0, -0.16, 1.98), ...[-1, 1].map((s) => rod([s * 0.07, 0, 2.14], [s * 0.14, 0, 2.3], 0.03, 0.008, "cut", 5)), rock("stone", -0.3, -0.2, 0.06, 0.13, 0.11, 0.09, rng, 0.25, 0), rock("stoneB", 0.3, 0.14, 0.05, 0.11, 0.1, 0.08, rng, 0.25, 0), ...tuft(0.3, -0.26, rng, "flameB"), ...tuft(-0.32, 0.22, rng));
  return out;
};
/** The stump house: a huge old stump with its door, a mushroom for a roof. */
const stumpHome = (rng: Rng): P => {
  const out: P = [...moss([[0, 0, 0.46]]), cyl("logB", 0.34, 0.58, 0, 0.02, 0, 10, 0.29)];
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5; out.push(rod([Math.cos(a) * 0.24, 0.02 + Math.sin(a) * 0.24, 0.24], [Math.cos(a) * 0.47, 0.02 + Math.sin(a) * 0.47, 0], 0.08, 0.02, "logB", 6)); }
  out.push(box("cut", 0.21, 0.07, 0.34, 0, -0.29, 0), box("red", 0.15, 0.05, 0.3, 0, -0.32, 0), dot("cut", 0.04, -0.35, 0.16, 0.018), dot("flameB", -0.22, -0.22, 0.36, 0.06),
    { shape: "lathe", sides: 14, role: "red", pos: [0, 0.02, 0.56], profile: [[0.49, 0], [0.46, 0.14], [0.34, 0.34], [0.16, 0.48], [0, 0.52]] }, cyl("cut", 0.47, 0.04, 0, 0.02, 0.53, 14),
    ...range(9).map((i) => { const a = i * 2.3, t = 0.25 + (i % 3) * 0.25; return dot("tealB", Math.cos(a) * 0.46 * Math.cos(t * 1.3), 0.02 + Math.sin(a) * 0.46 * Math.cos(t * 1.3), 0.58 + Math.sin(t * 1.3) * 0.48, 0.045, 0.03); }),
    cyl("stone", 0.07, 0.26, 0.14, 0.14, 0.86, 7), dot("stoneB", 0.18, 0.16, 1.24, 0.06), ...mushroom(-0.36, -0.3, 0, 1), ...mushroom(0.38, -0.2, 0, 0.75), ...tuft(0.3, -0.38, rng, "flameB"));
  return out;
};
/** The fallen giant: a long hollow trunk, mossed over, a young tree on its back. */
const fallen = (rng: Rng): P => {
  const out: P = [...moss([[-0.8, 0.02, 0.44], [0, 0, 0.5], [0.8, -0.02, 0.44]])];
  out.push(rod([-1.1, 0, 0.3], [0.3, 0.04, 0.32], 0.32, 0.29, "logB", 11), rod([0.3, 0.04, 0.32], [1.05, -0.06, 0.22], 0.29, 0.19, "log", 11), rod([-1.14, 0, 0.3], [-1.1, 0, 0.3], 0.27, 0.27, "cut", 11), rod([-1.17, 0, 0.3], [-1.13, 0, 0.3], 0.18, 0.18, "dark", 11));
  for (const [x, a] of [[-1.05, 0.4], [-1.05, 2.4], [-1.05, -0.7]]) out.push(rod([x, Math.cos(a) * 0.24, 0.3 + Math.sin(a) * 0.24], [x - 0.34, Math.cos(a) * 0.46, Math.max(0.02, 0.3 + Math.sin(a) * 0.5)], 0.08, 0.02, "logD", 6));
  for (let i = 0; i < 9; i++) out.push(rock(i % 2 ? "moss" : "mossB", -0.8 + i * 0.2 + (rng() - 0.5) * 0.1, (rng() - 0.5) * 0.24, 0.57 - Math.max(0, i - 6) * 0.07, 0.14, 0.12, 0.055, rng, 0.3, 1));
  out.push(rod([0.55, 0.02, 0.45], [0.9, 0.2, 0.9], 0.07, 0.02, "logD", 6), rod([-0.2, 0, 0.55], [-0.22, 0, 1.0], 0.035, 0.018, "logB", 6), crown(-0.22, 0, 1.1, 0.24, rng, 2), crown(-0.14, 0.05, 1.28, 0.16, rng, 1),
    ...[[-0.55, -0.31, 0.3], [-0.42, -0.33, 0.2], [0.1, -0.3, 0.36]].flatMap(([x, y, z]) => mushroom(x, y, z, 0.9, "amber")), ...mushroom(1.3, 0.2, 0, 1.3), ...mushroom(1.2, 0.34, 0, 0.8), ...tuft(0.4, -0.4, rng, "tealB"), ...tuft(-0.8, -0.4, rng), ...tuft(1.3, -0.3, rng, "flameB"));
  return out;
};
/** A deer; `drinks`: head down to the brook. */
function deer(x: number, y: number, k: number, way: number, drinks: boolean): P {
  const head: Vec3 = drinks ? [x + way * 0.42 * k, y, 0.18 * k] : [x + way * 0.34 * k, y, 0.82 * k];
  return [...[-0.17, 0.17].flatMap((a) => [-0.07, 0.07].map((b) => rod([x + a * k, y + b * k, 0], [x + a * k, y + b * k, 0.36 * k], 0.022 * k, 0.034 * k, "logB", 6))), rock("log", x, y, 0.45 * k, 0.26 * k, 0.12 * k, 0.14 * k, () => 0.5, 0.05, 1),
    rod([x + way * 0.18 * k, y, 0.48 * k], head, 0.07 * k, 0.045 * k, "log", 7), rock("log", head[0] + way * 0.05 * k, y, head[2] + 0.02, 0.1 * k, 0.065 * k, 0.065 * k, () => 0.5, 0.05, 1), dot("dark", head[0] + way * 0.15 * k, y, head[2], 0.022 * k), dot("cut", x - way * 0.27 * k, y, 0.52 * k, 0.05 * k),
    ...drinks ? [] : [-1, 1].flatMap((s) => [rod([head[0], y + s * 0.04, head[2] + 0.06], [head[0] - way * 0.06, y + s * 0.2 * k, head[2] + 0.26 * k], 0.016, 0.012, "cut", 5), rod([head[0] - way * 0.04, y + s * 0.13 * k, head[2] + 0.18 * k], [head[0] + way * 0.08, y + s * 0.17 * k, head[2] + 0.3 * k], 0.012, 0.008, "cut", 5)])];
}
/** The clearing of the deer: a winding brook and its stepping stones, a stag and a hind, birches at the back. */
const glade = (rng: Rng): P => {
  const out: P = [...moss([[-0.6, 0.3, 0.7], [0.7, 0.35, 0.65]], "moss")];
  for (let i = 0; i < 22; i++) { const t = i / 21, x = -1.3 + t * 2.6, y = -0.32 + Math.sin(t * 7) * 0.22; out.push(flat("water", 0.18 + Math.sin(t * Math.PI) * 0.06, 0.016 + i * 0.0002, 0.005, 10, x, y, i), ...i % 5 === 2 ? [flat("waterB", 0.07, 0.03, 0.003, 8, x, y)] : []); if (i % 3 === 0) out.push(rock(i % 2 ? "stone" : "stoneB", x, y + 0.24, 0.04, 0.09, 0.08, 0.06, rng, 0.3, 0)); }
  for (const x of [0.05, 0.18, 0.3]) out.push(cyl("stone", 0.09, 0.07, x, -0.66 + (x - 0.05) * 2.4, 0, 8));
  out.push(...deer(-0.55, 0.24, 1.05, 1, false), ...deer(0.82, -0.02, 0.9, -1, true));
  for (const [x, y, h] of [[-1.22, 0.7, 1.5], [-0.86, 0.82, 1.15], [1.18, 0.74, 1.35], [0.42, 0.86, 0.9]]) out.push(rod([x, y, 0], [x + 0.03, y, h], 0.06, 0.035, "tealB", 7), ...range(4).map((i) => cyl("logD", 0.062 - i * 0.005, 0.03, x + i * 0.006, y, 0.2 + i * h * 0.19, 7)), crown(x, y, h + 0.1, 0.27, rng, 2), crown(x + 0.08, y - 0.04, h + 0.32, 0.18, rng, 1));
  for (let i = 0; i < 14; i++) out.push(...tuft((rng() - 0.5) * 2.6, rng() < 0.5 ? 0.45 + rng() * 0.4 : -0.7 - rng() * 0.2, rng, i % 3 ? undefined : "tealB"));
  return out;
};
/** The tanning ground: great hides stretched on frames in a crescent, the fleshing beam and the vats. */
const tannery = (rng: Rng): P => {
  const out: P = [flat("earth", 0.9, 0.006, 0.005, 14, 0, -0.05)];
  for (const [x, y, a, role] of [[-0.64, 0.22, 0.75, "cutB"], [0, 0.6, 0, "hide"], [0.64, 0.22, -0.75, "earth"]] as const) {
    const at = (u: number, z: number, d = 0): Vec3 => [x + Math.cos(a) * u + Math.sin(a) * d, y + Math.sin(a) * u - Math.cos(a) * d, z];
    out.push(rod(at(-0.34, 0), at(-0.3, 1.06), 0.035, 0.03, "logD", 6), rod(at(0.34, 0), at(0.3, 1.06), 0.035, 0.03, "logD", 6), rod(at(-0.36, 1.0), at(0.36, 1.0), 0.028, 0.028, "logD", 6), rod(at(-0.36, 0.2), at(0.36, 0.2), 0.028, 0.028, "logD", 6),
      ...[[0.9, 0.14, 0.76, 0.25], [0.76, 0.25, 0.62, 0.17], [0.62, 0.17, 0.44, 0.19], [0.44, 0.19, 0.28, 0.27]].flatMap(([z0, w0, z1, w1]) => face(role, [at(-w0, z0, 0.01), at(w0, z0, 0.01), at(w1, z1, 0.01), at(-w1, z1, 0.01)], 0.025)),
      rod(at(0, 0.34, 0.04), at(0, 0.86, 0.04), 0.012, 0.012, "logB", 4),
      ...[[-0.14, 0.9, -0.28, 1.0], [0.14, 0.9, 0.28, 1.0], [-0.26, 0.3, -0.32, 0.2], [0.26, 0.3, 0.32, 0.2]].map(([u, z, v, w]) => rod(at(u, z), at(v, w), 0.008, 0.008, "rope", 4)));
  }
  out.push(...logAt([-0.4, -0.3, 0.06], [0.02, -0.34, 0.42], 0.1, "log"), rod([-0.02, -0.33, 0.03], [-0.02, -0.33, 0.34], 0.03, 0.03, "logD", 5), box("cutB", 0.18, 0.24, 0.035, -0.12, -0.33, 0.43), ...[[0.42, -0.32, "earthB"], [0.66, -0.56, "red"]].flatMap(([x, y, c]) => [cyl("logB", 0.17, 0.2, x as number, y as number, 0, 11, 0.19), cyl("iron", 0.19, 0.025, x as number, y as number, 0.13, 11), cyl(c as string, 0.155, 0.015, x as number, y as number, 0.2, 11)]),
    ...[0, 1, 2].map((i) => box(i % 2 ? "cutB" : "hide", 0.4 - i * 0.04, 0.3, 0.06, -0.62 + i * 0.02, -0.6, i * 0.06)), rod([0.3, -0.7, 0.03], [0.02, -0.66, 0.06], 0.02, 0.02, "cut", 5), ...tuft(-0.85, 0.6, rng), ...tuft(0.85, 0.66, rng, "flameB"));
  return out;
};

export const FOREST_DECOR: readonly Decor[] = [
  { id: "forestElder", name: "L’arbre des anciens", w: 3, h: 3, draw: elderTree },
  { id: "forestGlade", name: "La clairière aux cerfs", w: 3, h: 2, draw: glade },
  { id: "forestBridge", name: "Le pont de corde", w: 3, h: 1, draw: ropeBridge },
  { id: "forestFallen", name: "Le géant couché", w: 3, h: 1, draw: fallen },
  { id: "forestBees", name: "Le jardin des ruches", w: 2, h: 2, draw: bees },
  { id: "forestCharcoal", name: "La meule du charbonnier", w: 2, h: 2, draw: charcoal },
  { id: "forestTannery", name: "Les peaux tendues", w: 2, h: 2, draw: tannery },
  { id: "forestTotem", name: "Le totem du clan", w: 1, h: 1, draw: totem },
  { id: "forestStump", name: "La souche au champignon", w: 1, h: 1, draw: stumpHome },
];
