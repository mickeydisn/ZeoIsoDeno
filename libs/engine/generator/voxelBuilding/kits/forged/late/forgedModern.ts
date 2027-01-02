/**
 * The worked factories of ages 8 and 9 (3 x 3): the wire mill (sheet metal, insulators,
 * cables), the circuit factory and the plastic works (concrete, painted steel, glass).
 */
import type { Primitive, Vec3 } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { concreteHall, sheetHall } from "../forgedHalls.ts";
import { bay, beam, block, foot, gauge, heap, lampPost, pipe, rivets, stain, streaks, tagged, wheel, fumes } from "../forgedParts.ts";
import { ARM, FAN, GLOW, MIXER, REEL, ROCK, TURN } from "../forgedMoving.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";

/** A cable from a to b that sags in the middle. */
const cable = (a: Vec3, b: Vec3, role = "wPit"): Primitive[] => {
  const m: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 - 0.16];
  return [rod(a, m, 0.016, 0.016, role, 4), rod(m, b, 0.016, 0.016, role, 4)];
};

/** The wire mill: a great reel winding copper, the drawing bench, cables to their insulators, coils on the bay. */
export function wireMill(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 121, 0.08), ...stain("wOil", 0.35, 0.3, 0.2, 0.1, 3), ...sheetHall(-0.45, -0.94, 1.8, 0.72, 0.64, 3)];
  // the pole with its white insulators, the cables to the roof
  const px = 1.15, py = -1.08;
  out.push(...beam([px, py, 0.08], [px, py, 1.9], 0.065), box("wTar", 0.56, 0.07, 0.07, px, py, 1.78));
  for (const s of [-1, 1]) out.push(cyl("wIns", 0.06, 0.1, px + s * 0.23, py, 1.85, 7, 0.035), ...cable([px + s * 0.23, py, 1.95], [s * 0.3 - 0.45, -1.24, 1.32]));
  // the reel, upright: it turns
  const [rx, ry, rz] = REEL;
  out.push(...[-1, 1].map((s) => beam([rx + s * 0.4, ry - 0.24, 0.08], [rx, ry - 0.24, rz], 0.075, "wBlue")).flat(), rod([rx, ry - 0.3, rz], [rx, ry, rz], 0.07, 0.07, "wIronHi", 8));
  const reel: Primitive[] = [rod([rx, ry - 0.14, rz], [rx, ry + 0.1, rz], 0.34, 0.34, "wCopper", 14), rod([rx, ry - 0.05, rz], [rx, ry + 0.02, rz], 0.352, 0.352, "wRustHi", 14)];
  reel.push(...wheel(rx, ry + 0.12, rz, 0.5, "wBlue", "wIns", { thick: 0.055, spokes: 6 }), ...wheel(rx, ry - 0.16, rz, 0.5, "wBlue", "wBlue", { thick: 0.05, spokes: 3 }));
  out.push(...tagged(TURN, reel));
  // the drawing bench: the rod thins from block to block
  out.push(...block("wIron", 1.35, 0.3, 0.3, -0.55, 0.14, 0.08, "wIronHi", 0.03));
  [-1.02, -0.66, -0.3].forEach((x, i) => out.push(...block("wTeal", 0.14, 0.24, 0.2, x, 0.14, 0.38, "wIns", 0.03), rod([x + 0.07, 0.14, 0.5], [x + 0.36, 0.14, 0.5], 0.045 - i * 0.012, 0.045 - i * 0.012, "wCopper", 6)));
  out.push(rod([0.06, 0.14, 0.5], [rx, ry - 0.05, rz - 0.34], 0.016, 0.016, "wCopper", 4), ...gauge(-0.55, 0.31, 0.24, 0.07));
  for (let i = 0; i < 9; i++) out.push(...block("wCopper", 0.26, 0.12, 0.08, -1.08 + Math.floor(i / 3) * 0.02, 0.5 + (i % 3) * 0.15, 0.08 + Math.floor(i / 3) * 0.085, "", 0.02));
  out.push(...bay(0.15, 1.22, 1.8));
  for (let i = 0; i < Math.max(2, Math.ceil(fill * 10)); i++) {
    const x = -0.48 + (i % 5) * 0.34, z = 0.13 + Math.floor(i / 5) * 0.16;
    out.push(cyl("wIns", 0.14, 0.03, x, 1.18, z, 9), cyl("wCopper", 0.11, 0.1, x, 1.18, z + 0.03, 9), cyl("wIns", 0.14, 0.03, x, 1.18, z + 0.13, 9));
  }
  out.push(...heap(["wRust", "wRustB"], 4, 1.15, 0.55, 0.18, 0.07, rng), ...lampPost(-1.24, 1.14, 1.15), ...lampPost(1.26, 0.9, 1.15));
  return out;
}

/** The circuit factory: a concrete clean hall with glass on its roof and a fan, a robot arm placing parts on green boards. */
export function circuitFab(_rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 123, 0.08, "wConcB"), ...concreteHall(-0.2, -0.82, 2.2, 1.0, 0.82, "wTeal")];
  // saw-tooth glass on the roof
  for (const x of [-0.95, -0.45, 0.05]) {
    out.push(box("wPane", 0.3, 0.7, 0.05, x, -0.84, 1.02, 0, 0), box("wConcHi", 0.07, 0.74, 0.2, x - 0.18, -0.84, 0.92));
    for (const y of [-1.05, -0.62]) out.push(box("wConcHi", 0.32, 0.025, 0.03, x, y, 1.06));
  }
  // the great fan on the roof: it turns
  const [fx, fy, fz] = FAN;
  out.push(cyl("wIron", 0.31, 0.2, fx, fy, 0.92, 12), cyl("wPit", 0.27, 0.02, fx, fy, 1.12, 12));
  out.push(...tagged(TURN, [cyl("wIronHi", 0.06, 0.07, fx, fy, fz - 0.03, 8), ...[0, 1, 2, 3].map((i) => box("wIns", 0.24, 0.09, 0.025, fx + Math.cos(i * 1.571) * 0.13, fy + Math.sin(i * 1.571) * 0.13, fz, i * 1.571))]));
  out.push(...pipe([[1.12, -1.05, 0.08], [1.12, -1.05, 1.3], [0.9, -1.05, 1.3]], 0.09, "wPlateHi"), ...pipe([[1.2, -0.62, 0.08], [1.2, -0.62, 0.7], [0.92, -0.62, 0.7]], 0.06, "wGreen"));
  // the line: a belt with boards under the arm
  out.push(...block("wIron", 2.0, 0.42, 0.24, -0.15, 0.36, 0.08, "wIronHi", 0.03), box("wPit", 1.96, 0.34, 0.015, -0.15, 0.36, 0.32));
  for (let i = 0; i < 4; i++) {
    const x = -0.88 + i * 0.46;
    out.push(box("wGreen", 0.3, 0.26, 0.04, x, 0.36, 0.335), box("wBrassHi", 0.22, 0.02, 0.01, x, 0.3, 0.375), box("wPit", 0.09, 0.09, 0.03, x + 0.04, 0.4, 0.375), box("wIns", 0.05, 0.05, 0.03, x - 0.08, 0.42, 0.375));
  }
  const [ax, ay, az] = ARM;
  out.push(cyl("wConcHi", 0.19, 0.16, ax, ay, 0.06, 10), cyl("wPaint", 0.09, az - 0.18, ax, ay, 0.2, 8));
  out.push(...tagged(ROCK, [
    rod([ax, ay, az], [ax - 0.32, ay + 0.2, az + 0.26], 0.075, 0.06, "wPaint", 8), rod([ax - 0.32, ay + 0.2, az + 0.26], [ax - 0.5, ay + 0.38, az - 0.12], 0.055, 0.04, "wPaint", 8),
    rod([ax - 0.5, ay + 0.38, az - 0.12], [ax - 0.5, ay + 0.38, az - 0.22], 0.03, 0.015, "wIron", 6), rod([ax - 0.32, ay + 0.15, az + 0.26], [ax - 0.32, ay + 0.25, az + 0.26], 0.085, 0.085, "wIron", 8),
  ]));
  out.push(...tagged(GLOW, [box("wGlowHi", 0.05, 0.05, 0.05, 0.88, 0.5, 0.34)]));
  // wire reels and crystals come in, boards leave in their racks
  for (const y of [0.45, 0.78]) out.push(cyl("wIns", 0.14, 0.03, -1.24, y, 0.08, 9), cyl("wCopper", 0.1, 0.16, -1.24, y, 0.11, 9), cyl("wIns", 0.14, 0.03, -1.24, y, 0.27, 9));
  out.push(...bay(0.15, 1.22, 1.8));
  for (let i = 0; i < Math.max(2, Math.ceil(fill * 12)); i++) {
    const x = -0.5 + (i % 6) * 0.27, z = 0.13 + Math.floor(i / 6) * 0.11;
    out.push(box("wConcHi", 0.22, 0.24, 0.035, x, 1.18, z), box("wGreen", 0.18, 0.2, 0.06, x, 1.18, z + 0.035));
  }
  out.push(...lampPost(-1.24, 1.14, 1.2), ...lampPost(1.26, 0.9, 1.2));
  return out;
}

/** The plastic works: two orange silos, the mixer turning in its open vat, the press, coloured blocks out. */
export function plasticWorks(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 125, 0.08, "wConcB"), ...stain("wOil", 0.4, -0.2, 0.0, 0.1, 9), ...concreteHall(0.5, -0.9, 1.6, 0.8, 0.66, "wPaint")];
  for (const [x, y, h] of [[-0.98, -0.95, 1.5], [-0.46, -1.1, 1.15]]) {
    out.push(...[0, 1, 2, 3].map((i) => rod([x + (i % 2 ? 0.2 : -0.2), y + (i > 1 ? 0.2 : -0.2), 0.08], [x + (i % 2 ? 0.14 : -0.14), y + (i > 1 ? 0.14 : -0.14), 0.62], 0.035, 0.035, "wIron", 4)));
    out.push(cyl("wPaint", 0.08, 0.22, x, y, 0.4, 10, 0.27), cyl("wPaint", 0.27, h - 0.5, x, y, 0.62, 10), cyl("wIns", 0.275, 0.09, x, y, h - 0.2, 10), cyl("wPaint", 0.29, 0.14, x, y, h + 0.12, 10, 0.08), cyl("wIns", 0.085, 0.05, x, y, h + 0.26, 8), ...streaks(x - 0.15, x + 0.15, y + 0.27, h - 0.1, 2, 0.35, h * 10));
  }
  out.push(...pipe([[-0.98, -0.95, 1.72], [-0.98, -0.3, 1.72], [-0.66, -0.12, 0.9]], 0.06, "wPlateHi"));
  // the vat and its mixer
  const [mx, my] = MIXER;
  out.push(cyl("wIron", 0.42, 0.46, mx, my, 0.08, 12), cyl("wIronHi", 0.45, 0.06, mx, my, 0.52, 12), cyl("wTeal", 0.37, 0.02, mx, my, 0.575, 12), ...rivets([mx - 0.25, my + 0.4, 0.3], [mx + 0.25, my + 0.4, 0.3], 4));
  out.push(...tagged(TURN, [cyl("wIron", 0.07, 0.16, mx, my, 0.58, 8), ...[0, 1, 2].map((i) => rod([mx, my, 0.68], [mx + Math.cos(i * 2.094) * 0.36, my + Math.sin(i * 2.094) * 0.36, 0.64], 0.045, 0.035, "wPaint", 6))]));
  // the press: a long barrel, its heated collars, the mould
  out.push(...pipe([[-0.18, my, 0.34], [0.6, my, 0.34]], 0.11, "wPlateHi"), ...block("wGreen", 0.46, 0.46, 0.5, 0.88, my, 0.08, "wConcHi"), ...gauge(0.88, my + 0.25, 0.42));
  for (const x of [0.08, 0.3]) out.push(...tagged(GLOW, [rod([x, my, 0.34], [x + 0.08, my, 0.34], 0.135, 0.135, "wGlow", 10)]));
  out.push(...fumes(0.88, my, 0.8, 2, 0.09, "smokeB", rng));
  for (const [y, role] of [[0.55, "wOil"], [0.84, "wIron"]] as const) out.push(cyl(role, 0.14, 0.32, -1.2, y, 0.08, 9), cyl("wIronHi", 0.148, 0.03, -1.2, y, 0.22, 9));
  out.push(...heap(["wSoot", "wPit"], 6, 1.15, 0.5, 0.2, 0.08, rng), ...bay(0.0, 1.22, 1.8));
  const tones = ["wPaint", "wTeal", "wRed", "wOchre", "wBlue"];
  for (let i = 0; i < Math.max(3, Math.ceil(fill * 12)); i++) out.push(...block(tones[i % 5], 0.21, 0.2, 0.13, -0.62 + (i % 6) * 0.25, 1.18, 0.14 + Math.floor(i / 6) * 0.14, "", 0.07));
  out.push(...lampPost(-1.24, 1.14, 1.2), ...lampPost(1.26, 0.9, 1.2));
  return out;
}
