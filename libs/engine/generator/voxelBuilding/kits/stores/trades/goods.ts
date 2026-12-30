/**
 * What the stores two tiles wide share (storeHouses.ts): goods in stacks, a covering laid tile by tile, masses with round
 * corners. Goods are drawn along N: their front toward -y. Pure.
 */
import type { HullPrim, Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { turnPrim } from "../../../model/parts.ts";
import { rod } from "../../camp/camp.ts";
import { box, cyl, turned, type Rng } from "../../drawing/hameauOutils.ts";
import type { RoofGroup, SlimTrade } from "../../houses/slimHouse.ts";
import { NORMAL, outers, PROFILE, riseOf, type RoofTile, rounding, roofPatch } from "../../houses/slimRoofs.ts";

/** A kind of store: its roof group, its colours, and what a trade of slimHouse.ts draws. */
export interface StoreTrade extends Partial<SlimTrade> {
  kind: string;
  roof: RoofGroup;
  palette: Record<string, string>;
  wall: SlimTrade["wall"];
}

/** Turned to every outer side of a tile that has no door; `i` tells one bay from the next. A straight wall changes with its look. */
export function bays(cell: number, t: RoofTile, rng: Rng, draw: (i: number) => Primitive[]): Primitive[] {
  const look = cell > 3 ? Math.floor(rng() * 12) : 0;
  return outers(t.shape).filter((s) => t.shape.sides[s] !== "door").flatMap((s, i) => draw(cell * 2 + i + look).map((p) => turnPrim(p, s)));
}
/** The same on every outer side, door or not. */
export const around = (t: RoofTile, draw: (left: boolean, right: boolean, side: number) => Primitive[]): Primitive[] => {
  const on = outers(t.shape);
  return on.flatMap((s) => draw(on.includes((s + 3) % 4), on.includes((s + 1) % 4), s).map((p) => turnPrim(p, s)));
};
/** Primitives higher, or moved. */
export const at = (prims: Primitive[], x: number, y: number, z: number): Primitive[] =>
  prims.map((p) => ({ ...p, pos: [(p.pos?.[0] ?? 0) + x, (p.pos?.[1] ?? 0) + y, (p.pos?.[2] ?? 0) + z] as [number, number, number] }));

/** A tip made `k` times as large and turned by `a`: half its width, along x and y together, must stay under 1 - tipAt[1] (a tile's picture is 96 px to each side). */
export const sized = (prims: Primitive[], k: number, a = 0): Primitive[] =>
  turned(prims, a).map((p) => ({ ...p, pos: p.pos!.map((v) => v * k) as [number, number, number], scale: (p.scale ?? [1, 1, 1]).map((v) => v * k) as [number, number, number] }));

/** Tiles laid in columns and courses down the slopes; `role` picks the colour from the column, the course and the side. */
export function tiles(t: RoofTile, nu: number, nk: number, role: (u: number, k: number, side: number) => string, gap = 0.012, lift = 0.022): Primitive[] {
  const out: Primitive[] = [], rise = riseOf(t.group), notch = t.shape.notches.length > 0, sides = notch ? [3, 0] : t.slopes, sign = notch ? -1 : 1;
  for (const s of sides) {
    for (let i = 0; i < nu; i++) {
      const u0 = -0.5 + i / nu + gap / 2, u1 = -0.5 + (i + 1) / nu - gap / 2, end = (a: number, over: number) => Math.abs(Math.abs(a) - 0.5) < gap ? a + Math.sign(a) * over : a;
      const a = end(u0, 0.12), b = end(u1, 0.12), win = s % 2 ? [-0.7, 0.7, a, b] : [a, b, -0.7, 0.7];
      for (let k = 0; k < nk; k++) {
        const r = role(i, k, s);
        if (!r) continue;
        for (const p of roofPatch(t, r, win, (k / nk) * rise, ((k + 1) / nk) * rise - gap * 0.6, lift - (k % 2) * 0.004) as HullPrim[]) {
          const [nx, ny] = NORMAL[s], planes = [...p.planes];
          for (const o of sides) if (o !== s) planes.push([sign * (NORMAL[o][0] - nx), sign * (NORMAL[o][1] - ny), 0, 0]);
          out.push({ ...p, planes });
        }
      }
    }
  }
  return out;
}

/** The tile from z0 to z1, its outer sides `grow` out of 0.5, its outer corner round: an upright slab that goes on next door. */
export function mass(t: RoofTile, role: string, z0: number, z1: number, grow = 0, r = PROFILE[t.group].round ?? 0.02): HullPrim[] {
  const on = outers(t.shape), planes: HullPrim["planes"] = [[0, 0, 1, z1], [0, 0, -1, -z0], ...NORMAL.map(([x, y], s): [number, number, number, number] => [x, y, 0, 0.5 + (on.includes(s) ? grow : 0)]), ...rounding(t.shape, Math.max(0.03, r + grow), grow)];
  if (!t.shape.notches.length || grow >= 0) return [{ shape: "hull", role, planes }];
  // set back at an inner corner: the two arms of the tile
  const c = t.shape.notches[0];
  return [c, (c + 1) % 4].map((s) => ({ shape: "hull", role, planes: [...planes, [NORMAL[s][0], NORMAL[s][1], 0, 0.5 + grow]] }));
}

// ---------- goods ----------

/** A crate in its battens. */
export const crate = (x: number, y: number, z: number, w: number, d: number, h: number, wood = "crateA", batten = "crateB"): Primitive[] => [
  box(wood, w, d, h, x, y, z), box(batten, w + 0.016, d + 0.016, h * 0.16, x, y, z), box(batten, w + 0.016, d + 0.016, h * 0.16, x, y, z + h * 0.86),
  ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box(batten, w * 0.15, d * 0.15, h, x + a * (w * 0.435), y + b * (d * 0.435), z))),
];
/** A barrel on its foot. */
export const cask = (x: number, y: number, z: number, r: number, h: number, wood = "caskA", hoop = "wIron"): Primitive[] => [
  { shape: "lathe", sides: 10, role: wood, pos: [x, y, z], profile: [[r * 0.8, 0], [r, h * 0.35], [r, h * 0.65], [r * 0.8, h], [0, h]] },
  ...[0.16, 0.72].map((k) => cyl(hoop, r * 0.98, h * 0.09, x, y, z + h * k, 10)),
];
/** A barrel on its side, along y: its head to the front. */
export function lying(x: number, y: number, z: number, r: number, l: number, wood = "caskA", hoop = "wIron", head = "crateA"): Primitive[] {
  const c = z + r, seg = (a: number, b: number, r0: number, r1: number, role: string) => rod([x, y - l / 2 + a * l, c], [x, y - l / 2 + b * l, c], r0, r1, role, 12);
  return [seg(0, 0.35, r * 0.82, r, wood), seg(0.35, 0.65, r, r, wood), seg(0.65, 1, r, r * 0.82, wood), seg(0.1, 0.19, r * 0.97, r * 0.98, hoop), seg(0.81, 0.9, r * 0.98, r * 0.97, hoop), seg(-0.012, 0.01, r * 0.7, r * 0.7, head), seg(0.99, 1.012, r * 0.7, r * 0.7, head)];
}
/** Bars of metal piled crosswise, `n` courses. */
export const ingots = (x: number, y: number, z: number, n: number, role: string, hi: string, k = 1): Primitive[] =>
  Array.from({ length: n }, (_, j) => j).flatMap((j) => {
    const c = Math.max(1, 3 - Math.floor(j / 2)), h = 0.075 * k;
    return Array.from({ length: c }, (_, i) => (i - (c - 1) / 2) * 0.12 * k).flatMap((d) => [box(role, 0.1 * k, 0.26 * k, h, x + d, y, z + j * h), box(hi, 0.07 * k, 0.2 * k, 0.008, x + d, y, z + (j + 1) * h - 0.004)]);
  });
/** Boards or beams lying along y, their pale ends to the front. */
export const boards = (x: number, y: number, z: number, cols: number, rows: number, w: number, h: number, len: number, roles: string[], end: string): Primitive[] =>
  Array.from({ length: cols * rows }, (_, n) => [n % cols, Math.floor(n / cols)]).flatMap(([i, j]) => {
    const px = x + (i - (cols - 1) / 2) * (w + 0.012), pz = z + j * (h + 0.01);
    return [box(roles[(i + j) % roles.length], w, len, h, px, y, pz), box(end, w * 0.8, 0.014, h * 0.8, px, y - len / 2, pz + h * 0.1)];
  });
/** A bulging sack tied at the neck, or open on what it holds. */
export const sackOf = (x: number, y: number, z: number, k: number, cloth = "jute", fill = ""): Primitive[] => [
  { shape: "lathe", sides: 9, role: cloth, pos: [x, y, z], profile: fill ? [[0.13 * k, 0], [0.17 * k, 0.1 * k], [0.155 * k, 0.26 * k], [0.15 * k, 0.3 * k]] : [[0.13 * k, 0], [0.17 * k, 0.1 * k], [0.15 * k, 0.26 * k], [0.05 * k, 0.34 * k], [0.09 * k, 0.42 * k]] },
  ...(fill ? [cyl(fill, 0.14 * k, 0.07 * k, x, y, z + 0.27 * k, 9, 0.04 * k)] : [cyl("juteB", 0.065 * k, 0.03 * k, x, y, z + 0.325 * k, 7)]),
];
/** A roll lying along y (cloth, hide, paper), its end rolled up. */
export const roll = (x: number, y: number, z: number, r: number, l: number, role: string, end: string): Primitive[] => [rod([x, y - l / 2, z + r], [x, y + l / 2, z + r], r, r, role, 9), rod([x, y - l / 2 - 0.006, z + r], [x, y + l / 2 + 0.006, z + r], r * 0.72, r * 0.72, end, 9), rod([x, y - l / 2 - 0.01, z + r], [x, y + l / 2 + 0.01, z + r], r * 0.32, r * 0.32, role, 7)];
export type { Primitive, Rng };
