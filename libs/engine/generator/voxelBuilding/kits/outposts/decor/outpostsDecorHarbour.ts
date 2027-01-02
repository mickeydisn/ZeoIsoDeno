/**
 * The yards of the cannery port, about the middle of their tiles: x from -w/2 to w/2, y from -h/2 to h/2, fronts to -y.
 * Pure.
 */
import { box, cyl, flat, type Primitive, rod, type Rng, type Vec3 } from "../../homes/homesTools.ts";
import type { Decor } from "../outpostsDecor.ts";
import { crates, lampAt, pipe, wheel } from "../outpostsLate.ts";
import { dot, face, type P, patch, range, ring } from "../cut/outpostsCutShell.ts";
import { beaconTower } from "../styles/outpostsStyleHarbour.ts";

const quay = (w: number, h: number, rng: Rng): P => [...patch("hbQuay", w, h, rng), ...range(w * h * 8).map((i) => box(i % 2 ? "hbStone" : "hbQuayB", 0.2, 0.15, 0.006, (rng() - 0.5) * (w - 0.4), (rng() - 0.5) * (h - 0.4), 0.008 + i * 0.0001))];
const barrel = (x: number, y: number, z = 0, salt = false): P => [cyl("hbWood", 0.15, 0.36, x, y, z, 10, 0.135), ...[0.06, 0.26].map((v) => ring("hbIron", 0.158, x, y, z + v, 0.04, 10)), ...salt ? [cyl("hbSalt", 0.12, 0.09, x, y, z + 0.36, 9, 0.02)] : []];
const tins = (x: number, y: number, n: number): P => range(n).flatMap((l) => range(n - l).flatMap((i) => range(n - l).flatMap((j) => { const a = x + (i + l * 0.5) * 0.14, b = y + (j + l * 0.5) * 0.14; return [cyl("hbTin", 0.062, 0.12, a, b, l * 0.12, 8), ring((i + j + l) % 2 ? "hbRed" : "hbTeal", 0.066, a, b, l * 0.12 + 0.03, 0.055, 8)]; })));
const steam = (x: number, y: number, z: number, n = 4): P => range(n).map((i) => dot(i % 2 ? "steam" : "steamB", x + i * 0.09, y + i * 0.04, z + i * 0.19, 0.09 + i * 0.035));

const crane = (rng: Rng): P => {
  const out = quay(3, 3, rng), z = 1.4;
  for (const k of [-1, 1]) out.push(box("hbIron", 2.5, 0.08, 0.05, 0.1, 0.35 + k * 0.55, 0.02));
  out.push(cyl("hbStoneB", 0.82, 0.2, 0.3, 0.3, 0, 12), cyl("hbBrick", 0.62, z - 0.28, 0.3, 0.3, 0.2, 12, 0.56), ring("hbStone", 0.64, 0.3, 0.3, z - 0.1, 0.1, 16), ring("hbIron", 0.6, 0.3, 0.3, z - 0.02, 0.08, 16));
  out.push(box("hbIron", 1.35, 0.95, 0.1, 0.45, 0.3, z), box("hbTeal", 0.85, 0.82, 0.72, 0.66, 0.32, z + 0.1), box("hbCream", 0.93, 0.9, 0.06, 0.66, 0.32, z + 0.82), box("hbSlate", 0.7, 0.66, 0.1, 0.66, 0.32, z + 0.88), box("hbLamp", 0.3, 0.02, 0.24, 0.5, -0.11, z + 0.42), box("hbLamp", 0.02, 0.3, 0.24, 0.22, 0.32, z + 0.42));
  out.push(cyl("hbCopper", 0.24, 0.72, 0.02, 0.62, z + 0.1, 12), ring("hbIron", 0.255, 0.02, 0.62, z + 0.5, 0.06, 12), cyl("hbIron", 0.1, 0.75, 0.02, 0.62, z + 0.82, 8), ...steam(0.05, 0.62, z + 1.7, 5), box("hbIron", 0.34, 0.7, 0.42, 1.2, 0.32, z + 0.08));
  // the jib, a truss of iron from the foot of the cab up over the quay
  const at = (t: number, side: number, up: number): Vec3 => [0.15 - 1.45 * t, 0.15 + 0.95 * t + side * 0.17 * (1 - t * 0.6), z + 0.15 + 3.1 * t + up * 0.34 * (1 - t * 0.5)];
  for (const s of [-1, 1]) {
    out.push(rod(at(0, s, 0), at(1, s, 0), 0.05, 0.035, "hbRed", 5), rod(at(0, s, 1), at(1, s, 1), 0.045, 0.03, "hbRed", 5));
    for (let i = 0; i < 7; i++) out.push(rod(at(i / 7, s, 0), at((i + 1) / 7, s, 1), 0.022, 0.022, "hbRed", 4), rod(at(i / 7, s, 0), at(i / 7, s, 1), 0.022, 0.022, "hbRed", 4));
  }
  for (let i = 1; i <= 7; i++) out.push(rod(at(i / 7, -1, 1), at(i / 7, 1, 1), 0.02, 0.02, "hbIron", 4));
  const tip = at(1, 0, 0), mast: Vec3 = [0.55, 0.32, z + 2.3];
  out.push(rod([0.55, 0.32, z + 0.9], mast, 0.07, 0.05, "hbIron", 6), rod(mast, tip, 0.016, 0.016, "hbIron", 4), rod(mast, [1.3, 0.32, z + 0.5], 0.016, 0.016, "hbIron", 4), ...wheel(tip[0], tip[1], tip[2], 0.14, "y", "hbIron", "hbIron", 0, 0.028, 10));
  out.push(rod(tip, [tip[0], tip[1], 1.2], 0.012, 0.012, "hbIron", 4), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => rod([tip[0], tip[1], 1.2], [tip[0] + a * 0.24, tip[1] + b * 0.2, 0.86], 0.008, 0.008, "hbRope", 4))), box("hbWoodC", 0.52, 0.44, 0.38, tip[0], tip[1], 0.48), box("hbWoodB", 0.54, 0.1, 0.4, tip[0], tip[1], 0.47));
  out.push(...crates(-1.25, -0.7, "hbWood", "hbIron", rng, 4), ...barrel(-1.15, -1.2), ...barrel(-0.82, -1.22), ...lampAt(1.3, -1.25, 0.8, "hbIron", "hbLamp"), ...tins(0.9, -1.35, 2));
  return out;
};
const retorts = (rng: Rng): P => {
  const out = [...quay(2, 2, rng), box("hbBrickB", 1.7, 1.25, 0.14, -0.05, 0.15, 0)];
  for (const y of [-0.2, 0.55]) {
    out.push(...[-0.55, 0.35].map((x) => box("hbIron", 0.16, 0.5, 0.2, x, y, 0.14)), rod([-0.75, y, 0.58], [0.55, y, 0.58], 0.31, 0.31, "hbIronB", 14), ...[-0.5, -0.1, 0.3].map((x) => rod([x, y, 0.58], [x + 0.07, y, 0.58], 0.335, 0.335, "hbIron", 14)));
    out.push(rod([-0.83, y, 0.58], [-0.75, y, 0.58], 0.24, 0.24, "hbCopper", 12), ...wheel(-0.87, y, 0.58, 0.14, "x", "hbRed", "hbRed", 0, 0.022, 10), dot("brass", 0.1, y, 0.95, 0.075));
  }
  out.push(...pipe([[0.55, -0.2, 0.6], [0.8, -0.2, 0.6], [0.8, 0.55, 0.6], [0.55, 0.55, 0.6]], 0.075, "hbCopper"), ...pipe([[0.8, 0.18, 0.6], [0.8, 0.18, 1.55]], 0.07, "hbCopper"), ...steam(0.82, 0.18, 1.68), ...tins(-0.75, -0.85, 3), ...crates(0.3, -0.72, "hbWood", "hbIron", rng, 2));
  return out;
};
const kettles = (rng: Rng): P => {
  const out = quay(2, 2, rng);
  for (const [x, y, r] of [[-0.45, 0.35, 0.38], [0.45, 0.4, 0.34], [0, -0.35, 0.3]]) {
    out.push(cyl("hbBrick", r * 0.95, 0.24, x, y, 0, 10), box("flameB", 0.14, 0.04, 0.12, x, y - r * 0.93, 0.05), cyl("hbCopper", r * 0.75, r, x, y, 0.24, 14, r), ring("brass", r * 1.04, x, y, 0.24 + r, 0.05, 14), cyl("hbCoal", r * 0.9, 0.012, x, y, 0.29 + r, 14), ...steam(x, y, 0.4 + r, 3));
  }
  out.push(...pipe([[-0.85, -0.3, 0], [-0.85, -0.3, 0.8], [-0.62, 0.1, 0.8]], 0.04, "hbIronB"), ...barrel(0.72, -0.62), ...barrel(-0.7, -0.72, 0, true));
  return out;
};
const tinStacks = (rng: Rng): P => [...quay(2, 2, rng), box("hbWoodB", 1.0, 0.8, 0.07, -0.3, 0.45, 0), ...tins(-0.72, 0.15, 5).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], (p.pos![2] ?? 0) + 0.07] as Vec3 })), ...tins(0.35, 0.25, 4), ...tins(-0.15, -0.72, 3), ...crates(0.45, -0.55, "hbWoodC", "hbWoodB", rng, 4)];
const crateYard = (rng: Rng): P => {
  const out = quay(2, 2, rng);
  for (const [x, y, z] of [[-0.55, 0.45, 0], [-0.08, 0.45, 0], [0.39, 0.45, 0], [-0.32, 0.45, 0.4], [0.15, 0.45, 0.4], [-0.08, 0.45, 0.8], [-0.55, -0.05, 0], [0.55, -0.4, 0]]) out.push(box("hbWoodC", 0.44, 0.44, 0.4, x, y, z), box("hbWoodB", 0.46, 0.08, 0.41, x, y, z), box("hbRed", 0.16, 0.02, 0.12, x, y - 0.23, z + 0.18));
  out.push(...barrel(-0.6, -0.62), ...barrel(-0.25, -0.68), ...barrel(-0.43, -0.65, 0.36), ...lampAt(0.75, -0.75, 0.75, "hbIron", "hbLamp"));
  return out;
};
const nets = (rng: Rng): P => {
  const out = quay(2, 2, rng);
  for (const y of [-0.35, 0.45]) {
    for (const x of [-0.8, 0.8]) out.push(rod([x, y, 0], [x, y, 1.05], 0.035, 0.03, "hbWoodB", 6));
    out.push(rod([-0.86, y, 1.02], [0.86, y, 1.02], 0.025, 0.025, "hbWood", 5));
    const at = (i: number, j: number): Vec3 => [-0.75 + i * 0.15, y - 0.04 * j, 1.0 - j * 0.14 - Math.sin(i / 10 * Math.PI) * j * 0.025];
    for (let i = 0; i <= 10; i++) for (let j = 0; j < 5; j++) out.push(rod(at(i, j), at(i, j + 1), 0.008, 0.008, "hbNet", 4), ...i < 10 ? [rod(at(i, j + 1), at(i + 1, j + 1), 0.008, 0.008, "hbNet", 4)] : []);
    for (let i = 1; i < 10; i += 2) out.push(dot(i % 4 === 1 ? "hbRed" : "hbSalt", ...at(i, 0), 0.05));
  }
  out.push(dot("hbNet", -0.45, -0.75, 0.08, 0.22, 0.1), dot("hbNet", -0.2, -0.68, 0.07, 0.16, 0.09), ring("hbRope", 0.16, 0.5, -0.7, 0, 0.09, 10), dot("hbRed", 0.75, -0.6, 0.1, 0.11));
  return out;
};
const salt = (rng: Rng): P => [...quay(2, 2, rng), cyl("hbSalt", 0.5, 0.42, -0.35, 0.4, 0, 12, 0.04), cyl("hbSalt", 0.3, 0.26, 0.3, 0.55, 0, 10, 0.03),
  ...[[0.55, 0], [0.55, -0.36], [0.2, -0.45], [0.82, -0.2], [-0.62, -0.45], [-0.28, -0.5]].flatMap(([x, y]) => barrel(x, y, 0, true)), ...barrel(0.55, -0.18, 0.36, true), rod([-0.05, 0.3, 0], [0.12, 0.05, 0.75], 0.022, 0.022, "hbWoodB", 5), box("hbWood", 0.18, 0.05, 0.2, -0.05, 0.3, 0)];
const planks = (rng: Rng): P => {
  const out = [...patch("hbWater", 2, 2, rng)];
  for (let i = 0; i < 10; i++) out.push(box(i % 3 ? "hbWood" : "hbWoodC", 0.175, 1.86, 0.06, -0.85 + i * 0.19, (rng() - 0.5) * 0.05, 0.02));
  for (const [x, y] of [[-0.9, -0.85], [0.9, -0.85], [-0.9, 0.85], [0.9, 0.85]]) out.push(cyl("hbWoodB", 0.085, 0.3, x, y, 0, 8), cyl("hbIron", 0.095, 0.05, x, y, 0.3, 8));
  out.push(ring("hbRope", 0.14, 0.55, 0.5, 0.08, 0.07, 10), ring("hbWoodB", 0.07, 0.55, 0.5, 0.15, 0.012, 8));
  return out;
};
const lampHead = (rng: Rng): P => [...quay(1, 1, rng), cyl("hbStoneB", 0.34, 0.14, 0, 0, 0, 10), ...beaconTower(0, 0, 0.14, 1.1)];
const hull = (rng: Rng): P => {
  const out = [...quay(3, 2, rng)], keel = 0.34;
  const at = (i: number, side: number, top: number): Vec3 => { const t = i / 10, w = Math.sin(Math.PI * (0.06 + t * 0.86)) ** 0.7; return [-1.25 + t * 2.5, side * w * (top ? 0.56 : 0.3), keel + top * (0.42 + (t - 0.45) ** 2 * 0.7)]; };
  for (let i = 0; i < 10; i++) {
    for (const s of [-1, 1]) out.push(...face("hbTeal", [at(i, s, 0), at(i + 1, s, 0), at(i + 1, s, 1), at(i, s, 1)], 0.04), rod(at(i, s, 1), at(i + 1, s, 1), 0.045, 0.045, "hbCream", 5));
    out.push(...face("hbWoodC", [at(i, -1, 0), at(i + 1, -1, 0), at(i + 1, 1, 0), at(i, 1, 0)], 0.04));
  }
  for (const x of [-0.65, 0.55]) out.push(box("hbWoodB", 0.16, 1.0, 0.34, x, 0, 0), box("hbWood", 0.12, 0.98, 0.05, x * 0.4, 0, keel + 0.3));
  out.push(box("hbCream", 0.62, 0.52, 0.42, 0.35, 0, keel), box("hbRed", 0.72, 0.62, 0.06, 0.35, 0, keel + 0.42), box("hbLamp", 0.34, 0.02, 0.14, 0.35, -0.27, keel + 0.22), cyl("hbIron", 0.07, 0.34, 0.5, 0.05, keel + 0.46, 8), ring("hbRed", 0.075, 0.5, 0.05, keel + 0.66, 0.07, 8), rod([-0.5, 0, keel], [-0.5, 0, 1.75], 0.028, 0.018, "hbWoodB", 5));
  out.push(...barrel(-1.25, 0.72), ...crates(1.0, 0.72, "hbWood", "hbIron", rng, 2), flat("hbSalt", 0.1, 0.02, 0.004, 7, -0.6, -0.75));
  return out;
};
const cart = (rng: Rng): P => {
  const out = [...quay(3, 1, rng), ...[-0.2, 0.2].map((y) => box("hbIron", 2.8, 0.05, 0.04, 0, y, 0.02))];
  for (const x of [-0.65, 0.45]) {
    out.push(box("hbWoodB", 0.82, 0.5, 0.08, x, 0, 0.17), ...[-0.26, 0.26].flatMap((a) => [-0.28, 0.28].flatMap((b) => wheel(x + a, b, 0.13, 0.11, "y", "hbIron", "hbIron", 0, 0.025, 8))));
    out.push(...tins(x - 0.28, -0.14, 3).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], (p.pos![2] ?? 0) + 0.25] as Vec3 })), box("hbWoodC", 0.26, 0.36, 0.3, x + 0.24, 0, 0.25));
  }
  out.push(...barrel(1.22, 0.12, 0, true), rod([-0.24, 0, 0.21], [0.04, 0, 0.21], 0.025, 0.025, "hbIron", 4));
  return out;
};

export const HARBOUR_DECOR: readonly Decor[] = [
  { id: "hbCrane", name: "La grue à vapeur", w: 3, h: 3, draw: crane },
  { id: "hbRetorts", name: "Les autoclaves", w: 2, h: 2, draw: retorts },
  { id: "hbKettles", name: "Les marmites à vapeur", w: 2, h: 2, draw: kettles },
  { id: "hbTins", name: "Les piles de boîtes", w: 2, h: 2, draw: tinStacks },
  { id: "hbCrates", name: "La cour des caisses", w: 2, h: 2, draw: crateYard },
  { id: "hbNets", name: "Les filets au séchage", w: 2, h: 2, draw: nets },
  { id: "hbSalt", name: "Les barils de sel", w: 2, h: 2, draw: salt },
  { id: "hbQuayDeck", name: "Le platelage du quai", w: 2, h: 2, draw: planks },
  { id: "hbLampTower", name: "Le petit phare", w: 1, h: 1, draw: lampHead },
  { id: "hbHull", name: "La barque au sec", w: 3, h: 2, draw: hull },
  { id: "hbWagons", name: "Les wagonnets de boîtes", w: 3, h: 1, draw: cart },
];
