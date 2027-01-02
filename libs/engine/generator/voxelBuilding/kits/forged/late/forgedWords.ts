/** Words and light: the dispatch office and the ink works (2 x 2), the bulb works (3 x 3), the electric pole. */
import { count } from "../../industry/worksParts.ts";
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { beam, block, foot, lampPost, pipe, stain, tagged } from "../forgedParts.ts";
import { chest, court, house, keg, vat } from "../forgedCraftParts.ts";
import { BULBS, INK, KEY, ROCK, TURN } from "../forgedMoving.ts";
import { ring } from "../forgedRound.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";

const yard2 = (seed: number): Primitive[] => [...foot(1.92, 1.92, seed, 0.08), ...lampPost(0.83, 0.55, 1.0)];

/** The dispatch office: a warm little house, a giant telegraph key tapping, its paper tape, letters out. */
export function dispatchHouse(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = KEY;
  const out: Primitive[] = [...yard2(341), ...house(-0.3, -0.58, 1.05, 0.55, 341, "wIns", ["wRed", "wRustB", "wRust"], 0.72)];
  out.push(...block("wTimber", 1.1, 0.56, 0.16, x, y, 0.08, "wTimberHi"), cyl("wBrass", 0.13, 0.1, x - 0.38, y, 0.24, 10), cyl("wBrass", 0.09, z - 0.3, x, y, 0.24, 8), ...pipe([[x - 0.38, y, 0.3], [-0.85, -0.2, 0.4]], 0.025, "wCopper"));
  out.push(...tagged(ROCK, [rod([x - 0.45, y, z], [x + 0.45, y, z], 0.065, 0.065, "wBrassHi", 8), cyl("wSoot", 0.17, 0.1, x + 0.45, y, z, 12), cyl("wRed", 0.08, 0.12, x - 0.4, y, z, 8)]));
  // the paper tape from its great reel, and the signal mast
  out.push(cyl("wIron", 0.27, 0.08, 0.55, -0.45, 0.45, 16), cyl("wIns", 0.22, 0.03, 0.55, -0.45, 0.53, 16), cyl("wRed", 0.07, 0.07, 0.55, -0.45, 0.54, 8), ...beam([0.55, -0.45, 0.08], [0.55, -0.45, 0.45], 0.06), box("wIns", 0.1, 0.6, 0.012, 0.55, -0.15, 0.48));
  for (let i = 0; i < count(fill, 6); i++) out.push(box(i % 2 ? "wIns" : "wEnd", 0.24, 0.17, 0.06, -0.55 + (i % 3) * 0.3, 0.72, 0.1 + Math.floor(i / 3) * 0.07), box("wRed", 0.06, 0.06, 0.012, -0.55 + (i % 3) * 0.3, 0.72, 0.16 + Math.floor(i / 3) * 0.07));
  return out;
}

/** The ink works: a giant inkwell stirred by a great quill, galls in and stoppered bottles out. */
export function inkHouse(_rng: Rng, fill: number): Primitive[] {
  const [x, y] = INK;
  const out: Primitive[] = [...yard2(342), ...stain("wPit", 0.35, x + 0.25, y + 0.35, 0.09, 3), ...vat("wSlateB", "wBlue", x, y, 0.08, 0.5, 0.45), ...stain("wPit", 0.24, x, y, 0.56, 9)];
  out.push(...tagged(TURN, [rod([x, y, 0.55], [x + 0.36, y - 0.2, 1.25], 0.03, 0.03, "wEnd", 5), rod([x + 0.12, y - 0.07, 0.8], [x + 0.42, y - 0.23, 1.4], 0.12, 0.02, "wIns", 4)]));
  for (const [sx, sy] of [[0.55, -0.55], [0.3, -0.7]]) out.push({ shape: "blob", detail: 1, role: "wHide", jitter: 0.12, seed: Math.round(sx * 10), pos: [sx, sy, 0.25], rot: [0, 0, 1], scale: [0.18, 0.18, 0.2] });
  out.push(...keg("wTimber", 0.65, 0.05, 0.08, 0.17, 0.36));
  for (let i = 0; i < count(fill, 5); i++) out.push(cyl("wBlue", 0.085, 0.17, -0.55 + i * 0.24, 0.7, 0.09, 8), cyl("wEnd", 0.035, 0.08, -0.55 + i * 0.24, 0.7, 0.26, 6));
  return out;
}

/** The bulb works: a giant lit bulb on its brass screw, a turning carousel of new bulbs, glass in. */
export function bulbHall(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = BULBS;
  const out: Primitive[] = [...court(3, 343), ...house(-0.7, -0.95, 1.3, 0.72, 343, "wBrick", ["wSlate", "wSlateB", "wSlateHi"])];
  const gx = 0.7, gy = -0.75;
  out.push(cyl("wBrass", 0.27, 0.45, gx, gy, 0.08, 12), ...[0.16, 0.29, 0.42].flatMap((h) => ring("wBrassHi", gx, gy, h, 0.28, 0.035, 8)));
  out.push(...tagged(91, [{ shape: "blob", detail: 2, role: "wLamp", jitter: 0, seed: 1, pos: [gx, gy, 1.05], rot: [0, 0, 0], scale: [0.46, 0.46, 0.55] }]), cyl("wPlateHi", 0.1, 0.1, gx, gy, 1.57, 8, 0.03));
  out.push(cyl("wIron", 0.14, z - 0.1, x, y, 0.08, 10));
  const wheel: Primitive[] = [cyl("wTeal", 0.55, 0.06, x, y, z - 0.06, 20), ...ring("wBrass", x, y, z + 0.01, 0.54, 0.03, 12), cyl("wRed", 0.11, 0.2, x, y, z, 8)];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, bx = x + Math.cos(a) * 0.37, by = y + Math.sin(a) * 0.37;
    wheel.push(cyl("wBrass", 0.06, 0.09, bx, by, z, 8), { shape: "blob", detail: 1, role: "wIns", jitter: 0, seed: i, pos: [bx, by, z + 0.2], rot: [0, 0, 0], scale: [0.12, 0.12, 0.14] });
  }
  out.push(...tagged(TURN, wheel), ...vat("wRed", "wGlow", -1.05, 0.25, 0.08, 0.25, 0.35), ...pipe([[-1.05, 0.5, 0.45], [-0.55, 0.35, z - 0.1]], 0.045, "wCopper"), ...chest(1.15, 0.65, 0.08, 0.28), ...chest(-1.12, 0.8, 0.08, 0.3));
  out.push(...block("wIron", 1.75, 0.3, 0.05, 0.05, 1.2, 0.08));
  for (let i = 0; i < count(fill, 6); i++) out.push(...chest(-0.65 + i * 0.28, 1.2, 0.12, 0.23, "wTimber"), { shape: "blob", detail: 1, role: "wIns", jitter: 0, seed: i, pos: [-0.65 + i * 0.28, 1.2, 0.37], rot: [0, 0, 0], scale: [0.08, 0.08, 0.09] });
  return out;
}

/** The electric pole: a tarred mast, two cross arms with their insulators and wires, a transformer. 1 x 1. */
export function powerPole(): Primitive[] {
  const out: Primitive[] = [...block("wStoneB", 0.3, 0.3, 0.14, 0, 0, 0, "wStoneHi"), rod([0, 0, 0.1], [0, 0, 1.75], 0.07, 0.05, "wTar", 7)];
  for (const [z, w] of [[1.45, 0.38], [1.66, 0.28]]) {
    out.push(box("wTimber", w * 2 + 0.08, 0.07, 0.06, 0, 0, z));
    for (const s of [-1, 1]) out.push(cyl("wIns", 0.04, 0.09, s * w, 0, z + 0.06, 8, 0.025), rod([s * w, -0.48, z + 0.13], [s * w, 0.48, z + 0.13], 0.008, 0.008, "wPit", 3));
  }
  out.push(...keg("wTeal", 0, 0.13, 0.82, 0.12, 0.28), box("wOchre", 0.1, 0.012, 0.1, 0, 0.255, 0.9), rod([-0.2, 0, 1.2], [0, 0, 1.45], 0.015, 0.015, "wIron", 4), rod([0.2, 0, 1.2], [0, 0, 1.45], 0.015, 0.015, "wIron", 4));
  return out;
}
