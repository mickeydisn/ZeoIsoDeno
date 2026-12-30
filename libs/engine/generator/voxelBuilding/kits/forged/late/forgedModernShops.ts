/** Factories of the newest ages (3 x 3): robot base, computing centre, engine works, ration plant. */
import { count } from "../../industry/worksParts.ts";
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { bay, beam, block, glowWindow, pipe, rivets, stack, stain, tagged, wheel } from "../forgedParts.ts";
import { chest, court, house, keg, vat } from "../forgedCraftParts.ts";
import { COOLER, PACKER, PROP, ROBOT_ARM, ROCK, TURN } from "../forgedMoving.ts";
import { blades, ring, sphereTank } from "../forgedRound.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";

/** A small worker robot seen from above. */
const bot = (x: number, y: number, z: number): Primitive[] => [box("wPlateHi", 0.2, 0.18, 0.2, x, y, z + 0.07), cyl("wOchre", 0.085, 0.1, x, y, z + 0.27, 8), box("wGlowHi", 0.09, 0.02, 0.03, x, y + 0.085, z + 0.3), ...[-0.13, 0.13].map((d) => box("wSoot", 0.06, 0.24, 0.09, x + d, y, z))];

/** The robot base: a great charging ring, a giant arm swinging over the robot being built. */
export function robotBase(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = ROBOT_ARM;
  const out: Primitive[] = [...court(3, 331), ...house(-0.75, -1.0, 1.2, 0.68, 331, "wConc", ["wPlate", "wPlateB", "wPlateHi"])];
  out.push(cyl("wIron", 0.72, 0.06, 0.25, 0.25, 0.08, 20), ...ring("wOchre", 0.25, 0.25, 0.16, 0.66, 0.045, 20), ...tagged(91, ring("wGlow", 0.25, 0.25, 0.16, 0.46, 0.028, 18)), ...bot(0.25, 0.32, 0.15), ...bot(-0.95, 0.1, 0.08), ...bot(-0.95, 0.65, 0.08));
  out.push(cyl("wRed", 0.27, 0.35, x, y, 0.08, 10), cyl("wIron", 0.15, z - 0.4, x, y, 0.43, 8));
  out.push(...tagged(TURN, [cyl("wOchre", 0.2, 0.2, x, y, z - 0.1, 10), rod([x, y, z], [x - 0.55, y + 0.4, z + 0.4], 0.11, 0.09, "wOchre", 8), cyl("wIron", 0.12, 0.2, x - 0.55, y + 0.4, z + 0.3, 8), rod([x - 0.55, y + 0.4, z + 0.4], [x - 0.75, y + 0.75, z - 0.25], 0.08, 0.055, "wOchre", 8), ...[-0.09, 0.09].map((d) => rod([x - 0.75, y + 0.75, z - 0.25], [x - 0.75 + d, y + 0.8, z - 0.5], 0.035, 0.02, "wIronHi", 4))]));
  out.push(...sphereTank("wPlateHi", 1.0, 0.45, 0.26, 0.25), ...pipe([[1.0, 0.45, 0.3], [x, y + 0.2, 0.25]], 0.06), ...bay(0.05, 1.22, 1.8));
  for (let i = 0; i < count(fill, 5); i++) out.push(...bot(-0.6 + i * 0.32, 1.18, 0.13));
  return out;
}

/** The computing centre: tall racks of blinking cabinets and a huge cooling fan turning on its drum. */
export function computeHall(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = COOLER;
  const out: Primitive[] = [...court(3, 332)];
  for (const [rx, ry] of [[-1.05, -0.95], [-0.55, -0.95], [-0.05, -0.95], [-1.05, -0.1], [-0.55, -0.1]]) {
    out.push(...block("wSoot", 0.4, 0.66, 1.0, rx, ry, 0.08, "wIronHi"), ...[-0.2, 0, 0.2].map((d) => box("wPlate", 0.34, 0.09, 0.025, rx, ry + d, 1.08)));
    out.push(...tagged(91, [-0.2, 0, 0.2].map((d, i) => box(i % 2 ? "wGlowHi" : "wLamp", 0.07, 0.05, 0.02, rx - 0.08 + i * 0.07, ry + d, 1.105))), box("wGlass", 0.32, 0.02, 0.75, rx, ry + 0.34, 0.2));
    out.push(...pipe([[rx, ry - 0.3, 1.05], [rx, -1.28, 1.05], [0.6, -1.28, 1.05]], 0.035, "wCopper"));
  }
  out.push(cyl("wConc", 0.68, z - 0.14, x, y, 0.08, 18), ...ring("wBlue", x, y, z + 0.02, 0.66, 0.08, 20), cyl("wPit", 0.6, 0.02, x, y, z - 0.07, 18), ...ring("wIron", x, y, z * 0.5, 0.69, 0.04, 18));
  out.push(...tagged(TURN, blades("wPlateHi", x, y, z, 0.56, 5)));
  out.push(...vat("wTeal", "wWater", -0.75, 0.7, 0.08, 0.3, 0.34), ...pipe([[-0.45, 0.7, 0.3], [x - 0.6, y + 0.3, 0.3]], 0.07, "wBlue"), ...bay(0.35, 1.22, 1.5));
  for (let i = 0; i < count(fill, 5); i++) out.push(...chest(-0.2 + i * 0.28, 1.2, 0.12, 0.23, "wPlate"), box("wTeal", 0.15, 0.15, 0.012, -0.2 + i * 0.28, 1.2, 0.31));
  return out;
}

/** The engine works: a great engine block on a test bed with its propeller spinning, a crane above. */
export function engineHall(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = PROP;
  const out: Primitive[] = [...court(3, 333), ...stain("wOil", 0.7, -0.2, 0, 0.09, 4), ...house(0.75, -1.02, 1.15, 0.64, 333, "wBrick", ["wSlate", "wSlateB", "wSlateHi"])];
  out.push(...block("wIron", 0.95, 1.35, 0.25, x, -0.3, 0.08, "wIronHi"), ...block("wTeal", 0.62, 0.95, 0.5, x, -0.35, 0.33, "wPlateHi"));
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) out.push(rod([x + s * 0.2, -0.65 + i * 0.3, 0.7], [x + s * 0.55, -0.65 + i * 0.3, 1.05], 0.115, 0.115, "wPlate", 10), rod([x + s * 0.55, -0.65 + i * 0.3, 1.05], [x + s * 0.63, -0.65 + i * 0.3, 1.13], 0.13, 0.13, "wRed", 10));
  out.push(rod([x, 0.1, z], [x, y, z], 0.1, 0.1, "wIronHi", 8));
  const prop: Primitive[] = [rod([x, y, z], [x, y + 0.14, z], 0.15, 0.05, "wBrassHi", 10)];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    prop.push(rod([x, y + 0.04, z], [x + Math.cos(a) * 0.58, y + 0.04, z + Math.sin(a) * 0.58], 0.055, 0.13, "wOchre", 4));
  }
  out.push(...tagged(TURN, prop));
  out.push(...beam([1.15, 0.5, 0.08], [1.15, 0.5, 1.6], 0.08, "wIron"), ...beam([1.15, 0.5, 1.6], [0.0, -0.3, 1.6], 0.07, "wOchre", false), rod([0.3, -0.1, 1.6], [0.3, -0.1, 1.2], 0.02, 0.02, "wRope", 4), ...block("wPlate", 0.26, 0.26, 0.2, 0.3, -0.1, 1.0, "wPlateHi"));
  out.push(...keg("wRed", 1.05, -0.15, 0.08, 0.17, 0.42), ...keg("wBlue", 1.15, 0.9, 0.08, 0.17, 0.42), ...bay(0, 1.22, 1.7));
  for (let i = 0; i < count(fill, 4); i++) out.push(...block("wTeal", 0.28, 0.24, 0.18, -0.55 + i * 0.37, 1.2, 0.13, "wPlateHi"), ...[-0.07, 0.07].map((d) => cyl("wPlate", 0.05, 0.1, -0.55 + i * 0.37 + d, 1.2, 0.31, 8)));
  return out;
}

/** The ration plant: a grain silo, a great cooking vat and a turning packing wheel. */
export function rationWorks(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = PACKER;
  const out: Primitive[] = [...court(3, 334), ...stain("wSawn", 0.6, -0.6, 0.1, 0.09, 6)];
  out.push(cyl("wPlateHi", 0.44, 1.25, -0.95, -0.95, 0.08, 14), cyl("wRed", 0.48, 0.3, -0.95, -0.95, 1.33, 14, 0.1), ...[0.45, 0.95].flatMap((h) => ring("wIron", -0.95, -0.95, h, 0.45, 0.03, 14)));
  out.push(...vat("wCopper", "wSage", 0.15, -0.8, 0.08, 0.5, 0.5), ...pipe([[-0.95, -0.95, 1.5], [-0.2, -0.9, 1.0]], 0.07, "wOchre"), ...glowWindow(0.15, -0.28, 0.14, 0.3, 0.2, 1), ...stack(1.1, -1.1, 0.08, 1.2, 0.13, "wBrickB", 14, "smoke", 2));
  out.push(cyl("wIron", 0.18, z - 0.1, x, y, 0.08, 10));
  const wheelTop: Primitive[] = [cyl("wOchre", 0.62, 0.06, x, y, z - 0.06, 20), cyl("wRed", 0.12, 0.25, x, y, z, 8)];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    wheelTop.push(box(i % 2 ? "wSage" : "wIns", 0.22, 0.22, 0.12, x + Math.cos(a) * 0.43, y + Math.sin(a) * 0.43, z, a), rod([x, y, z + 0.02], [x + Math.cos(a + 0.4) * 0.6, y + Math.sin(a + 0.4) * 0.6, z + 0.02], 0.022, 0.022, "wIron", 4));
  }
  out.push(...tagged(TURN, wheelTop), ...tagged(ROCK, wheel(-0.85, 0.3, 0.55, 0.3, "wPlateHi", "wRed")), ...block("wIron", 0.3, 0.3, 0.3, -0.85, 0.12, 0.08), ...rivets([-1.2, 0.8, 0.1], [-0.6, 0.8, 0.1], 4), ...bay(0.05, 1.22, 1.8));
  for (let i = 0; i < count(fill, 12); i++) out.push(...chest(-0.6 + (i % 6) * 0.26, 1.2, 0.12 + Math.floor(i / 6) * 0.17, 0.22, i % 2 ? "wSage" : "wSawn"));
  return out;
}
