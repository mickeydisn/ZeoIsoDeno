/**
 * The "planets" kit: the buildings of the other worlds. On the moon a grey and red dust,
 * glass and metal; on the ocean world pale coral stone, and wood on piles.
 */
import { box, cyl, disc, heaped, lumps, type Piece, pieceArchetype, pipe, rod, type Rng, smoke, yard } from "./works_parts.ts";
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";

/** A glass dome on its metal ring. */
const dome = (x: number, y: number, r: number): Primitive[] => [
  cyl("steel", r * 1.08, 0.12, x, y, 0, 14),
  { shape: "lathe", sides: 14, role: "glassB", pos: [x, y, 0.12], profile: [[r, 0], [r * 0.92, r * 0.42], [r * 0.68, r * 0.75], [r * 0.36, r * 0.94], [0, r]] },
  cyl("iron", r * 0.14, 0.08, x, y, 0.12 + r * 0.96, 8),
];

/** A cluster of pale blue selenite blades. */
const blades = (x: number, y: number, s: number): Primitive[] =>
  [[0, 0, 1, 0, 0], [-0.55, 0.15, 0.65, 0, -0.45], [0.5, 0.2, 0.7, 0, 0.4], [0.1, -0.45, 0.5, 0.45, 0]].map(([dx, dy, h, rx, ry]): Primitive =>
    ({ shape: "lathe", sides: 5, role: "ice", pos: [x + dx * s, y + dy * s, 0], rot: [rx, ry, 0], profile: [[0.22 * s, 0], [0.28 * s, h * s * 1.5], [0, h * s * 2]] }));

/** A crater rim of dust stones. */
const rocks = (x: number, y: number, rx: number, ry: number, n: number, rng: Rng): Primitive[] => lumps(["dust", "dustB", "dustRed"], x, y, rx, ry, n, 0.11, rng);

const seleniteQuarry: Piece = (rng, _hr, fill) => [
  ...yard(2, "dust"),
  { shape: "frustum", r0: 0.42, r1: 0.5, h: 0.02, sides: 12, role: "dustB", pos: [-0.35, -0.35, 0.02] },
  ...blades(-0.38, -0.38, 0.36), ...rocks(0.45, -0.6, 0.3, 0.2, 6, rng),
  // a little drill on its three legs
  ...[0, 1, 2].flatMap((i) => [rod([0.4 + Math.cos(i * 2.1) * 0.25, 0.1 + Math.sin(i * 2.1) * 0.25, 0], [0.4, 0.1, 0.6], 0.025, 0.025, "iron", 5)]),
  cyl("band", 0.09, 0.22, 0.4, 0.1, 0.52, 8), cyl("steel", 0.03, 0.4, 0.4, 0.1, 0.14, 6),
  box("steel", 0.7, 0.34, 0.05, -0.35, 0.55, 0.02),
  ...heaped(6, fill, (i) => blades(-0.58 + (i % 3) * 0.24, 0.47 + Math.floor(i / 3) * 0.18, 0.1)),
];

const lensOven: Piece = (rng, _hr, fill) => [
  ...yard(3, "dust"),
  ...dome(-0.55, -0.55, 0.72),
  cyl("ember", 0.2, 0.02, -0.55, 0.2, 0.02, 10), box("iron", 0.4, 0.3, 0.3, -0.55, 0.14, 0), box("molten", 0.22, 0.02, 0.14, -0.55, 0.3, 0.07),
  ...pipe([0.15, -0.55, 0.2], [0.85, -0.55, 0.2], 0.08, "steel"),
  // the great lens in its cradle, tilted to the sky
  box("iron", 0.14, 0.14, 0.55, 0.45, -0.05, 0), box("iron", 0.14, 0.14, 0.55, 1.25, -0.05, 0),
  { shape: "frustum", r0: 0.46, r1: 0.46, h: 0.09, sides: 18, role: "brass", pos: [0.85, -0.05, 0.55], rot: [-0.5, 0, 0] },
  { shape: "frustum", r0: 0.37, r1: 0.3, h: 0.11, sides: 18, role: "ice", pos: [0.85, -0.02, 0.57], rot: [-0.5, 0, 0] },
  ...rocks(-1.1, 1.0, 0.28, 0.3, 6, rng), ...smoke(-0.55, 0.2, 0.55, 2, rng, 0.08),
  box("steel", 1.2, 0.55, 0.05, 0.55, 0.95, 0.02),
  ...heaped(8, fill, (i) => {
    const x = 0.12 + (i % 4) * 0.28, y = 0.82 + Math.floor(i / 4) * 0.28;
    return [cyl("brass", 0.11, 0.04, x, y, 0.07, 12), cyl("ice", 0.085, 0.07, x, y, 0.07, 12)];
  }),
];

/** A flag planted on a new world: its mast on a cairn, the cloth, a round sign. */
const flagOn = (cloth: string, sign: string): Primitive[] => [
  cyl("steel", 0.035, 1.75, 0, 0, 0, 7), cyl("brass", 0.06, 0.07, 0, 0, 1.75, 7),
  box(cloth, 0.66, 0.035, 0.42, 0.36, 0, 1.28), disc(sign, 0.36, 0.025, 1.49, 0.11, 0.02, 12),
];

const moonFlag: Piece = (rng) => [
  ...yard(2, "dust"), ...rocks(0, 0, 0.32, 0.32, 7, rng), ...flagOn("band", "paper"),
  // the footprints of the first walk, and a little reflector
  ...[0, 1, 2, 3].map((i) => box("dustB", 0.09, 0.15, 0.006, -0.7 + (i % 2) * 0.16, 0.7 - i * 0.2, 0.022)),
  box("iron", 0.3, 0.22, 0.06, 0.55, 0.55, 0.02), box("panel", 0.26, 0.18, 0.02, 0.55, 0.55, 0.08, 0, -0.25),
];

/** A branch of coral. */
const coral = (x: number, y: number, z: number, s: number, role = "coral"): Primitive[] => [
  rod([x, y, z], [x, y, z + s], s * 0.14, s * 0.1, role, 6),
  ...[[-0.45, 0, 0.75], [0.45, 0.1, 0.9], [0.05, -0.4, 0.65], [-0.1, 0.4, 0.8]].flatMap(([dx, dy, h], i) => {
    const tip: Vec3 = [x + dx * s, y + dy * s, z + h * s];
    return [rod([x, y, z + s * (0.25 + i * 0.1)], tip, s * 0.09, s * 0.07, role, 5), { shape: "blob", detail: 0, role, jitter: 0.2, seed: i + 4, pos: tip, scale: [s * 0.1, s * 0.1, s * 0.1] } as Primitive];
  }),
];

/** A plank deck on piles over the shallow water. */
function deck(x: number, y: number, sx: number, sy: number, z = 0.22): Primitive[] {
  const out: Primitive[] = [];
  for (const dx of [-0.45, 0, 0.45]) for (const dy of [-0.42, 0.42]) out.push(cyl("log", 0.045, z + 0.1, x + dx * sx, y + dy * sy, 0, 6));
  const n = Math.round(sx / 0.17);
  for (let i = 0; i < n; i++) out.push(box(i % 3 ? "plank" : "plankPale", sx / n - 0.012, sy, 0.05, x - sx / 2 + (sx * (i + 0.5)) / n, y, z));
  return out;
}

const coralPost: Piece = (rng, _hr, fill) => [
  ...yard(2, "shore"),
  { shape: "frustum", r0: 0.55, r1: 0.55, h: 0.012, sides: 13, role: "water", pos: [-0.3, -0.35, 0.025] },
  ...coral(-0.55, -0.55, 0.03, 0.45), ...coral(-0.12, -0.3, 0.03, 0.32, "coralPale"), ...coral(-0.55, -0.02, 0.03, 0.25),
  ...deck(0.38, 0.15, 0.8, 0.75),
  // a net on its frame
  rod([0.72, -0.55, 0], [0.72, -0.55, 0.85], 0.03, 0.03, "log", 5), rod([0.72, 0.1, 0], [0.72, 0.1, 0.85], 0.03, 0.03, "log", 5),
  ...[0.45, 0.62, 0.8].map((z) => rod([0.72, -0.55, z], [0.72, 0.1, z - 0.04], 0.008, 0.008, "rope", 4)),
  ...lumps(["shell", "coralPale"], -0.55, 0.65, 0.2, 0.15, 5, 0.07, rng),
  ...heaped(8, fill, (i) => coral(0.12 + (i % 4) * 0.17, 0.04 + Math.floor(i / 4) * 0.25, 0.27, 0.17, i % 2 ? "coral" : "coralPale")),
];

const limeKiln: Piece = (rng, _hr, fill) => [
  ...yard(2, "shore"),
  // the kiln of pale stone, its mouth and its white smoke
  cyl("shell", 0.52, 0.75, -0.3, -0.3, 0, 12, 0.36), cyl("cut", 0.39, 0.1, -0.3, -0.3, 0.75, 12), cyl("dark", 0.24, 0.012, -0.3, -0.3, 0.85, 12),
  box("dark", 0.24, 0.12, 0.26, -0.3, 0.15, 0.02), box("ember", 0.16, 0.02, 0.1, -0.3, 0.22, 0.04),
  ...smoke(-0.3, -0.3, 1.0, 3, rng, 0.11),
  ...deck(0.5, -0.45, 0.55, 0.55, 0.14), ...lumps(["coralPale", "shell"], 0.5, -0.45, 0.16, 0.16, 6, 0.08, rng).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] * 0.5 + 0.2] as Vec3 })),
  box("wood", 0.95, 0.45, 0.05, 0.3, 0.6, 0.02),
  ...heaped(8, fill, (i) => {
    const x = -0.04 + (i % 4) * 0.23, y = 0.5 + Math.floor(i / 4) * 0.2;
    return [cyl("paper", 0.085, 0.14, x, y, 0.07, 7, 0.055), cyl("rope", 0.035, 0.03, x, y, 0.21, 6)];
  }),
];

const oceanFlag: Piece = (rng) => [
  ...yard(2, "shore"),
  { shape: "frustum", r0: 0.6, r1: 0.6, h: 0.012, sides: 13, role: "water", pos: [-0.2, -0.2, 0.025] },
  ...deck(0, 0, 0.8, 0.8), ...flagOn("glassB", "paper").map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.27] as Vec3 })),
  ...coral(-0.62, 0.5, 0.03, 0.3), ...lumps(["shell", "coralPale"], 0.6, -0.6, 0.18, 0.15, 5, 0.07, rng),
];

export const PLANET_PIECES: Record<string, Piece> = {
  carriere_selenite: seleniteQuarry, four_lentilles: lensOven, drapeau_lune: moonFlag,
  poste_corail: coralPost, four_chaux: limeKiln, drapeau_ocean: oceanFlag,
};

export const planets = pieceArchetype("planets", "Planets: the buildings of the moon and of the ocean world (after the rocket)", PLANET_PIECES);
