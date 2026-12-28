/** Shapes the workshops share: walls in other colours, bays, rubble, half-timber, dormers, a saddle roof, a skewed mouth. */
import type { HullPrim, Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rod } from "../camp.ts";
import { openingFrame } from "../craftHouse.ts";
import { box, cyl, turned } from "../hameauOutils.ts";
import { hash } from "../harvestTrades/common.ts";

/** The same drawing in other colours. */
export const dyed = (prims: Primitive[], roles: Record<string, string>): Primitive[] => prims.map((p) => (roles[p.role] ? { ...p, role: roles[p.role] } : p));

/** The wide opening of an age 2 wall, its lintel's wall and its posts in the trade's own colours. */
export const bay = (wall: string, post: string): Primitive[] => dyed(openingFrame("timber2"), { wall_timber2: wall, post, base: post });

/** A roof of two slopes, its ridge along y, open to a cut by `front` (a hull). `w`: half its width at `z0`. */
export function saddle(role: string, x: number, w: number, y0: number, y1: number, z0: number, rise: number): HullPrim {
  const k = rise / w;
  return { shape: "hull", role, pos: [x, 0, z0], planes: [[k, 0, 1, rise], [-k, 0, 1, rise], [0, 1, 0, y1], [0, -1, 0, -y0], [0, 0, -1, 0]] };
}
/** The same, its ridge along x. */
export function saddleX(role: string, y: number, w: number, x0: number, x1: number, z0: number, rise: number): HullPrim {
  const k = rise / w;
  return { shape: "hull", role, pos: [0, y, z0], planes: [[0, k, 1, rise], [0, -k, 1, rise], [1, 0, 0, x1], [-1, 0, 0, -x0], [0, 0, -1, 0]] };
}

/** A wall of uneven stones along N, up to `top`. */
export function rubble(roles: string[], top = 1, seed = 0, core = roles[0]): Primitive[] {
  const out: Primitive[] = [box(core, 1, 0.09, top, 0, -0.43, 0)], n = Math.round(top / 0.17), h = top / n;
  for (let r = 0; r < n; r++) {
    let x = -0.5;
    for (let i = 0; x < 0.48; i++) {
      const w = Math.min(0.5 - x, 0.15 + hash(i + seed, r * 3 + 1) * 0.17), end = 0.5 - x - w < 0.07 ? 0.5 - x : w;
      out.push(box(roles[Math.floor(hash(r + 5, i * 2 + seed) * roles.length)], end - 0.018, 0.045 + hash(i, r + seed) * 0.03, h - 0.018, x + end / 2, -0.47, r * h + 0.008));
      x += end;
    }
  }
  return out;
}

/** A plastered wall in its timber frame along N. */
export const halfTimber = (plaster: string, beam: string, brace = true): Primitive[] => [
  box(plaster, 1, 0.09, 1, 0, -0.43, 0), box(beam, 1, 0.07, 0.09, 0, -0.47, 0), box(beam, 1, 0.07, 0.08, 0, -0.47, 0.92),
  ...[-0.46, 0.46].map((x) => box(beam, 0.08, 0.07, 1, x, -0.47, 0)),
  ...(brace ? [-1, 1].map((s) => rod([s * 0.44, -0.475, 0.62], [s * 0.2, -0.475, 0.94], 0.035, 0.035, beam, 4)) : []),
];

/** What is drawn along N at (0, -r) of a round thing, turned to the outer corner (-, -) and set at (x, y). */
export const toCorner = (prims: Primitive[], x: number, y: number): Primitive[] =>
  turned(prims, -Math.PI / 4).map((p) => ({ ...p, pos: [p.pos![0] + x, p.pos![1] + y, p.pos![2]] as [number, number, number] }));

/** A round wall of stones, ring by ring: `r0` at its foot, `r1` at its top. */
export function roundWall(roles: string[], x: number, y: number, r0: number, r1: number, z0: number, z1: number, sides = 14): Primitive[] {
  const n = Math.max(1, Math.round((z1 - z0) / 0.19)), h = (z1 - z0) / n;
  return Array.from({ length: n }, (_, i): Primitive => ({ ...(cyl(roles[i % roles.length], r0 + ((r1 - r0) * i) / n, h, x, y, z0 + i * h, sides, r0 + ((r1 - r0) * (i + 0.8)) / n) as Primitive), rot: [0, 0, (i % 2) * (Math.PI / sides)] }));
}

/** A pot of clay with a heap of what it holds. */
export const pot = (body: string, fill: string, x: number, y: number, z: number, r: number, h: number, heap = 0.6): Primitive[] => [
  { shape: "lathe", sides: 10, role: body, pos: [x, y, z], profile: [[r * 0.62, 0], [r, h * 0.45], [r * 0.95, h * 0.8], [r * 1.05, h], [0, h]] },
  cyl(fill, r * 0.86, r * heap, x, y, z + h, 9, r * 0.12),
];
