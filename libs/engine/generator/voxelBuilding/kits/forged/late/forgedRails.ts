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

/** The locomotive works: a turntable that turns a green engine, a fan of brick stalls behind it. */
export function locoWorks(_rng: Rng, fill: number): Primitive[] {
  const [x, y] = TURNTABLE;
  const out: Primitive[] = [...foot(2.9, 2.9, 213, 0.06), cyl("wPit", 0.93, 0.02, x, y, 0.06, 20), ...ring("wStoneHi", x, y, 0.11, 0.95, 0.07, 20), ...ring("wIron", x, y, 0.1, 0.72, 0.025, 18)];
  // three stalls on an arc at the back, each with its arch and smoke vent
  for (const a of [-0.75, 0, 0.75]) {
    const sx = x + Math.sin(a) * 1.22, sy = y - Math.cos(a) * 1.02;
    out.push(box("wBrick", 0.72, 0.36, 0.72, sx, sy, 0.06, a), box("wSlate", 0.8, 0.44, 0.1, sx, sy, 0.78, a), box("wRed", 0.12, 0.46, 0.05, sx, sy, 0.88, a), box("wPit", 0.4, 0.02, 0.48, sx - Math.sin(a) * 0.185, sy + Math.cos(a) * 0.185, 0.07, a), cyl("wIron", 0.08, 0.22, sx, sy, 0.88, 8, 0.11));
  }
  // the bridge of the turntable and the engine on it
  const deck: Primitive[] = [box("wIronHi", 1.78, 0.46, 0.08, x, y, 0.13), box("wOchre", 1.78, 0.05, 0.04, x, y - 0.21, 0.21), box("wOchre", 1.78, 0.05, 0.04, x, y + 0.21, 0.21)];
  deck.push(rod([x - 0.6, y, 0.55], [x + 0.28, y, 0.55], 0.23, 0.23, "wGreen", 12), ...[-0.45, -0.1, 0.22].map((d) => rod([x + d, y, 0.55], [x + d + 0.05, y, 0.55], 0.245, 0.245, "wBrassHi", 12)));
  deck.push(rod([x - 0.66, y, 0.55], [x - 0.6, y, 0.55], 0.16, 0.2, "wSoot", 12), cyl("wSoot", 0.07, 0.3, x - 0.48, y, 0.72, 8, 0.11), cyl("wBrass", 0.1, 0.14, x - 0.08, y, 0.74, 10, 0.06));
  deck.push(box("wRed", 0.42, 0.5, 0.46, x + 0.52, y, 0.34), box("wPlateHi", 0.5, 0.56, 0.05, x + 0.52, y, 0.8), box("wSoot", 1.45, 0.34, 0.1, x + 0.02, y, 0.24));
  for (const d of [-0.42, -0.08, 0.26]) for (const s of [-1, 1]) deck.push(...wheel(x + d, y + s * 0.24, 0.33, 0.13, "wIron", "wRed", { spokes: 4 }));
  out.push(...tagged(TURN, deck));
  out.push(...bay(0, 1.22, 1.6));
  // finished wheels on the bay: plain discs, light to draw
  for (let i = 0; i < count(fill, 4); i++) {
    const wx = -0.55 + i * 0.37;
    out.push(rod([wx, 1.19, 0.3], [wx, 1.25, 0.3], 0.16, 0.16, "wIronHi", 14), rod([wx, 1.18, 0.3], [wx, 1.27, 0.3], 0.11, 0.11, "wRed", 10), rod([wx, 1.17, 0.3], [wx, 1.29, 0.3], 0.04, 0.04, "wIronHi", 6));
  }
  return [...out, ...lamps()];
}

/** The wagon works: an open iron gantry holding a red wagon body over its frame, a great wheel lathe beside. */
export function wagonShop(_rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 214, 0.08), ...stain("wOil", 0.7, -0.45, -0.2, 0.1, 4)];
  const [hx, hy, hz] = WAGON_HOOK;
  for (const gx of [-1.3, 0.34]) for (const gy of [-1.2, 0.3]) out.push(...beam([gx, gy, 0.06], [gx, gy, 1.72], 0.07, "wIron"), ...block("wStoneB", 0.22, 0.22, 0.14, gx, gy, 0.02));
  for (const gy of [-1.2, 0.3]) out.push(...beam([-1.36, gy, 1.72], [0.4, gy, 1.72], 0.07, "wOchre", false));
  out.push(...beam([hx, -1.26, 1.8], [hx, 0.36, 1.8], 0.09, "wOchre", false), box("wRed", 0.3, 0.3, 0.16, hx, hy, 1.78), ...rivets([hx, -1.0, 1.9], [hx, 0.1, 1.9], 6));
  // the frame on rails below, waiting for its body
  for (const d of [-0.3, 0.3]) out.push(box("wIronHi", 0.07, 1.8, 0.05, hx + d, -0.4, 0.08));
  for (const dy of [-0.85, 0]) out.push(rod([hx - 0.4, dy, 0.24], [hx + 0.4, dy, 0.24], 0.045, 0.045, "wIron", 6), ...[-0.36, 0.36].map((d) => rod([hx + d - 0.04, dy, 0.24], [hx + d + 0.04, dy, 0.24], 0.16, 0.16, "wPlateB", 10)));
  out.push(box("wTimber", 0.72, 1.2, 0.08, hx, -0.42, 0.32));
  // the body, swinging on its chains
  const body: Primitive[] = [box("wRed", 0.7, 1.12, 0.36, hx, hy, hz - 0.78), box("wPlateHi", 0.8, 1.22, 0.09, hx, hy, hz - 0.42), box("wOchre", 0.72, 1.14, 0.06, hx, hy, hz - 0.66)];
  for (const dy of [-0.4, 0.4]) body.push(rod([hx, hy, hz], [hx, hy + dy, hz - 0.34], 0.022, 0.022, "wIronHi", 4), box("wPane", 0.02, 0.26, 0.17, hx + 0.355, hy + dy * 0.7, hz - 0.62));
  out.push(...tagged(ROCK, body));
  // the lathe: a big wheelset turning in its bright red frame
  const [lx, ly, lz] = LATHE;
  out.push(...block("wTeal", 0.34, 0.5, lz - 0.1, lx + 0.02, ly - 0.3, 0.06, "wPlateHi"), ...block("wIron", 0.8, 0.3, 0.2, lx, ly, 0.06, "wIronHi"));
  out.push(...tagged(TURN, wheel(lx, ly, lz, 0.46, "wPlateHi", "wRed", { thick: 0.085, spokes: 6 })));
  out.push(...block("wBrickB", 0.62, 0.55, 0.55, 1.0, -0.98, 0.06, "wBrickHi"), ...stack(1.1, -1.08, 0.6, 0.95, 0.13, "wBrick", 9, "smoke", 2), ...glowWindow(0.94, -0.68, 0.18, 0.28, 0.22, 2));
  out.push(...bay(0, 1.18, 1.8));
  for (let i = 0; i < count(fill, 3); i++) out.push(rod([-0.6 + i * 0.6, 1.0, 0.27], [-0.6 + i * 0.6, 1.3, 0.27], 0.035, 0.035, "wIron", 6), ...[1.02, 1.28].map((wy) => rod([-0.6 + i * 0.6, wy, 0.27], [-0.6 + i * 0.6, wy + 0.05, 0.27], 0.15, 0.15, "wPlateHi", 12)));
  return [...out, ...lamps()];
}
