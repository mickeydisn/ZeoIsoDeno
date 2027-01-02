/**
 * The courts and ornaments of the river camp (age 1): the driftwood totem, the fish racks, the dugouts on their bank, the
 * flint heaps and the smoking fire. About the middle of their tiles, fronts to -y. Pure.
 */
import { box, cyl, flat, type Primitive, rock, rod, type Rng, type Vec3 } from "../../homes/homesTools.ts";
import { dot, face, type P, range } from "../cut/outpostsCutShell.ts";
import { dugout } from "../cut/outpostsCutRiver.ts";
import type { Decor } from "../outpostsDecor.ts";

const TAU = Math.PI * 2;
const patch = (role: string, x: number, y: number, r: number, i = 0): Primitive => flat(role, r, 0.008 + i * 0.0004, 0.006, 11, x, y, i);
const water = (spots: readonly (readonly [number, number, number])[]): P => spots.flatMap(([x, y, r], i) => [patch("rvPath", x, y, r + 0.08, i), patch("rvWater", x, y, r, 20 + i)]);
const pebble = (x: number, y: number, r: number, rng: Rng, role = "rvFlintB", z = 0): Primitive => rock(role, x, y, z + r * 0.5, r, r * 0.85, r * 0.6, rng, 0.25, 0);
const reeds = (x: number, y: number, rng: Rng, n = 7): P => range(n).map(() => { const px = x + (rng() - 0.5) * 0.26, py = y + (rng() - 0.5) * 0.26; return rod([px, py, 0], [px + (rng() - 0.5) * 0.12, py, 0.3 + rng() * 0.3], 0.018, 0.006, rng() < 0.5 ? "rvLeaf" : "rvMoss", 4); });
const fish = (x: number, y: number, z: number, role = "rvFish"): P => [rock(role, x, y, z, 0.045, 0.028, 0.12, () => 0.5, 0.05, 1), rod([x, y, z + 0.1], [x, y, z + 0.18], 0.007, 0.007, "rope", 4)];
/** A rack along x: forked posts, two poles of fish. */
const rack = (x0: number, x1: number, y: number): P => [...[x0, x1].flatMap((x) => [rod([x, y, 0], [x, y, 0.98], 0.04, 0.03, "rvDrift", 5), rod([x, y, 0.88], [x + 0.1, y, 1.08], 0.022, 0.012, "rvDrift", 4)]),
  ...[0.54, 0.92].flatMap((z, j) => [rod([x0 - 0.06, y, z], [x1 + 0.06, y, z], 0.02, 0.02, "rvWood", 4), ...range(Math.floor((x1 - x0) / 0.15)).flatMap((i) => fish(x0 + 0.11 + i * 0.15, y, z - 0.17, (i + j) % 3 ? "rvFish" : "rvPink"))])];
const smoke = (x: number, y: number, z: number, rng: Rng, n = 4): P => range(n).map((i) => { const s = 0.1 + i * 0.045; return rock(i % 2 ? "steam" : "steamB", x + i * 0.1, y + i * 0.05, z + i * 0.26, s, s, s * 0.8, rng, 0.18, 1); });
const limb = (pts: readonly Vec3[], r: number): P => pts.slice(1).flatMap((b, i) => [rod(pts[i], b, r * (1 - i * 0.22), r * (1 - (i + 1) * 0.22), "rvDrift", 7)]);

/** The totem of driftwood: a great twisted trunk brought by the floods, carved, its roots in the air. */
const totem = (rng: Rng): P => {
  const out: P = [...water([[-0.75, -0.7, 0.4], [-0.4, -0.95, 0.32]]), patch("rvPath", 0.1, 0.1, 0.9, 5), ...range(14).map((i) => pebble(Math.cos(i / 14 * TAU) * 0.72 + 0.05, Math.sin(i / 14 * TAU) * 0.72 + 0.1, 0.13, rng, i % 2 ? "rvFlintB" : "rvFlintC"))];
  out.push(rod([0, 0.1, 0], [0.04, 0.1, 1.0], 0.34, 0.27, "rvDrift", 9), rod([0.04, 0.1, 1.0], [-0.05, 0.1, 1.95], 0.27, 0.23, "rvDriftB", 9), rod([-0.05, 0.1, 1.95], [0.02, 0.1, 2.55], 0.23, 0.2, "rvDrift", 9));
  for (const [z, x, w, c] of [[0.75, 0.03, 0.3, "rvPink"], [1.55, -0.02, 0.26, "rvWaterB"], [2.3, -0.01, 0.22, "rvPink"]] as const) out.push(box("rvBarkB", w * 1.5, 0.06, 0.09, x, 0.1 - w, z + 0.14), ...[-1, 1].map((k) => dot("dark", x + k * w * 0.4, 0.07 - w, z + 0.08, 0.06)), box(c, w * 0.34, 0.1, 0.2, x, 0.08 - w, z - 0.14), box(c, w * 1.6, 0.05, 0.06, x, 0.1 - w, z - 0.26));
  for (const k of [-1, 1]) out.push(...limb([[k * 0.14, 0.1, 1.7], [k * 0.66, 0.05, 2.02], [k * 1.02, 0, 2.5], [k * 0.94, 0, 2.95]], 0.12), ...limb([[k * 0.66, 0.05, 2.02], [k * 1.14, 0, 2.05]], 0.07), ...limb([[0, 0.1, 2.5], [k * 0.26, 0.1, 2.95], [k * 0.55, 0.1, 3.15]], 0.09),
    ...[0.45, 0.75].flatMap((t, i) => [rod([k * t, 0.04, 1.95], [k * t, 0.04, 1.55 - i * 0.1], 0.008, 0.008, "rope", 4), rock(i ? "rvFish" : "rvPink", k * t, 0.04, 1.48 - i * 0.1, 0.055, 0.03, 0.1, rng, 0.05, 1)]),
    ...limb([[k * 0.22, -0.05, 0.3], [k * 0.66, -0.3, 0.06], [k * 0.9, -0.34, 0.04]], 0.13));
  out.push(...reeds(1.15, 0.85, rng, 10), ...reeds(-1.1, 0.8, rng, 9), ...reeds(-1.2, -0.3, rng, 7));
  return out;
};
/** The smoking fire: a low frame of green wood over the embers, fish laid on it, thick smoke. */
const fire = (rng: Rng): P => {
  const out: P = [patch("rvPath", 0, 0, 0.92), ...range(10).map((i) => pebble(Math.cos(i / 10 * TAU) * 0.42, Math.sin(i / 10 * TAU) * 0.42, 0.11, rng)), patch("dark", 0, 0, 0.3, 9), cyl("flame", 0.2, 0.28, 0, 0, 0.03, 7, 0.02), cyl("flameB", 0.1, 0.18, 0.03, -0.04, 0.05, 6, 0.01)];
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([x * 0.46, y * 0.4, 0], [x * 0.4, y * 0.34, 0.62], 0.035, 0.03, "rvWood", 5));
  out.push(...[-0.34, -0.11, 0.11, 0.34].map((y) => rod([-0.48, y, 0.6], [0.48, y, 0.6], 0.018, 0.018, "rvWood", 4)), ...range(8).map((i) => rock(i % 3 ? "rvPink" : "rvFish", -0.26 + (i % 4) * 0.17, i < 4 ? -0.22 : 0.22, 0.64, 0.04, 0.11, 0.03, rng, 0.05, 1)), ...smoke(0.05, 0.05, 0.9, rng),
    rod([0.55, -0.6, 0.09], [0.85, -0.1, 0.09], 0.09, 0.09, "rvBarkC", 7), rod([-0.75, 0.45, 0.09], [-0.3, 0.75, 0.09], 0.09, 0.09, "rvBarkC", 7));
  return out;
};
const racks = (): P => [...rack(-1.36, -0.5, 0.05), ...rack(-0.42, 0.44, -0.05), ...rack(0.52, 1.36, 0.05)];
/** The bank: dugouts drawn up side by side from the water, one still being burnt hollow. */
const canoes = (rng: Rng): P => {
  const out: P = [...water([[-1.1, -0.45, 0.35], [-0.35, -0.55, 0.4], [0.45, -0.55, 0.4], [1.12, -0.45, 0.34]]), ...dugout(-0.62, -0.42, 0.04, 1.6), ...dugout(0.55, -0.08, 0.04, 1.6, "rvBarkC"), ...dugout(-0.3, 0.45, 0.14, 1.75, "rvDriftB")];
  out.push(...[-0.8, 0.2].map((x) => rod([x, 0.22, 0.08], [x, 0.68, 0.08], 0.075, 0.075, "rvBarkB", 6)), cyl("flame", 0.08, 0.2, -0.2, 0.45, 0.2, 6, 0.01), ...smoke(-0.2, 0.45, 0.5, rng, 3),
    ...[0.72, 0.92, 1.12].flatMap((x) => [rod([x, 0.3, 0], [x - 0.08, 0.55, 0.85], 0.018, 0.018, "rvDrift", 5), rock("rvWood", x - 0.085, 0.57, 0.92, 0.055, 0.03, 0.13, rng, 0, 1)]), ...range(9).map(() => pebble((rng() - 0.5) * 2.6, 0.7 + rng() * 0.2, 0.08, rng)), ...reeds(1.3, -0.1, rng, 8), ...reeds(-1.32, 0.2, rng, 8));
  return out;
};
/** The flint heaps and the knapper's stump. */
const flint = (rng: Rng): P => {
  const out: P = [patch("rvPath", 0, 0, 0.93)];
  for (const [cx, cy, r, h, role] of [[-0.4, 0.34, 0.45, 4, "rvFlint"], [0.46, 0.3, 0.34, 3, "rvFlintB"]] as const) for (let k = 0; k < h; k++) for (let i = 0; i < 9 - k * 2; i++) { const a = i / (9 - k * 2) * TAU + k, d = r * (1 - k / h); out.push(rock(i % 4 ? role : "rvFlintC", cx + Math.cos(a) * d * (0.5 + rng() * 0.4), cy + Math.sin(a) * d * (0.5 + rng() * 0.4), 0.08 + k * 0.13, 0.13, 0.11, 0.1, rng, 0.45, 0)); }
  out.push(cyl("rvBarkC", 0.19, 0.24, 0.1, -0.45, 0, 10), box("rvFlint", 0.18, 0.11, 0.08, 0.1, -0.45, 0.24, 0.5), ...range(12).map(() => rock("rvFlintC", -0.1 + rng() * 0.8, -0.75 + rng() * 0.3, 0.03, 0.05, 0.03, 0.025, rng, 0.4, 0)), ...range(3).flatMap((i) => { const x = -0.75 + i * 0.16; return [rod([x, -0.6, 0], [x - 0.05, -0.34, 0.8], 0.016, 0.016, "rvWood", 5), rock("rvFlintC", x - 0.055, -0.32, 0.86, 0.035, 0.025, 0.09, rng, 0, 0)]; }));
  return out;
};
/** The launch: rollers from the land into the river, a canoe on them. */
const launch = (rng: Rng): P => {
  const out: P = [...water([[0, -1.2, 0.3], [-0.14, -1.02, 0.2]]), patch("rvPath", 0, 0.1, 0.45, 6), patch("rvPath", 0, 0.9, 0.42, 7)];
  for (const y of [-0.75, -0.2, 0.35, 0.9]) out.push(rod([-0.42, y, 0.05], [0.42, y, 0.05], 0.055, 0.055, "rvDriftB", 7));
  out.push(box("rvBarkB", 0.2, 1.1, 0.05, 0, 0.1, 0.11), ...[-1, 1].flatMap((k) => [rod([k * 0.14, -0.45, 0.2], [k * 0.14, 0.65, 0.2], 0.065, 0.065, "rvWood", 7), rod([k * 0.14, 0.65, 0.2], [0, 1.02, 0.3], 0.065, 0.03, "rvWood", 6), rod([k * 0.14, -0.45, 0.2], [0, -0.85, 0.3], 0.065, 0.03, "rvWood", 6)]), ...reeds(0.36, -1.3, rng, 6), ...reeds(-0.36, -0.9, rng, 5));
  return out;
};
/** Sheets of bark drying, rolled and stood against a frame. */
const peel = (): P => [patch("rvPath", 0, 0, 0.88), ...[-0.72, 0.72].map((x) => rod([x, 0.35, 0], [x, 0.35, 0.85], 0.045, 0.035, "rvDrift", 5)), rod([-0.8, 0.35, 0.8], [0.8, 0.35, 0.8], 0.028, 0.028, "rvWood", 5), ...range(5).flatMap((i) => face(i % 2 ? "rvBark" : "rvBarkC", [[-0.66 + i * 0.27, -0.05, 0.04], [-0.42 + i * 0.27, -0.05, 0.04], [-0.42 + i * 0.27, 0.32, 0.8], [-0.66 + i * 0.27, 0.32, 0.8]], 0.04)),
  ...[[-0.4, -0.5, 0.13], [-0.1, -0.52, 0.13], [-0.25, -0.5, 0.36]].flatMap(([x, y, z]) => [rod([x, y - 0.25, z], [x, y + 0.25, z], 0.13, 0.13, "rvBark", 9), rod([x, y - 0.262, z], [x, y - 0.25, z], 0.085, 0.085, "rvWood", 9)]), box("rvDrift", 0.3, 0.05, 0.05, 0.5, -0.45, 0, 0.7)];
/** The driftwood stacked to dry. */
const wood = (rng: Rng): P => [patch("rvPath", 0, 0, 0.85), ...range(22).map((i) => { const k = Math.floor(i / 8), a = (k % 2) * 1.57 + (rng() - 0.5) * 0.35, o = -0.5 + (i % 8) * 0.14, c = Math.cos(a), s = Math.sin(a), l = 0.5 + rng() * 0.2; return rod([-c * l - s * o, -s * l + c * o, 0.08 + k * 0.14], [c * l - s * o, s * l + c * o, 0.1 + k * 0.14 + rng() * 0.08], 0.075, 0.035, i % 3 ? "rvDrift" : "rvDriftB", 6); }), ...limb([[0.1, 0.1, 0.4], [0.35, 0.3, 0.85], [0.66, 0.36, 0.98]], 0.07)];
const nets = (rng: Rng): P => {
  const out: P = [patch("rvPath", 0, 0, 0.8)];
  for (const [x, y] of [[-0.75, 0.3], [0, 0.45], [0.75, 0.3]]) out.push(rod([x, y, 0], [x, y, 1.0], 0.035, 0.025, "rvDrift", 5));
  for (const [a, b] of [[[-0.75, 0.3], [0, 0.45]], [[0, 0.45], [0.75, 0.3]]] as const) { const at = (u: number, v: number): Vec3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 0.98 - Math.sin(u * Math.PI) * 0.15 - v * 0.62]; for (let i = 0; i < 6; i++) out.push(rod(at(i / 6, 0), at((i + 1) / 6, 1), 0.008, 0.008, "rope", 4), rod(at((i + 1) / 6, 0), at(i / 6, 1), 0.008, 0.008, "rope", 4), rod(at(i / 6, 0), at((i + 1) / 6, 0), 0.016, 0.016, "rope", 4), rod(at(i / 6, 1), at((i + 1) / 6, 1), 0.012, 0.012, "rope", 4)); }
  for (const [x, y] of [[-0.42, -0.35], [0.1, -0.5], [0.55, -0.25]]) out.push(cyl("rvWood", 0.17, 0.34, x, y, 0, 10, 0.07), cyl("rvBarkB", 0.18, 0.03, x, y, 0.06, 10), cyl("rvBarkB", 0.13, 0.03, x, y, 0.2, 10), pebble(x + 0.24, y - 0.1, 0.08, rng));
  return out;
};
/** A small smoker: a square hut of bark on the embers. */
const smoker = (rng: Rng): P => [patch("rvPath", 0, 0, 0.45), box("rvBarkC", 0.54, 0.54, 0.78, 0, 0.02, 0), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => rod([i * 0.28, 0.02 + j * 0.28, 0], [i * 0.28, 0.02 + j * 0.28, 0.92], 0.035, 0.03, "rvDrift", 5))), box("dark", 0.3, 0.03, 0.5, 0, -0.27, 0.08), box("flame", 0.2, 0.02, 0.09, 0, -0.29, 0.08), ...range(3).flatMap((i) => fish(-0.09 + i * 0.09, -0.3, 0.42, "rvPink")),
  ...[-1, 1].flatMap((k) => face("rvBark", [[k * 0.38, -0.34, 0.8], [k * 0.38, 0.38, 0.8], [0, 0.38, 1.12], [0, -0.34, 1.12]], 0.05)), ...smoke(0, 0.02, 1.22, rng, 3)];

export const RIVER_DECOR: readonly Decor[] = [
  { id: "rvTotem", name: "Le totem de bois flotté", w: 3, h: 3, draw: totem },
  { id: "rvFire", name: "Feu à fumer", w: 2, h: 2, draw: fire },
  { id: "rvRacks", name: "Claies à poisson", w: 3, h: 1, draw: racks },
  { id: "rvCanoes", name: "Les pirogues sur la berge", w: 3, h: 2, draw: canoes },
  { id: "rvFlint", name: "Tas de silex", w: 2, h: 2, draw: flint },
  { id: "rvLaunch", name: "La mise à l’eau", w: 1, h: 3, draw: launch },
  { id: "rvPeel", name: "Écorces qui sèchent", w: 2, h: 2, draw: peel },
  { id: "rvWood", name: "Bois flotté rangé", w: 2, h: 2, draw: wood },
  { id: "rvNets", name: "Filets et nasses", w: 2, h: 2, draw: nets },
  { id: "rvSmoker", name: "Petit fumoir", w: 1, h: 1, draw: smoker },
];
