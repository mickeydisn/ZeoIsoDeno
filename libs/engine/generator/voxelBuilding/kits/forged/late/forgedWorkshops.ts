/** Factories of ages 7 and 8: cannery, tin works, radio laboratory, tape studio (3 x 3). */
import { count } from "../../industry/worksParts.ts";
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { bay, beam, block, boiler, gauge, glowWindow, pipe, rivets, stack, stain, tagged, wheel } from "../forgedParts.ts";
import { chest, court, dial, house, keg, vat } from "../forgedCraftParts.ts";
import { CAN_TABLE, ROLLER, ROCK, STAMP, STUDIO_A, STUDIO_B, TUNER, TURN } from "../forgedMoving.ts";
import { ring } from "../forgedRound.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";

/** A food can: tin with a coloured label. */
const can = (x: number, y: number, z: number, r = 0.085): Primitive[] => [cyl("wPlateHi", r, r * 2, x, y, z, 7), cyl("wRed", r * 1.04, r * 0.8, x, y, z + r * 0.6, 7), cyl("wIns", r * 0.7, 0.012, x, y, z + r * 2, 7)];

/** The cannery: two fat cooking retorts with round doors, and a great turning table that fills the cans. */
export function cannery(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = CAN_TABLE;
  const out: Primitive[] = [...court(3, 311), ...stain("wOil", 0.5, x, y, 0.09, 2)];
  out.push(...boiler(-0.35, -0.98, 0.52, 1.5, 0.38), ...stack(1.05, -1.1, 0.08, 1.35, 0.15, "wBrick", 12, "smoke", 3), ...gauge(-0.35, -0.55, 0.6), ...pipe([[0.45, -0.98, 0.6], [1.05, -1.1, 0.6]], 0.07, "wCopper"));
  out.push(cyl("wIron", 0.2, z - 0.1, x, y, 0.08, 10));
  const table: Primitive[] = [cyl("wPlate", 0.64, 0.07, x, y, z - 0.07, 20), ...ring("wOchre", x, y, z + 0.02, 0.63, 0.035, 12), cyl("wRed", 0.14, 0.24, x, y, z, 10)];
  for (let i = 0; i < 9; i++) table.push(...can(x + Math.cos(i * 0.7) * 0.44, y + Math.sin(i * 0.7) * 0.44, z, 0.1));
  out.push(...tagged(TURN, table), ...vat("wCopper", "wRust", -0.98, 0.05, 0.08, 0.34, 0.5), ...pipe([[-0.98, -0.3, 0.75], [-0.98, 0.05, 0.75]], 0.06, "wCopper"), ...pipe([[-0.98, -0.6, 0.6], [-0.98, -0.3, 0.75]], 0.06, "wCopper"));
  out.push(...chest(-1.12, 0.75, 0.08, 0.3), ...bay(0.1, 1.22, 1.7));
  for (let i = 0; i < count(fill, 14); i++) out.push(...can(-0.6 + (i % 7) * 0.23, 1.16 + Math.floor(i / 7) * 0.02, 0.13 + Math.floor(i / 7) * 0.18));
  return out;
}

/** The tin works: a sheet of tin unrolling into great turning rollers, a heavy stamp, bright cans out. */
export function tinWorks(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = ROLLER, [sx, sy, sz] = STAMP;
  const out: Primitive[] = [...court(3, 312), ...stain("wOil", 0.6, -0.4, 0, 0.09, 5), ...house(0.7, -1.0, 1.2, 0.68, 312, "wBrick", ["wSlate", "wSlateB", "wSlateHi"])];
  out.push(...[-0.64, 0.64].flatMap((d) => block("wIron", 0.2, 0.5, z + 0.12, x + d, y, 0.08, "wIronHi")));
  const drum: Primitive[] = [rod([x - 0.54, y, z], [x + 0.54, y, z], 0.29, 0.29, "wPlateHi", 14)];
  for (let i = 0; i < 7; i++) drum.push(box("wIron", 0.06, 0.06, 0.03, x - 0.45 + i * 0.15, y + Math.cos(i * 1.8) * 0.29, z + Math.sin(i * 1.8) * 0.29 - 0.015));
  drum.push(...[-0.56, 0.56].map((d) => rod([x + d, y, z], [x + d * 1.06, y, z], 0.33, 0.33, "wRed", 14)));
  out.push(...tagged(TURN, drum));
  // the coil of tin behind and the sheet going under the roller
  out.push(rod([x - 0.45, -1.05, 0.4], [x + 0.45, -1.05, 0.4], 0.32, 0.32, "wPlateHi", 16), rod([x - 0.5, -1.05, 0.4], [x + 0.5, -1.05, 0.4], 0.1, 0.1, "wRed", 8), box("wIns", 0.86, 1.6, 0.025, x, -0.25, 0.35));
  // the stamp on its two columns
  out.push(...[-0.34, 0.34].flatMap((d) => beam([sx + d, sy, 0.08], [sx + d, sy, sz + 0.25], 0.07, "wIron")), ...beam([sx - 0.42, sy, sz + 0.25], [sx + 0.42, sy, sz + 0.25], 0.09, "wOchre", false), ...block("wIron", 0.62, 0.55, 0.3, sx, sy, 0.08, "wIronHi"));
  out.push(...tagged(ROCK, [cyl("wRed", 0.2, 0.22, sx, sy, sz - 0.25, 12), cyl("wPlateHi", 0.07, 0.3, sx, sy, sz - 0.04, 8), ...wheel(sx, sy + 0.14, sz + 0.25, 0.2, "wOchre", "wIron", { spokes: 4 })]));
  out.push(...bay(0.05, 1.22, 1.9));
  for (let i = 0; i < count(fill, 12); i++) out.push(...keg("wPlateHi", -0.6 + (i % 6) * 0.26, 1.2, 0.12 + Math.floor(i / 6) * 0.2, 0.1, 0.19, "wBrass"));
  return out;
}

/** The radio laboratory: a giant glass valve glowing, a great copper coil and a big turning tuning dial. */
export function radioLab(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = TUNER;
  const out: Primitive[] = [...court(3, 313), ...house(-0.7, -0.95, 1.3, 0.75, 313, "wIns", ["wSlate", "wSlateB", "wSlateHi"])];
  // the valve: brass base, a tall cage of glass ribs, the hot filament inside
  const vx = 0.75, vy = -0.65;
  out.push(cyl("wBrass", 0.4, 0.22, vx, vy, 0.08, 14), ...tagged(91, [cyl("wGlow", 0.13, 0.55, vx, vy, 0.45, 8, 0.07), cyl("wGlowHi", 0.06, 0.2, vx, vy, 1.0, 8, 0.02)]), cyl("wPlate", 0.07, 0.3, vx, vy, 0.3, 8));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    out.push(rod([vx + c * 0.34, vy + s * 0.34, 0.3], [vx + c * 0.34, vy + s * 0.34, 0.95], 0.018, 0.018, "wPane", 4), rod([vx + c * 0.34, vy + s * 0.34, 0.95], [vx, vy, 1.3], 0.018, 0.018, "wPane", 4));
  }
  out.push(...ring("wBrassHi", vx, vy, 0.95, 0.35, 0.025, 16), ...ring("wBrassHi", vx, vy, 0.32, 0.37, 0.035, 16));
  // the coil on its wooden former
  out.push(cyl("wTimber", 0.3, 0.75, -0.95, 0.25, 0.08, 12), ...[0, 1, 2, 3, 4, 5].flatMap((i) => ring("wCopper", -0.95, 0.25, 0.2 + i * 0.12, 0.34, 0.035, 11)), cyl("wBrassHi", 0.09, 0.16, -0.95, 0.25, 0.83, 8));
  out.push(...pipe([[-0.95, 0.25, 0.98], [-0.2, -0.3, 0.9], [vx - 0.3, vy + 0.1, 0.5]], 0.028, "wCopper"));
  out.push(...block("wTimber", 1.35, 1.0, z - 0.2, x, y, 0.08, "wTimberHi"));
  out.push(...dial(x, y, z - 0.12, 0.42), ...tagged(ROCK, [rod([x, y, z + 0.02], [x + 0.36, y - 0.12, z + 0.02], 0.04, 0.012, "wRed", 4), cyl("wIron", 0.1, 0.14, x, y, z, 10)]));
  out.push(...bay(0.2, 1.22, 1.5));
  for (let i = 0; i < count(fill, 5); i++) out.push(...chest(-0.35 + i * 0.29, 1.2, 0.12, 0.24, "wTimber"), cyl("wPane", 0.06, 0.14, -0.35 + i * 0.29, 1.2, 0.3, 8));
  return out;
}

/** The studio: a tape machine as big as the yard, its two reels turning to the sky, a tall microphone. */
export function tapeStudio(_rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...court(3, 314), ...house(-0.55, -1.0, 1.5, 0.66, 314, "wRed", ["wSlate", "wSlateB", "wSlateHi"])];
  out.push(...block("wTeal", 2.2, 1.2, 0.3, -0.12, 0.12, 0.08, "wPlateHi"), box("wIns", 2.0, 0.98, 0.015, -0.12, 0.12, 0.38), ...rivets([-1.1, 0.66, 0.4], [0.86, 0.66, 0.4], 8));
  const reel = ([x, y, z]: readonly number[]): Primitive[] => [cyl("wIron", 0.45, 0.06, x, y, z, 20), cyl("wLeather", 0.34, 0.02, x, y, z + 0.06, 20), cyl("wBrassHi", 0.11, 0.1, x, y, z + 0.06, 8),
    ...[0, 1, 2].flatMap((i) => [box("wPlateHi", 0.84, 0.09, 0.02, x, y, z + 0.085 + i * 0.002, (i * Math.PI) / 3)])];
  out.push(...tagged(TURN, reel(STUDIO_A)), ...tagged(ROCK, reel(STUDIO_B)), box("wSoot", 1.0, 0.04, 0.02, -0.12, 0.56, 0.4), box("wBrass", 0.24, 0.16, 0.1, -0.12, 0.55, 0.39));
  // the microphone on its stand, and the speaking horn
  out.push(cyl("wIron", 0.2, 0.08, 1.15, -0.75, 0.08, 10), cyl("wIronHi", 0.035, 0.9, 1.15, -0.75, 0.16, 8), { shape: "blob", detail: 1, role: "wPlateHi", jitter: 0, seed: 1, pos: [1.15, -0.75, 1.25], rot: [0, 0, 0], scale: [0.17, 0.14, 0.23] }, ...ring("wBrass", 1.15, -0.75, 1.25, 0.2, 0.03, 12));
  out.push(cyl("wBrass", 0.07, 0.4, 0.55, -0.9, 0.08, 10, 0.34), cyl("wPit", 0.28, 0.012, 0.55, -0.9, 0.48, 10), ...glowWindow(-1.12, 0.73, 0.14, 0.2, 0.16, 1));
  out.push(...bay(0.1, 1.22, 1.6));
  for (let i = 0; i < count(fill, 8); i++) out.push(cyl("wIron", 0.14, 0.055, -0.45 + (i % 4) * 0.36, 1.22, 0.13 + Math.floor(i / 4) * 0.065, 12), cyl("wOchre", 0.05, 0.065, -0.45 + (i % 4) * 0.36, 1.22, 0.13 + Math.floor(i / 4) * 0.065, 8));
  return out;
}
