/**
 * What the iso sheets draw differently from the 3D game, which keeps its models as they are: no flags, one
 * lamp post a yard instead of two or three, the thin things (walls, fences, poles) bigger and lighter, and
 * windows, cornices and a door on the blank walls of the apartment blocks. Pure.
 */
import { modelFaces } from "../../../asset/voxelEnv/stylize.ts";
import { box } from "../kits/hameauOutils.ts";
import { facade } from "../kits/facade.ts";
import { paris } from "../kits/paris.ts";
import { SIZE } from "../kits/scaleTable.ts";
import type { ColoredFace, Vec3 } from "../types.ts";

/** Flags of the kits, by the size of their little volume (x, y, z). */
const FLAGS: Record<string, [number, number, number][]> = {
  // the banners and their poles
  grande_forge: [[0.4, 0.04, 0.55], [0.18, 0.045, 0.18], [0.08, 0.08, 1.4]],
  beffroi: [[0.3, 0.02, 0.1]],
  alchimiste: [[0.24, 0.02, 0.08]],
};

/** Thin things lost on the grass: how much wider and taller they are drawn. */
const BIGGER: Record<string, [number, number]> = {
  mur_age1: [1, 1.4], mur_age2: [1, 1.4], mur_age3: [1, 1.4], mur_age4: [1, 1.4], mur_age5: [1, 1.4],
  bourgade_fence: [1, 1.4], lampadaire: [1.3, 1.15], poteau: [1.3, 1.1],
};
/** How much brighter they are painted. The three channels grow together, so the saturation stays. */
const BRIGHTEN = 1.25;

/** The apartment blocks: storeys, and their blank walls as [from, to] (the wall's front is on the left); "door": it
 * has its windows, only the door is missing. */
type Wall = [[number, number], [number, number], "door"?];
const ENDS: Wall[] = [[[1.5, 1.24], [1.5, -1.22]], [[-1.5, -1.22], [-1.5, 1.24]], [[1.45, -1.22], [-1.45, -1.22], "door"]];
const BLOCKS: Record<string, { floors: number; walls: Wall[] }> = {
  immeuble_a: { floors: 2, walls: ENDS },
  immeuble_b: { floors: 3, walls: ENDS },
  immeuble_c: { floors: 2, walls: ENDS },
  immeuble_d: { floors: 2, walls: ENDS },
  immeuble_e: { floors: 3, walls: ENDS },
  immeuble_coin: { floors: 3, walls: [[[-1.5, -1.48], [-1.5, 1.24]], [[1.24, -1.5], [-1.48, -1.5]]] },
};

interface Volume {
  min: number[];
  max: number[];
  glow: boolean;
}

function volumes(faces: ColoredFace[]): Map<number, Volume> {
  const out = new Map<number, Volume>();
  for (const f of faces) {
    if (f.solid === undefined) continue;
    let v = out.get(f.solid);
    if (!v) out.set(f.solid, v = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], glow: false });
    v.glow ||= f.material === "lit" || f.material === "glass";
    for (const p of f.pts) for (let k = 0; k < 3; k++) v.min[k] = Math.min(v.min[k], p[k]), v.max[k] = Math.max(v.max[k], p[k]);
  }
  return out;
}

const size = (v: Volume): number[] => [0, 1, 2].map((k) => v.max[k] - v.min[k]);
const centre = (v: Volume, k: number): number => (v.min[k] + v.max[k]) / 2;

/** The volumes of the flags, and of every lamp post of a yard but the first. */
function unwanted(id: string, faces: ColoredFace[]): Set<number> {
  const all = volumes(faces), out = new Set<number>();
  for (const [n, v] of all) {
    const s = size(v);
    if (FLAGS[id]?.some((f) => f.every((x, k) => Math.abs(x - s[k]) < 0.012))) out.add(n);
  }
  // a lamp post: a small lantern glass up on a thin rod
  const near = (v: Volume, at: Volume, r: number) => [0, 1].every((k) => v.min[k] >= centre(at, k) - r && v.max[k] <= centre(at, k) + r);
  const lamps = [...all.values()].filter((g) => {
    const [x, y, z] = size(g);
    return g.glow && x < 0.17 && y < 0.17 && z < 0.17 && g.min[2] > 0.6 &&
      [...all.values()].some((v) => near(v, g, 0.11) && size(v)[2] > 0.5 && size(v)[0] < 0.12);
  });
  for (const lamp of lamps.slice(1)) {
    for (const [n, v] of all) if (near(v, lamp, 0.13) && v.max[2] <= lamp.max[2] + 0.2) out.add(n);
  }
  return out;
}

const hex = (c: string): Vec3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Vec3;

/** Windows, cornices and a door on the blank walls of a block, in the colours of its kit. */
/** (`cx`, `cy`): the middle of the footprint, where the kit's origin is. */
function walls(id: string, cx: number, cy: number): ColoredFace[] {
  const b = BLOCKS[id];
  if (!b) return [];
  const colors = paris.palette as Record<string, string | string[]>, step = SIZE.storey, ground = SIZE.shopStorey;
  const shapes = b.walls.flatMap(([from, to, only]) => {
    const dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy), turn = Math.atan2(dy, dx);
    const at = (role: string, w: number, d: number, h: number, out: number, z: number) =>
      box(role, w, d, h, (from[0] + to[0]) / 2 - (dy / len) * out, (from[1] + to[1]) / 2 + (dx / len) * out, z, turn);
    return [
      at("sill", 0.5, 0.05, SIZE.door + 0.1, 0.06, 0.02), at("shopWood", 0.38, 0.05, SIZE.door, 0.085, 0.02),
      ...(only ? [] : [
        ...facade({ a: from, b: to, ground, step, floors: b.floors, bays: 4, shutter: "sill" }),
        at("sill", len, 0.05, 0.07, 0.025, ground - 0.04), at("sill", len, 0.08, 0.07, 0.035, ground + b.floors * step - 0.07),
      ]),
    ];
  });
  return modelFaces(shapes).map((f) => {
    const role = f.role.split("^")[0], c = colors[role], color = hex((Array.isArray(c) ? c[0] : c) ?? "#d8cdb4");
    const pts = f.pts.map((p) => [p[0] + cx, p[1] + cy, p[2]] as Vec3);
    return { pts, color, solid: 2e6 + (f.solid ?? 0), material: role === "glass" ? "glass" : "plain" } as ColoredFace;
  });
}

/** `faces` of model `id` (its footprint `w` x `h` starting on tile (0, 0)) as the iso sheet draws them. */
export function isoDress(id: string, faces: ColoredFace[], w: number, h: number): ColoredFace[] {
  const gone = unwanted(id, faces), big = BIGGER[id];
  const cx = (Math.max(1, w) - 1) / 2, cy = (Math.max(1, h) - 1) / 2;
  let out = faces.filter((f) => f.solid === undefined || !gone.has(f.solid));
  if (big) {
    const [wide, tall] = big;
    out = out.map((f) => ({
      ...f,
      color: f.color.map((v) => v * Math.min(BRIGHTEN, 1 / Math.max(...f.color))) as Vec3,
      pts: f.pts.map((p) => [cx + (p[0] - cx) * wide, cy + (p[1] - cy) * wide, p[2] * tall] as Vec3),
    }));
  }
  return [...out, ...walls(id, cx, cy)];
}
