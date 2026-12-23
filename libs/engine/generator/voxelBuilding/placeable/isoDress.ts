/**
 * What the iso sheets draw differently from the 3D game, which keeps its models as they are: no flags, one
 * lamp post a yard instead of two or three, the thin things (walls, fences, poles) bigger and lighter,
 * windows, cornices and a door on the blank walls of the apartment blocks, lit openings on the homes that had
 * none, and a totem on the small huts of level 3. Pure.
 */
import { modelFaces } from "../../../asset/voxelEnv/stylize.ts";
import { HUTS } from "../../../game/eraLook.ts";
import { box } from "../kits/hameauOutils.ts";
import { facade } from "../kits/facade.ts";
import { paris } from "../kits/paris.ts";
import { SIZE } from "../kits/scaleTable.ts";
import type { ColoredFace, Vec3 } from "../types.ts";
import { isoViaduct } from "./isoViaduct.ts";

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

/** Toys drawn in a model, by the box that holds them (from, to), in tiles from the middle of the footprint. */
const TOYS: Record<string, [Vec3, Vec3]> = {
  // the little plane of the airfield: only its nose shows, at its true size, out of the hangar (isoSheds.ts)
  aeroport: [[-1.45, -0.95, 0], [1.45, 1.25, 1.3]],
};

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

/** Homes without a lamp of their own: their windows and doorways are lit at night. */
const NIGHT_HOMES = new Set([...HUTS, "cabane_a", "cabane_b", "immeuble"]);

/**
 * Marks as "lit" the small dark openings of a home, and the blue panes of the tower. Only the material changes:
 * the day picture is the same, the sheet gets its `lit_` row.
 */
function lightHome(faces: ColoredFace[]): ColoredFace[] {
  const all = volumes(faces);
  return faces.map((f) => {
    const [r, , b] = f.color, v = f.solid === undefined ? undefined : all.get(f.solid);
    const opening = Math.max(...f.color) < 0.1 || (r < 0.5 && b > r * 1.1 && f.material === "plain");
    return v && opening && Math.max(...size(v)) < 0.8 ? { ...f, material: "lit" } : f;
  });
}

/** The colours of the totem, from its foot to its wings. */
const TOTEM: Record<string, string> = { wood: "#8a5a32", red: "#c8362a", gold: "#eeb12f", teal: "#1f8f8a", white: "#f4ead2", dark: "#2b1c12" };

/**
 * The sign of a small hut of level 3: a tall painted totem at its front corner, seen from the four sides and by
 * far the highest thing of the hut. Empty for the other models and levels.
 */
export function hutSign(id: string, level: number, w: number, h: number): ColoredFace[] {
  if (level !== 3 || !HUTS.includes(id)) return [];
  const x = w - 0.68, y = h - 0.68;
  const head = (role: string, z: number) => [
    box(role, 0.26, 0.26, 0.27, x, y, z),
    ...[-0.065, 0.065].flatMap((e) => [box("white", 0.07, 0.02, 0.07, x + e, y + 0.135, z + 0.13), box("white", 0.02, 0.07, 0.07, x + 0.135, y + e, z + 0.13)]),
    box("dark", 0.28, 0.28, 0.035, x, y, z + 0.27),
  ];
  const shapes = [
    box("wood", 0.19, 0.19, 0.55, x, y, 0),
    ...head("teal", 0.55),
    ...head("gold", 0.855),
    ...head("red", 1.16),
    // the wings, then the crest
    box("gold", 0.62, 0.09, 0.11, x, y, 1.25, -Math.PI / 4),
    box("red", 0.14, 0.14, 0.14, x, y, 1.465, Math.PI / 4),
  ];
  return modelFaces(shapes).map((f) => ({ pts: f.pts, color: hex(TOTEM[f.role.split("^")[0]]), solid: 3e6 + (f.solid ?? 0), material: "plain" }) as ColoredFace);
}

/** `faces` of model `id` (its footprint `w` x `h` starting on tile (0, 0)) as the iso sheet draws them. */
export function isoDress(id: string, faces: ColoredFace[], w: number, h: number): ColoredFace[] {
  // drawn anew at the scale of its train (isoViaduct.ts)
  if (id === "viaduc") return isoViaduct(4);
  const gone = unwanted(id, faces), big = BIGGER[id];
  const cx = (Math.max(1, w) - 1) / 2, cy = (Math.max(1, h) - 1) / 2;
  const toy = TOYS[id];
  if (toy) {
    for (const [n, v] of volumes(faces)) {
      // the flat things under it (slabs, paint) stay
      if (v.max[2] > 0.2 && [0, 1, 2].every((k) => v.min[k] - (k < 2 ? [cx, cy][k] : 0) >= toy[0][k] && v.max[k] - (k < 2 ? [cx, cy][k] : 0) <= toy[1][k])) gone.add(n);
    }
  }
  let out = faces.filter((f) => f.solid === undefined || !gone.has(f.solid));
  if (big) {
    const [wide, tall] = big;
    out = out.map((f) => ({
      ...f,
      color: f.color.map((v) => v * Math.min(BRIGHTEN, 1 / Math.max(...f.color))) as Vec3,
      pts: f.pts.map((p) => [cx + (p[0] - cx) * wide, cy + (p[1] - cy) * wide, p[2] * tall] as Vec3),
    }));
  }
  if (NIGHT_HOMES.has(id)) out = lightHome(out);
  return [...out, ...walls(id, cx, cy)];
}
