/**
 * The worked works of the electric age (3 x 3): crystal greenhouse, magnet works, dynamo
 * works and battery works. An open dome, a great horseshoe, a bare copper rotor, open vats.
 */
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import { rod } from "./camp.ts";
import { bay, beam, block, foot, gauge, glowWindow, lampPost, pipe, rivets, stain, tagged, wheel } from "./forgedParts.ts";
import { ARMATURE, CRYSTALS, GLOW, ROCK, ROTOR, STIRRER, TURN } from "./forgedMoving.ts";
import { ring } from "./forgedRound.ts";
import { box, cyl, type Rng } from "./hameauOutils.ts";

const lamps = (): Primitive[] => [...lampPost(-1.32, 1.05, 1.1), ...lampPost(1.32, 1.05, 1.1)];
/** How many of `n` pieces are stored, `fill` from 0 to 1. */
const count = (fill: number, n: number) => Math.round(fill * n);

/** A pointed crystal standing on (x, y, z), leaning by (lx, ly). */
const crystal = (role: string, x: number, y: number, z: number, r: number, h: number, lx = 0, ly = 0): Primitive[] => [
  rod([x, y, z], [x + lx, y + ly, z + h], r, r, role, 6), rod([x + lx, y + ly, z + h], [x + lx * 1.3, y + ly * 1.3, z + h * 1.35], r, 0.01, role, 6),
];

/** The crystal greenhouse: an open glazed dome on a brick ring, great crystals turning on their table. */
export function crystalDome(_rng: Rng, fill: number): Primitive[] {
  const [x, y] = CRYSTALS, R = 1.08;
  const out: Primitive[] = [...foot(2.9, 2.9, 221, 0.08, "wConc"), cyl("wBrickB", R + 0.08, 0.3, x, y, 0.06, 18), cyl("wPit", R - 0.08, 0.02, x, y, 0.36, 18), ...ring("wBrass", x, y, 0.37, R, 0.07, 18)];
  // the ribs of the dome: arches of pale iron, open so the crystals show
  const at = (a: number, t: number): Vec3 => [x + Math.cos(a) * R * Math.cos(t), y + Math.sin(a) * R * Math.cos(t), 0.36 + Math.sin(t) * 1.15];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    for (let k = 0; k < 5; k++) out.push(rod(at(a, k * 0.3), at(a, Math.min(1.45, (k + 1) * 0.3)), 0.032, 0.032, "wPlateHi", 5));
  }
  out.push(...ring("wPlateHi", x, y, 0.36 + Math.sin(0.75) * 1.15, R * Math.cos(0.75), 0.03, 16), ...ring("wBrassHi", x, y, 1.5, R * Math.cos(1.45), 0.05, 8));
  const table: Primitive[] = [cyl("wIron", 0.55, 0.1, x, y, 0.38, 12), ...crystal("wTeal", x, y, 0.45, 0.17, 0.6)];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    table.push(...crystal(i % 2 ? "wIns" : "wBlue", x + Math.cos(a) * 0.36, y + Math.sin(a) * 0.36, 0.45, 0.1, 0.36, Math.cos(a) * 0.16, Math.sin(a) * 0.16));
  }
  out.push(...tagged(TURN, table), ...tagged(GLOW, ring("wLamp", x, y, 0.42, R - 0.16, 0.025, 16)));
  out.push(...pipe([[x + R, y, 0.2], [1.34, y, 0.2], [1.34, 0.62, 0.2]], 0.07, "wCopper"), ...gauge(1.34, 0.72, 0.3));
  out.push(...bay(0, 1.22, 1.6));
  for (let i = 0; i < count(fill, 6); i++) out.push(...crystal(i % 2 ? "wTeal" : "wBlue", -0.6 + i * 0.24, 1.22, 0.13, 0.075, 0.18));
  return [...out, ...lamps()];
}

/** The magnet works: a giant red horseshoe magnet lying open, its armature beating, copper coils round its arms. */
export function magnetPress(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 222, 0.08), ...stain("wSoot", 0.6, 0, 0.3, 0.1, 6)];
  const cy = -0.47, R = 0.74, z = 0.55;
  // the horseshoe: a thick half ring at the back, two arms to the front, pale pole pieces
  const at = (a: number): Vec3 => [Math.cos(a) * R, cy - Math.sin(a) * R, z];
  for (let i = 0; i < 8; i++) out.push(rod(at((i / 8) * Math.PI - 0.04), at(((i + 1) / 8) * Math.PI + 0.04), 0.25, 0.25, "wRed", 8));
  for (const s of [-1, 1]) {
    out.push(rod([s * R, cy, z], [s * R, 0.3, z], 0.25, 0.25, "wRed", 8), rod([s * R, 0.3, z], [s * R, 0.55, z], 0.25, 0.25, "wPlateHi", 8));
    for (let k = 0; k < 5; k++) out.push(rod([s * R, -0.42 + k * 0.13, z], [s * R, -0.34 + k * 0.13, z], 0.33, 0.33, "wCopper", 12));
    out.push(...block("wStoneB", 0.5, 0.8, 0.3, s * R, cy + 0.2, 0.04, "wStoneHi"));
  }
  const [ax, ay, az] = ARMATURE;
  out.push(...block("wIron", 0.3, 0.3, az - 0.1, ax, -1.3, 0.06, "wIronHi"), rod([ax, -1.3, az], [ax, ay, az], 0.07, 0.07, "wIronHi", 6));
  out.push(...tagged(ROCK, [box("wOchre", 1.05, 0.34, 0.2, ax, ay, az - 0.1), rod([ax, ay, az], [ax, ay, az - 0.4], 0.09, 0.09, "wIronHi", 8), box("wPlate", 0.7, 0.26, 0.14, ax, ay, az - 0.52)]));
  out.push(box("wIron", 0.8, 0.42, 0.2, 0, 0.42, 0.06), ...tagged(GLOW, [box("wGlowHi", 0.6, 0.22, 0.02, 0, 0.42, 0.265)]));
  out.push(...block("wSage", 0.34, 0.5, 0.45, 1.22, -1.05, 0.06, "wPlateHi"), ...pipe([[1.22, -0.8, 0.4], [1.22, -0.5, 0.4], [0.95, -0.4, 0.55]], 0.05, "wCopper"));
  for (let i = 0; i < 5; i++) out.push({ shape: "blob", detail: 0, role: "wIron", jitter: 0.25, seed: 30 + i, pos: [-1.2 + (i % 2) * 0.2, -1.22 + i * 0.09, 0.16], rot: [0, 0, rng() * 3], scale: [0.13, 0.13, 0.11] });
  out.push(...bay(0, 1.18, 1.7));
  for (let i = 0; i < count(fill, 5); i++) out.push(box("wRed", 0.2, 0.1, 0.1, -0.64 + i * 0.32, 1.1, 0.14), ...[-0.06, 0.06].map((d) => box("wRed", 0.07, 0.17, 0.1, -0.64 + i * 0.32 + d, 1.22, 0.14)), ...[-0.06, 0.06].map((d) => box("wIns", 0.07, 0.05, 0.1, -0.64 + i * 0.32 + d, 1.32, 0.14)));
  return [...out, ...lamps()];
}

/** The dynamo works: a great bare rotor of copper bars turning between two blue pole shoes. */
export function dynamoHall(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = ROTOR, r = 0.55;
  const out: Primitive[] = [...foot(2.86, 2.86, 223, 0.08), ...stain("wOil", 0.7, x, y + 0.4, 0.1, 8)];
  // two tall bearing frames carry the shaft
  for (const s of [-1, 1]) out.push(...block("wBlue", 0.3, 0.9, z - 0.12, x + s * 1.08, y, 0.06, "wPlateHi"), cyl("wBrass", 0.15, 0.22, x + s * 1.08, y, z - 0.08, 10), ...rivets([x + s * 1.08 - 0.1, y + 0.46, 0.5], [x + s * 1.08 + 0.1, y + 0.46, 0.5], 3));
  const rotor: Primitive[] = [rod([x - 1.2, y, z], [x + 1.2, y, z], 0.08, 0.08, "wIronHi", 8), rod([x - 0.74, y, z], [x + 0.74, y, z], r * 0.82, r * 0.82, "wSoot", 14)];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, dy = Math.cos(a) * r * 0.88, dz = Math.sin(a) * r * 0.88;
    rotor.push(rod([x - 0.7, y + dy, z + dz], [x + 0.7, y + dy, z + dz], 0.075, 0.075, i % 3 ? "wCopper" : "wBrassHi", 6));
  }
  for (const s of [-1, 1]) rotor.push(rod([x + s * 0.74, y, z], [x + s * 0.86, y, z], r * 1.04, r * 1.04, "wOchre", 14));
  out.push(...tagged(TURN, rotor));
  // the pole shoes under and behind it, the marble switchboard with its lamps
  for (const s of [-1, 1]) out.push(...block("wBlue", 1.4, 0.24, 0.62, x, y + s * 0.72, 0.06, "wPlateHi"));
  out.push(box("wIns", 1.5, 0.1, 0.8, -0.35, -1.3, 0.06), ...[-0.85, -0.45, -0.05].flatMap((gx) => gauge(gx, -1.22, 0.6, 0.11)));
  out.push(...tagged(GLOW, [-0.85, -0.45, -0.05].map((gx) => box("wLamp", 0.12, 0.03, 0.09, gx, -1.23, 0.28))), ...glowWindow(0.98, -1.2, 0.2, 0.36, 0.3, 2), ...block("wBrickB", 0.66, 0.3, 0.7, 0.98, -1.33, 0.06, "wBrickHi"));
  out.push(...bay(0, 1.18, 1.8));
  for (let i = 0; i < count(fill, 4); i++) {
    const bx = -0.6 + i * 0.4;
    out.push(rod([bx, 1.08, 0.27], [bx, 1.3, 0.27], 0.14, 0.14, "wBlue", 10), rod([bx, 1.3, 0.27], [bx, 1.34, 0.27], 0.08, 0.08, "wCopper", 10));
  }
  return [...out, ...lamps()];
}

/** The battery works: a big open vat of acid with its stirrer, smaller vats and a copper bus over them. */
export function batteryVats(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = STIRRER;
  const out: Primitive[] = [...foot(2.9, 2.9, 224, 0.08), ...stain("wGreen", 0.45, 0.2, 0.5, 0.1, 9)];
  out.push(cyl("wTimber", 0.82, z - 0.12, x, y, 0.06, 16, 0.78), ...ring("wIronHi", x, y, 0.3, 0.83, 0.045, 16), ...ring("wOchre", x, y, z - 0.05, 0.8, 0.065, 16), cyl("wTeal", 0.72, 0.03, x, y, z - 0.08, 16), ...ring("wIns", x, y, z - 0.04, 0.45, 0.018, 14));
  const paddle: Primitive[] = [cyl("wIron", 0.12, 0.34, x, y, z - 0.08, 8), cyl("wBrassHi", 0.16, 0.08, x, y, z + 0.24, 8), rod([x - 0.68, y, z + 0.08], [x + 0.68, y, z + 0.08], 0.065, 0.065, "wPlateHi", 6)];
  for (const s of [-1, 1]) paddle.push(box("wRed", 0.22, 0.34, 0.12, x + s * 0.55, y, z - 0.03));
  out.push(...tagged(TURN, paddle));
  for (const vy of [-1.02, -0.32, 0.38]) out.push(cyl("wIron", 0.33, 0.5, 0.95, vy, 0.06, 12), ...ring("wPlateHi", 0.95, vy, 0.56, 0.32, 0.035, 12), cyl("wOchre", 0.27, 0.02, 0.95, vy, 0.55, 12), rod([0.95, vy, 0.55], [0.95, vy, 0.82], 0.05, 0.05, "wCopper", 6));
  out.push(rod([0.95, -1.02, 0.82], [0.95, 0.38, 0.82], 0.055, 0.055, "wCopper", 6), ...tagged(GLOW, [cyl("wLamp", 0.08, 0.1, 0.95, -1.02, 0.84, 8, 0.03)]));
  out.push(...beam([-1.3, -1.3, 0.06], [-1.3, -1.3, 1.4], 0.07, "wIron"), ...pipe([[-1.3, -1.3, 1.35], [x, y - 0.75, 1.35], [x, y - 0.6, 1.0]], 0.06, "wCopper"), ...wheel(-1.3, -1.2, 0.8, 0.16, "wRed", "wIronHi", { spokes: 4 }));
  out.push(...bay(0, 1.18, 1.8));
  for (let i = 0; i < count(fill, 7); i++) out.push(...block("wSoot", 0.18, 0.24, 0.2, -0.72 + i * 0.24, 1.18, 0.14, "wPlate", 0.02), cyl("wRed", 0.03, 0.06, -0.77 + i * 0.24, 1.18, 0.34, 6), cyl("wIns", 0.03, 0.06, -0.67 + i * 0.24, 1.18, 0.34, 6));
  return [...out, ...lamps()];
}
