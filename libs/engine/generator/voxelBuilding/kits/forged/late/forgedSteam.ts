/**
 * The worked steam works of age 6 (3 x 3): foundry, sawmill and pipe works.
 * Brick, wood and steam; raw matter at the back or the sides, the product on the south bay.
 */
import type { Primitive, Vec3 } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { brickHall } from "../forgedHalls.ts";
import { bay, beam, block, boiler, courses, foot, fumes, gauge, glowWindow, heap, lampPost, pipe, rivets, stack, stain, tagged, wheel } from "../forgedParts.ts";
import { COIL, GLOW, LADLE, ROCK, SAW, TURN } from "../forgedMoving.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";

/** The steam foundry: a tall riveted cupola, its ladle swinging on a jib over the glowing moulds, steel on the bay. */
export function steamFoundry(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 111, 0.08), ...stain("wSoot", 0.5, -0.4, 0.2, 0.1, 3), ...brickHall(0.55, -0.92, 1.45, 0.75, 0.62, 5, "wRed")];
  const cx = -0.72, cy = -0.62;
  out.push(...block("wBrickB", 0.98, 0.98, 0.3, cx, cy, 0.06, "wBrickHi"), cyl("wPlateB", 0.45, 1.25, cx, cy, 0.34, 12, 0.4), cyl("wPlateB", 0.4, 0.3, cx, cy, 1.59, 12, 0.5));
  for (const z of [0.5, 0.95, 1.4, 1.84]) out.push(cyl("wRust", z > 1.6 ? 0.53 : 0.47 - (z - 0.34) * 0.04, 0.09, cx, cy, z, 12), ...rivets([cx - 0.2, cy + 0.45, z + 0.04], [cx + 0.2, cy + 0.45, z + 0.04], 4, 0.035));
  out.push(cyl("wPit", 0.4, 0.02, cx, cy, 1.89, 12), ...tagged(GLOW, [cyl("wGlow", 0.3, 0.03, cx, cy, 1.9, 10), cyl("wGlowHi", 0.15, 0.04, cx, cy, 1.9, 8)]), ...fumes(cx, cy, 2.2, 3, 0.2, "wSoot", rng));
  out.push(...glowWindow(cx, cy + 0.5, 0.36, 0.28, 0.26, 2), box("wRustB", 0.14, 0.62, 0.07, cx + 0.04, cy + 0.82, 0.3));
  // the jib and its ladle, which swings over the moulds
  const [lx, ly, lz] = LADLE;
  out.push(...beam([0.42, ly, 0.08], [0.42, ly, lz + 0.05], 0.09, "wIron"), ...beam([0.42, ly, lz], [lx - 0.14, ly, lz], 0.065, "wOchre", false), ...beam([0.42, ly, 0.75], [0.05, ly, lz - 0.03], 0.04, "wIron", false));
  out.push(...tagged(ROCK, [
    rod([lx, ly, lz], [lx, ly, 0.7], 0.018, 0.018, "wIronHi", 4), ...[-1, 1].map((s) => rod([lx, ly, 0.72], [lx + s * 0.2, ly, 0.52], 0.02, 0.02, "wIron", 4)),
    cyl("wIron", 0.14, 0.26, lx, ly, 0.32, 10, 0.21), cyl("wIronHi", 0.22, 0.04, lx, ly, 0.56, 10), cyl("wGlowHi", 0.17, 0.02, lx, ly, 0.595, 10),
  ]));
  for (let i = 0; i < 3; i++) {
    const x = -0.62 + i * 0.5;
    out.push(...block("wStoneB", 0.42, 0.4, 0.12, x, 0.5, 0.06, "wStoneHi"), box("wPit", 0.28, 0.26, 0.015, x, 0.5, 0.18), ...tagged(GLOW, [box("wGlow", 0.2, 0.17, 0.012, x, 0.5, 0.19)]));
  }
  out.push(...heap(["wRustHi", "wRust", "wRustB"], 10, 1.0, -0.12, 0.3, 0.12, rng), ...heap(["wSoot", "wPit", "wSoot"], 9, 1.05, 0.55, 0.24, 0.1, rng));
  out.push(...bay(0.0, 1.22, 1.7));
  for (let i = 0; i < Math.max(3, Math.ceil(fill * 15)); i++) out.push(...block("wPlateHi", 0.26, 0.13, 0.08, -0.6 + (i % 5) * 0.3, 1.14 + (i % 2) * 0.02, 0.14 + Math.floor(i / 5) * 0.09, "", 0.025));
  out.push(...lampPost(-1.24, 0.85, 1.15), ...lampPost(1.24, 1.05, 1.0));
  return out;
}

/** The steam sawmill: a great blade turning through a log, the green boiler that drives it, logs in, planks out. */
export function steamSaw(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 113, 0.08), ...stain("wEnd", 0.5, 0.2, 0.3, 0.1, 9), ...stain("wDust", 0.4, -0.5, 0.6, 0.101, 2)];
  // the open shed on its posts, at the back
  for (const x of [-1.2, -0.25, 0.3]) out.push(...beam([x, -0.55, 0.08], [x, -0.55, 0.86]), ...beam([x, -1.3, 0.08], [x, -1.3, 1.2]));
  out.push(...courses(-0.45, 1.75, -1.36, 1.25, -0.45, 0.88, 4, ["wShingle", "wShingleB", "wShingleHi"], 17, 6));
  // the boiler, its furnace door and its stack
  out.push(...boiler(0.92, -0.72, 0.48, 0.86, 0.34, "wGreen"), ...stack(1.18, -1.14, 0.08, 1.55, 0.13, "wBrickB", 31, "smokeB"), ...glowWindow(0.7, -0.36, 0.14, 0.22, 0.2, 1), ...gauge(1.02, -0.36, 0.56));
  out.push(...pipe([[0.72, -0.72, 0.8], [0.72, -0.72, 1.02], [0.45, -0.3, 1.02], [0.45, -0.05, 0.5]], 0.05, "wBrass", "wBrassHi"));
  // the table, the log on it, and the blade
  const [sx, sy, sz] = SAW;
  out.push(...block("wIron", 1.9, 0.5, 0.2, -0.05, sy, 0.08, "wIronHi", 0.03), rod([-1.05, sy + 0.1, 0.42], [sx - 0.05, sy + 0.1, 0.42], 0.15, 0.15, "wTimberB", 10), rod([-1.07, sy + 0.1, 0.42], [-1.05, sy + 0.1, 0.42], 0.13, 0.13, "wEnd", 10));
  for (const z of [0.31, 0.38, 0.45]) out.push(box("wSawn", 0.62, 0.3, 0.05, sx + 0.45, sy + 0.08, z));
  const blade: Primitive[] = [rod([sx, sy - 0.04, sz], [sx, sy + 0.04, sz], 0.52, 0.52, "wIns", 18), rod([sx, sy - 0.05, sz], [sx, sy + 0.05, sz], 0.14, 0.14, "wRed", 10)];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, b = a + 0.22;
    blade.push(rod([sx + Math.cos(a) * 0.5, sy, sz + Math.sin(a) * 0.5], [sx + Math.cos(b) * 0.68, sy, sz + Math.sin(b) * 0.68], 0.07, 0.006, "wIns", 4));
  }
  for (let i = 0; i < 4; i++) blade.push(rod([sx + Math.cos(i * 1.57) * 0.3, sy + 0.025, sz + Math.sin(i * 1.57) * 0.3], [sx + Math.cos(i * 1.57) * 0.3, sy + 0.05, sz + Math.sin(i * 1.57) * 0.3], 0.07, 0.07, "wPit", 6));
  out.push(...tagged(TURN, blade), ...wheel(sx, sy - 0.32, 0.4, 0.2, "wIron", "wOchre"));
  // raw logs in on the west, planks out on the bay
  for (const [y, z] of [[0.6, 0.2], [0.86, 0.2], [0.73, 0.43]]) out.push(rod([-1.3, y, z], [-0.55, y, z], 0.13, 0.13, "wTimberB", 9), rod([-0.55, y, z], [-0.53, y, z], 0.11, 0.11, "wEnd", 9));
  out.push(...bay(0.3, 1.22, 1.6));
  for (let i = 0; i < Math.max(3, Math.ceil(fill * 16)); i++) out.push(box(i % 3 ? "wSawn" : "wEnd", 0.3, 0.3, 0.055, -0.25 + (i % 4) * 0.36, 1.16, 0.14 + Math.floor(i / 4) * 0.062));
  out.push(...lampPost(-1.24, 1.14, 1.1), ...lampPost(1.24, 0.6, 1.1));
  return out;
}

/** The pipe works: a great copper drum that turns and bends the pipe, a standing loop of copper gone green, pipes out. */
export function pipeWorks(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 115, 0.08), ...stain("wSoot", 0.4, 0.3, -0.1, 0.1, 6), ...brickHall(-0.48, -0.94, 1.55, 0.7, 0.6, 23, "wTeal")];
  out.push(...stack(1.14, -1.1, 0.08, 1.5, 0.13, "wBrickB", 37, "smokeB"));
  // the sign of the shop: a great arch of pipe gone green, over the drum
  const arch: Vec3[] = [[-1.2, -0.38, 0.1], [-1.2, -0.38, 1.3], [-0.9, -0.38, 1.62], [0.05, -0.38, 1.62], [0.35, -0.38, 1.3], [0.35, -0.38, 0.1]];
  out.push(...pipe(arch, 0.12, "wTeal", "wBrassHi"), ...wheel(-0.42, -0.24, 1.62, 0.17, "wRed", "wRed", { thick: 0.04, spokes: 4 }));
  // the bending drum: it turns flat, the copper wound on it
  const [cx, cy] = COIL;
  out.push(...block("wStoneB", 0.9, 0.9, 0.14, cx, cy, 0.06, "wStoneHi"));
  const drum: Primitive[] = [cyl("wIron", 0.5, 0.08, cx, cy, 0.2, 14), cyl("wPlate", 0.2, 0.34, cx, cy, 0.28, 10), cyl("wIronHi", 0.24, 0.05, cx, cy, 0.62, 10)];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2;
    for (const z of [0.34, 0.45]) drum.push(rod([cx + Math.cos(a) * 0.32, cy + Math.sin(a) * 0.32, z], [cx + Math.cos(b) * 0.32, cy + Math.sin(b) * 0.32, z], 0.055, 0.055, i % 5 ? "wCopper" : "wRustHi", 6));
  }
  for (let i = 0; i < 3; i++) drum.push(rod([cx, cy, 0.66], [cx + Math.cos(i * 2.09) * 0.46, cy + Math.sin(i * 2.09) * 0.46, 0.66], 0.035, 0.03, "wOchre", 5), cyl("wRed", 0.07, 0.14, cx + Math.cos(i * 2.09) * 0.46, cy + Math.sin(i * 2.09) * 0.46, 0.58, 7));
  out.push(...tagged(TURN, drum));
  // the brazing hearth, copper ingots waiting
  out.push(...block("wBrick", 0.5, 0.44, 0.4, -0.95, 0.2, 0.08, "wBrickHi"), box("wPit", 0.3, 0.26, 0.02, -0.95, 0.2, 0.48), ...tagged(GLOW, [box("wGlow", 0.24, 0.2, 0.025, -0.95, 0.2, 0.49)]));
  for (let i = 0; i < 9; i++) out.push(...block("wCopper", 0.24, 0.12, 0.08, -1.12 + (i % 3) * 0.02, 0.6 + (i % 3) * 0.15, 0.08 + Math.floor(i / 3) * 0.085, "", 0.02));
  out.push(...bay(0.15, 1.22, 1.8));
  for (let i = 0; i < Math.max(3, Math.ceil(fill * 9)); i++) {
    const row = i < 4 ? 0 : i < 7 ? 1 : 2, k = i - [0, 4, 7][row], y = 1.08 + k * 0.1 + row * 0.05, z = 0.2 + row * 0.11;
    out.push(rod([-0.5, y, z], [0.85, y, z], 0.055, 0.055, row % 2 ? "wRustHi" : "wCopper", 8), rod([0.85, y, z], [0.865, y, z], 0.035, 0.035, "wPit", 8));
  }
  out.push(...lampPost(-1.24, 1.14, 1.1), ...lampPost(1.24, 0.5, 1.1));
  return out;
}
