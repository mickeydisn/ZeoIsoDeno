/** The warm craft houses of the caravans, part 2 (3 x 3): pulleys, crates, stoneware preserves. */
import { count } from "../industry/worksParts.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rod } from "../camp/camp.ts";
import { bay, beam, block, glowWindow, heap, stack, stain, tagged, wheel } from "./forgedParts.ts";
import { bag, chest, court, house, keg } from "./forgedCraftParts.ts";
import { CRATE_SAW, PULLEY, ROCK, SEALER, TURN } from "./forgedMoving.ts";
import { ring } from "./forgedRound.ts";
import { box, cyl, type Rng } from "../drawing/hameauOutils.ts";

/** The pulley maker: a tall gantry whose giant wheel turns and hoists a crate; blanks in, pulleys out. */
export function pulleyShop(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = PULLEY;
  const out: Primitive[] = [...court(3, 305), ...house(-0.75, -1.0, 1.2, 0.7, 305, "wTimber"), ...stain("wSawn", 0.7, 0.4, 0.4, 0.09, 3)];
  for (const dx of [-0.78, 0.78]) out.push(...beam([x + dx, y - 0.4, 0.08], [x + dx * 0.85, y, z + 0.25], 0.085), ...beam([x + dx, y + 0.4, 0.08], [x + dx * 0.85, y, z + 0.25], 0.085));
  out.push(...beam([x - 0.8, y, z + 0.25], [x + 0.8, y, z + 0.25], 0.09));
  out.push(...tagged(TURN, wheel(x, y + 0.14, z, 0.56, "wOchre", "wTimberHi", { thick: 0.09 })));
  out.push(rod([x + 0.56, y + 0.14, z], [x + 0.56, y + 0.14, 0.62], 0.028, 0.028, "wRope", 5), ...chest(x + 0.56, y + 0.14, 0.28, 0.42), rod([x - 0.56, y + 0.14, z], [x - 0.75, y + 0.7, 0.1], 0.028, 0.028, "wRope", 5), ...ring("wRope", x - 0.8, y + 0.78, 0.13, 0.17, 0.045, 10));
  // the discs waiting to be turned
  for (let i = 0; i < 5; i++) out.push(cyl(i % 2 ? "wSawn" : "wEnd", 0.24, 0.07, -1.12, 0.2, 0.08 + i * 0.075, 12));
  out.push(cyl("wIron", 0.06, 0.02, -1.12, 0.2, 0.455, 8), ...bay(0.15, 1.22, 1.6));
  for (let i = 0; i < count(fill, 5); i++) out.push(cyl("wTimber", 0.14, 0.09, -0.45 + i * 0.3, 1.22, 0.13, 10), cyl("wIronHi", 0.05, 0.11, -0.45 + i * 0.3, 1.22, 0.13, 6));
  return out;
}

/** The crate maker: a great round saw in its table, planks in, a giant crate being nailed, crates out. */
export function crateShop(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = CRATE_SAW;
  const out: Primitive[] = [...court(3, 306), ...house(0.65, -1.0, 1.3, 0.72, 306, "wTimber", ["wSlate", "wSlateB", "wSlateHi"]), ...stain("wSawn", 0.75, x, y + 0.2, 0.09, 6)];
  out.push(...block("wIron", 1.05, 0.9, 0.34, x, y, 0.08, "wIronHi"));
  const saw: Primitive[] = [cyl("wPlateHi", 0.36, 0.04, x, y, z, 18), cyl("wRed", 0.11, 0.09, x, y, z, 8)];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    saw.push(rod([x + Math.cos(a) * 0.34, y + Math.sin(a) * 0.34, z + 0.02], [x + Math.cos(a + 0.3) * 0.47, y + Math.sin(a + 0.3) * 0.47, z + 0.02], 0.055, 0.004, "wPlateHi", 4));
  }
  out.push(...tagged(TURN, saw));
  for (let i = 0; i < 7; i++) out.push(box(i % 2 ? "wSawn" : "wEnd", 0.17, 1.15, 0.07, -1.18 + (i % 3) * 0.19, -0.8, 0.08 + Math.floor(i / 3) * 0.08));
  // the giant crate, open on top, straw inside
  const cx = 0.75, cy = 0.2;
  out.push(box("wRope", 0.7, 0.7, 0.3, cx, cy, 0.08), ...[-0.4, 0.4].flatMap((d) => [...block("wSawn", 0.1, 0.9, 0.55, cx + d, cy, 0.08, "wEnd", 0.02), ...block("wSawn", 0.72, 0.1, 0.55, cx, cy + d, 0.08, "wEnd", 0.02)]));
  out.push(rod([cx - 0.55, cy + 0.55, 0.12], [cx - 0.3, cy + 0.2, 0.75], 0.03, 0.03, "wTimberHi", 5), box("wIron", 0.22, 0.1, 0.1, cx - 0.3, cy + 0.2, 0.72, 0.6));
  out.push(...bay(0.1, 1.22, 1.8));
  for (let i = 0; i < count(fill, 8); i++) out.push(...chest(-0.55 + (i % 4) * 0.42, 1.2, 0.12 + Math.floor(i / 4) * 0.25, 0.32));
  return out;
}

/** The stoneware cannery: a domed brick kiln for the pots, a lever that seals them, salt in, jars out. */
export function potCannery(rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = SEALER;
  const out: Primitive[] = [...court(3, 307), ...stain("wSoot", 0.6, -0.55, -0.35, 0.09, 8)];
  const kx = -0.6, ky = -0.65;
  out.push(cyl("wBrick", 0.7, 0.5, kx, ky, 0.08, 14, 0.66), { shape: "blob", detail: 2, role: "wBrickB", jitter: 0.02, seed: 3, pos: [kx, ky, 0.55], rot: [0, 0, 0], scale: [0.66, 0.66, 0.48] }, ...ring("wIron", kx, ky, 0.6, 0.67, 0.045, 16), ...ring("wIron", kx, ky, 0.86, 0.48, 0.035, 14));
  out.push(...glowWindow(kx, ky + 0.7, 0.14, 0.38, 0.3, 2), ...stack(kx, ky - 0.15, 0.95, 0.7, 0.15, "wBrick", 11, "smoke", 2));
  // the sealing press and its long lever
  out.push(...block("wTimber", 0.8, 0.55, 0.3, x, y, 0.08, "wTimberHi"), ...beam([x + 0.32, y - 0.2, 0.3], [x + 0.32, y - 0.2, z], 0.07), ...keg("wRustB", x - 0.12, y, 0.38, 0.17, 0.28, "wBrass"));
  out.push(...tagged(ROCK, [rod([x + 0.32, y - 0.2, z], [x - 0.6, y + 0.1, z + 0.12], 0.06, 0.05, "wOchre", 6), cyl("wIron", 0.15, 0.2, x - 0.12, y - 0.06, z - 0.16, 10), cyl("wRed", 0.08, 0.14, x - 0.6, y + 0.1, z + 0.08, 8)]));
  out.push(...heap(["wIns", "wIns", "wConcHi"], 10, 1.0, -0.95, 0.38, 0.14, rng), ...bag("wHide", 0.55, -1.15, 0.08, 0.16, 2), ...bag("wRope", 0.3, -0.95, 0.08, 0.13, 7));
  for (const [jx, jy] of [[-1.15, 0.35], [-0.85, 0.4], [-1.1, 0.7]]) out.push(...keg("wHide", jx, jy, 0.08, 0.14, 0.3, "wRustB"));
  out.push(...bay(0.15, 1.22, 1.6));
  for (let i = 0; i < count(fill, 6); i++) out.push(...keg(i % 2 ? "wRustB" : "wHide", -0.45 + i * 0.24, 1.2, 0.12, 0.1, 0.24, "wTar"));
  return out;
}
