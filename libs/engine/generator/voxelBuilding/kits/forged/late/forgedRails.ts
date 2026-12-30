/**
 * The worked works of the railway age (3 x 3): sleeper yard, steam mill, locomotive works
 * and wagon works. A slewing derrick, three tall silos, a turntable, an open gantry.
 */
import { count } from "../../industry/worksParts.ts";
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { bay, beam, block, foot, glowWindow, lampPost, pipe, rivets, stack, stain, tagged, wheel } from "../forgedParts.ts";
import { DERRICK, LATHE, MILL_STONES, ROCK, TURN, TURNTABLE, WAGON_HOOK } from "../forgedMoving.ts";
import { ring } from "../forgedRound.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";

const lamps = (): Primitive[] => [...lampPost(-1.32, 1.05, 1.1), ...lampPost(1.32, 1.05, 1.1), ...lampPost(1.33, -0.25, 1.3)];
/** How many of `n` pieces are stored, `fill` from 0 to 1. */

/** The sleeper yard: a yellow derrick slewing a bundle of sleepers beside the long black tar cylinder. */
export function sleeperYard(rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = DERRICK;
  const out: Primitive[] = [...foot(2.9, 2.9, 211, 0.08, "wDust"), ...stain("wOil", 0.6, -0.6, -0.3, 0.1, 2), ...stain("wSawn", 0.6, 0.6, 0.6, 0.1, 7)];
  // the tar cylinder on its cradles, its round door open to the front
  const tx = -0.86;
  out.push(rod([tx, -1.3, 0.56], [tx, 0.25, 0.56], 0.42, 0.42, "wSoot", 14), ...[-1.05, -0.55, -0.05].flatMap((dy) => [rod([tx, dy, 0.56], [tx, dy + 0.1, 0.56], 0.46, 0.46, "wIronHi", 14), ...block("wStoneB", 0.82, 0.18, 0.2, tx, dy, 0.04, "wStoneHi")]));
  out.push(rod([tx, 0.25, 0.56], [tx, 0.27, 0.56], 0.34, 0.34, "wPit", 14), rod([tx - 0.3, 0.3, 0.56], [tx - 0.36, 0.62, 0.56], 0.25, 0.25, "wRust", 14), ...stack(tx, -1.05, 0.9, 0.8, 0.12, "wBrickB", 3, "wSoot", 2));
  // the derrick: a fat foot, a long bright arm and its bundle, all turning
  out.push(...block("wStone", 0.62, 0.62, 0.3, x, y, 0.06, "wStoneHi"), ...ring("wIron", x, y, 0.38, 0.27, 0.05));
  const arm: Primitive[] = [cyl("wOchre", 0.17, z - 0.42, x, y, 0.38, 10), box("wRed", 0.46, 0.4, 0.3, x, y + 0.02, z - 0.1)];
  arm.push(rod([x, y, z], [x - 1.0, y + 0.45, z + 0.3], 0.085, 0.07, "wOchre", 6), rod([x, y, z + 0.45], [x - 1.0, y + 0.45, z + 0.3], 0.03, 0.03, "wIronHi", 4), rod([x, y, z], [x, y, z + 0.5], 0.06, 0.05, "wOchre", 6));
  arm.push(...block("wIron", 0.34, 0.34, 0.2, x + 0.34, y - 0.15, z - 0.12, "wIronHi"), rod([x - 1.0, y + 0.45, z + 0.3], [x - 1.0, y + 0.45, z - 0.35], 0.02, 0.02, "wRope", 4));
  for (let i = 0; i < 3; i++) arm.push(box(i % 2 ? "wSawn" : "wEnd", 0.16, 0.8, 0.1, x - 1.18 + i * 0.18, y + 0.45, z - 0.46));
  out.push(...tagged(TURN, arm));
  // tarred sleepers stacked crosswise on the bay, as many as are stored
  out.push(...bay(0.15, 1.18, 1.9));
  for (let i = 0; i < count(fill, 12); i++) {
    const layer = Math.floor(i / 4), k = (i % 4) * 0.13, cx = -0.3 + (i % 4 > 1 ? 0.5 : 0);
    out.push(box(layer % 2 ? "wTimberB" : "wTar", layer % 2 ? 0.14 : 0.46, layer % 2 ? 0.46 : 0.12, 0.09, cx + (layer % 2 ? (i % 2) * 0.3 - 0.15 : 0), 1.0 + (layer % 2 ? 0.14 : k % 0.26), 0.14 + layer * 0.095));
  }
  for (let i = 0; i < 4; i++) out.push(rod([0.35 + i * 0.24, -1.32, 0.19], [0.35 + i * 0.24, -0.55 - rng() * 0.2, 0.19], 0.12, 0.11, "wTimber", 8), rod([0.35 + i * 0.24, -1.34, 0.19], [0.35 + i * 0.24, -1.32, 0.19], 0.1, 0.1, "wEnd", 8));
  return [...out, ...lamps()];
}

/** The steam mill: three tall grain silos, and in front two millstones running round their pan. */
export function steamMill(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 212, 0.08), ...stain("wSawn", 0.8, 0.3, 0.45, 0.1, 5)];
  for (const [sx, sy, h, r] of [[-0.88, -0.86, 2.05, 0.47], [0.08, -0.98, 1.75, 0.43], [-0.95, 0.12, 1.45, 0.4]]) {
    out.push(cyl("wStoneB", r * 1.1, 0.22, sx, sy, 0.06, 12), cyl("wBrick", r, h, sx, sy, 0.26, 12), cyl("wPlateHi", r * 1.12, 0.36, sx, sy, h + 0.26, 12, r * 0.22), cyl("wRed", r * 0.24, 0.16, sx, sy, h + 0.6, 8, r * 0.12));
    for (const z of [0.5, h * 0.55, h]) out.push(...ring("wIron", sx, sy, z + 0.14, r * 1.02, 0.035, 12));
  }
  out.push(...pipe([[0.08, -0.98, 2.35], [0.55, -0.4, 1.4], [0.55, 0.1, 0.9]], 0.08, "wCopper"));
  // the engine house with its chimney, low on the right
  out.push(...block("wBrickB", 0.7, 0.62, 0.62, 0.98, -0.98, 0.06, "wBrickHi"), ...stack(1.1, -1.1, 0.68, 0.85, 0.13, "wBrick", 8, "smoke", 2), ...glowWindow(0.9, -0.64, 0.2, 0.3, 0.24, 2));
  // the pan and its two stones, which run round and round
  const [x, y, z] = MILL_STONES;
  out.push(cyl("wStone", 0.72, 0.26, x, y, 0.06, 16, 0.68), cyl("wSawn", 0.6, 0.03, x, y, 0.32, 16), ...ring("wIronHi", x, y, 0.37, 0.67, 0.055, 16));
  const run: Primitive[] = [cyl("wIron", 0.11, 0.55, x, y, 0.3, 8), cyl("wBrassHi", 0.14, 0.08, x, y, 0.85, 8), rod([x - 0.55, y, z], [x + 0.55, y, z], 0.05, 0.05, "wRed", 6)];
  for (const s of [-1, 1]) run.push(rod([x + s * 0.27, y, z], [x + s * 0.47, y, z], 0.29, 0.29, "wStoneHi", 14), rod([x + s * 0.47, y, z], [x + s * 0.5, y, z], 0.09, 0.09, "wRed", 8), box("wStoneB", 0.05, 0.5, 0.05, x + s * 0.37, y, z + 0.26));
  out.push(...tagged(TURN, run));
  out.push(...bay(0.35, 1.18, 1.5));
  for (let i = 0; i < count(fill, 6); i++) out.push({ shape: "blob", detail: 1, role: i % 2 ? "wHide" : "wRope", jitter: 0.08, seed: 40 + i, pos: [-0.2 + i * 0.22, 1.18 + (rng() - 0.5) * 0.05, 0.27], rot: [0, 0, rng()], scale: [0.11, 0.13, 0.15] });
  return [...out, ...lamps()];
}

