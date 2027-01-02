/**
 * The worked kilns: the bloomery and the brick kiln (age 2) and the rotary lime kiln
 * of the ocean world (the works that makes the mortar), all 2 x 2.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rod } from "../camp/camp.ts";
import { bay, block, foot, fumes, glowWindow, heap, ladder, lampPost, pipe, rivets, stack, stain, tagged, wheel } from "./forgedParts.ts";
import { DRUM, GLOW, KILN_BELLOWS, ROCK, TURN } from "./forgedMoving.ts";
import { box, cyl, type Rng } from "../drawing/hameauOutils.ts";

/** The bellows: a pear of boards and pleated leather, nose to the west at (x, y), rocking about KILN_BELLOWS. */
function bellows(x: number, y: number, z: number, k: number): Primitive[] {
  const pear = (role: string, dz: number, h: number, g: number): Primitive => {
    const nose = 0.08 * g * k, tail = 0.34 * g * k, len = 0.55 * k, slope = (tail - nose) / len, n = Math.hypot(slope, 1);
    return { shape: "hull", role, pos: [x, y, z + dz], planes: [[0, 0, -1, 0], [0, 0, 1, h], [-1, 0, 0, 0], [1, 0, 0, len], [1, 1, 0, len + tail - 0.1], [1, -1, 0, len + tail - 0.1], [-slope / n, 1 / n, 0, nose / n], [-slope / n, -1 / n, 0, nose / n]] };
  };
  return [pear("wTar", -0.18, 0.18, 1), ...tagged(ROCK, [pear("wHide", 0, 0.08, 0.96), pear("wTar", 0.08, 0.06, 0.76), pear("wHide", 0.14, 0.08, 0.9), pear("wTimberHi", 0.22, 0.08, 1.05),
    rod([x + 0.5 * k, y, z + 0.3], [x + 0.5 * k + 0.2, y, z + 0.44], 0.035, 0.03, "wIron", 6)])];
}

/** The bloomery: a tall clay shaft bound with iron, its glowing mouth, the bellows, ore, charcoal and the bars. */
export function bloomery(rng: Rng, fill: number, ore: "wRust" | "wCopper"): Primitive[] {
  const out: Primitive[] = [...foot(1.9, 1.9, 81, 0.07), ...stain("wSoot", 0.3, -0.25, 0.35, 0.1, 2)];
  const cx = -0.28, cy = -0.3;
  out.push({ shape: "lathe", sides: 10, role: "wBrickHi", pos: [cx, cy, 0.05], profile: [[0.54, 0], [0.55, 0.2], [0.45, 0.7], [0.3, 1.25], [0.33, 1.34], [0, 1.34]] });
  for (const [z, r] of [[0.24, 0.57], [0.7, 0.48], [1.12, 0.37]]) out.push(cyl("wIron", r, 0.08, cx, cy, z, 10), ...rivets([cx - 0.14, cy + r, z + 0.05], [cx + 0.14, cy + r, z + 0.05], 3, 0.04));
  out.push(cyl("wSoot", 0.34, 0.14, cx, cy, 1.34, 10), cyl("wIron", 0.36, 0.05, cx, cy, 1.45, 10), cyl("wPit", 0.22, 0.02, cx, cy, 1.5, 10), ...tagged(GLOW, [cyl("wGlow", 0.15, 0.02, cx, cy, 1.515, 8)]));
  // the mouth and the running metal
  out.push(...block("wStoneB", 0.5, 0.2, 0.52, cx, cy + 0.5, 0.05, "wStoneHi"), ...glowWindow(cx, cy + 0.61, 0.13, 0.3, 0.3, 1));
  out.push(box("wPit", 0.14, 0.4, 0.02, cx, cy + 0.82, 0.09), ...tagged(GLOW, [box("wGlow", 0.07, 0.3, 0.012, cx, cy + 0.78, 0.11)]));
  out.push(...fumes(cx, cy, 1.75, 3, 0.16, "wSoot", rng), ...ladder([0.18, -0.82, 0.08], [-0.14, -0.55, 1.34]));
  const [bx, by] = KILN_BELLOWS;
  out.push(...pipe([[cx + 0.4, by, 0.36], [bx + 0.02, by, 0.36]], 0.055, "wBrass", "wBrassHi"), ...bellows(bx, by, 0.27, 0.95));
  out.push(...heap([ore, "wRustHi", "wRockB"], 9, 0.55, -0.7, 0.25, 0.11, rng), ...heap(["wSoot", "wPit", "wSoot"], 9, -0.68, 0.45, 0.2, 0.09, rng));
  // the bars made, waiting on the bay
  out.push(...bay(0.05, 0.76, 1.05, 0.06));
  for (let i = 0; i < Math.max(2, Math.ceil(fill * 8)); i++) out.push(...block(ore === "wCopper" ? "wCopper" : "wPlateHi", 0.12, 0.3, 0.08, -0.18 + (i % 4) * 0.16, 0.72, 0.11 + Math.floor(i / 4) * 0.09, "", 0.02));
  out.push(...lampPost(0.8, 0.32, 0.9));
  return out;
}

/** The brick kiln: a low beehive of fired brick strapped with iron, its arched fire door, bricks drying and stacked. */
export function brickKiln(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(1.9, 1.9, 91, 0.07), ...stain("wSoot", 0.25, -0.2, 0.45, 0.1, 5)];
  const cx = -0.2, cy = -0.22, dome: [number, number][] = [[0.66, 0], [0.66, 0.3], [0.58, 0.56], [0.42, 0.76], [0.2, 0.88], [0, 0.91]];
  out.push({ shape: "lathe", sides: 12, role: "wBrickHi", pos: [cx, cy, 0.05], profile: dome });
  out.push(cyl("wStoneB", 0.71, 0.14, cx, cy, 0.05, 12), cyl("wIron", 0.685, 0.08, cx, cy, 0.3, 12), cyl("wBrickB", 0.6, 0.06, cx, cy, 0.6, 12));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5, at = (k: number): Vec3 => [cx + Math.cos(a) * dome[k][0] * 1.02, cy + Math.sin(a) * dome[k][0] * 1.02, 0.07 + dome[k][1]];
    out.push(rod(at(1), at(2), 0.035, 0.035, "wIron", 4), rod(at(2), at(3), 0.035, 0.035, "wIron", 4), rod(at(3), at(4), 0.035, 0.03, "wIron", 4));
  }
  // the fire door in its porch, the tall chimney behind
  out.push(...block("wBrickB", 0.54, 0.26, 0.46, cx, cy + 0.62, 0.07, "wBrickHi"), ...glowWindow(cx, cy + 0.76, 0.14, 0.3, 0.26, 2));
  out.push(...stack(cx - 0.34, cy - 0.46, 0.07, 1.45, 0.14, "wBrickB", 7, "smokeB"), ...ladder([0.62, -0.72, 0.08], [0.18, -0.4, 0.8]));
  // fired bricks on the bay (the stock), pale raw bricks drying beside
  out.push(...bay(0.05, 0.76, 1.05, 0.06));
  for (let i = 0; i < Math.max(3, Math.ceil(fill * 14)); i++) out.push(box(i % 3 ? "wRed" : "wBrick", 0.17, 0.25, 0.085, -0.15 + (i % 4) * 0.2, 0.72, 0.11 + Math.floor(i / 4) * 0.09));
  for (let i = 0; i < 6; i++) out.push(box("wEnd", 0.12, 0.2, 0.07, 0.62 + (i % 2) * 0.17, -0.05 + Math.floor(i / 2) * 0.24, 0.09, (rng() - 0.5) * 0.15));
  for (const [y, z] of [[0.3, 0.15], [0.46, 0.15], [0.38, 0.28]]) out.push(rod([-0.9, y, z], [-0.56, y, z], 0.075, 0.075, "wTimberB", 7), rod([-0.56, y, z], [-0.545, y, z], 0.065, 0.065, "wEnd", 7));
  out.push(...lampPost(0.8, 0.8, 0.8));
  return out;
}

/** The lime kiln, a small cement works: a long iron drum turning over its fire, the tall stack, coral in, sacks out. */
export function limeKiln(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(1.9, 1.9, 95, 0.07), ...stain("wStoneHi", 0.4, 0.3, 0.4, 0.09, 4)];
  const [, dy, dz] = DRUM, r = 0.3;
  // the drum and its bands, rivets and toothed ring: they turn
  const drum: Primitive[] = [rod([-0.55, dy, dz], [0.5, dy, dz], r, r, "wPlate", 12)];
  for (const x of [-0.38, 0.02, 0.34]) drum.push(rod([x - 0.04, dy, dz], [x + 0.04, dy, dz], r * 1.1, r * 1.1, x === 0.02 ? "wOchre" : "wIron", 12));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    drum.push(rod([-0.02, dy + c * r, dz + s * r], [0.06, dy + c * (r + 0.09), dz + s * (r + 0.09)], 0.035, 0.03, "wIronHi", 4), rod([-0.34, dy + c * r, dz + s * r], [-0.06, dy + c * r, dz + s * r], 0.018, 0.018, i % 3 ? "wRust" : "wSoot", 4));
  }
  out.push(...tagged(TURN, drum));
  for (const x of [-0.38, 0.34]) out.push(...block("wStoneB", 0.2, 0.62, 0.28, x, dy, 0.07, "wStoneHi"), ...[-1, 1].map((s) => rod([x - 0.08, dy + s * 0.24, 0.4], [x + 0.08, dy + s * 0.24, 0.4], 0.08, 0.08, "wIron", 8)));
  // the fire hood at the low end, the stack at the other
  out.push(...block("wBrick", 0.34, 0.6, 0.9, -0.72, dy, 0.07, "wBrickHi"), ...block("wIron", 0.4, 0.66, 0.08, -0.72, dy, 0.97, "wIronHi", 0.03), ...glowWindow(-0.72, dy + 0.31, 0.2, 0.2, 0.3, 1));
  out.push(...block("wStone", 0.34, 0.6, 0.86, 0.66, dy, 0.07, "wStoneHi"), ...stack(0.66, dy - 0.1, 0.93, 0.95, 0.14, "wPlate", 19, "smokeB"));
  out.push(...ladder([-0.34, 0.14, 0.08], [-0.62, -0.02, 0.98]), ...tagged(GLOW, [box("wGlow", 0.2, 0.02, 0.1, -0.72, dy + 0.34, 0.1)]));
  // coral waiting at the back, sacks of lime on the bay
  out.push(...heap(["wStoneHi", "wCopper", "wSlabHi"], 8, 0.55, -0.72, 0.24, 0.1, rng), ...bay(0.05, 0.72, 1.3, 0.06));
  for (let i = 0; i < Math.max(2, Math.ceil(fill * 8)); i++) {
    const x = -0.36 + (i % 4) * 0.24, z = 0.11 + Math.floor(i / 4) * 0.13;
    out.push(...block("wSawn", 0.19, 0.26, 0.12, x, 0.68, z, "wEnd", 0.05), box("wRope", 0.2, 0.03, 0.02, x, 0.68, z + 0.12));
  }
  out.push(...wheel(0.72, 0.3, 0.3, 0.16, "wIron", "wOchre"), ...lampPost(0.8, 0.8, 0.85));
  return out;
}
