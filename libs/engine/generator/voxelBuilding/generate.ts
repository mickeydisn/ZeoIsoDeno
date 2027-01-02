/**
 * A look + its building + its kits -> the tiles in 3D.
 *
 *   planTiles(look, building, kits)  each tile type that draws: its shape, kit, storeys, variants
 *   tileFaces(plan, v, ctx)          variant v of a tile type: coloured flat faces (tile frame)
 *   sliceFaces(faces, k)             the level slice k (z from k to k + 1), moved down to z = 0
 *   facesMesh(faces)                 -> EnvMesh (render it with voxelEnv's renderMesh)
 *
 * The 2D building config is read, never written.
 */
import { ARCHETYPES as ENV_ARCHETYPES } from "../../asset/voxelEnv/archetypes.ts";
import { hashName, mergeParams, pick, sub, subRng } from "../../asset/voxelEnv/params.ts";
import { facesToMesh, hexColor, MISSING_COLOR, modelFaces, splitTone, toneColor } from "../../asset/voxelEnv/stylize.ts";
import type { EnvMesh, ModelConf } from "../../asset/voxelEnv/types.ts";
import type { BuildingConfig, TileDef } from "../building/types.ts";
import { BUILDING_ARCHETYPES } from "./archetypes.ts";
import { tileShape } from "./model/edges.ts";
import { MAX_VARIANTS } from "./conf.ts";
import { envMaterial } from "./model/materials.ts";
import { autoStoreys } from "./model/storeys.ts";
import type { ColoredFace, KitConf, LookConf, LookPalette, ParamTree, TileShape, Vec3 } from "./types.ts";

/** What one tile type of a look draws. */
export interface TilePlan {
  tile: string;
  def: TileDef;
  shape: TileShape;
  kitName: string;
  kit: KitConf;
  /** Height in levels given by the look (undefined: the kit's own). */
  storeys?: number;
  variants: number;
  overrides?: ParamTree;
  /** Colours given by the look (its layer's, then the tile's), over the kit's. */
  palette?: LookPalette;
}

/** Every tile type of a building, with its layer ("start" for the start tiles). */
export function buildingTiles(cfg: Pick<BuildingConfig, "startTileOptions" | "listFaceKey">): TileDef[] {
  return [...(cfg.startTileOptions ?? []).map((t) => ({ ...t, layer: t.layer ?? "start" })), ...(cfg.listFaceKey ?? [])];
}

/** The tile types that draw something, in the building's order, and what is wrong (missing kits). */
export function planTiles(
  look: LookConf,
  building: Pick<BuildingConfig, "startTileOptions" | "listFaceKey">,
  kits: Record<string, KitConf>,
): { plans: TilePlan[]; problems: string[] } {
  const plans: TilePlan[] = [];
  const problems: string[] = [];
  const tiles = buildingTiles(building);
  for (const def of tiles) {
    const name = def.name ?? "";
    const layer = def.layer ?? "";
    const L = look.layers[layer], T = look.tiles[name];
    if (!name || T?.skip) continue;
    const kitName = T?.kit ?? L?.kit;
    if (!kitName) continue;
    const kit = kits[kitName];
    if (!kit) {
      problems.push(`${name}: kit "${kitName}" not found`);
      continue;
    }
    const want = T?.storeys ?? L?.storeys;
    const storeys = want === "auto" ? (kit.archetype === "house" ? autoStoreys(def, tiles) : undefined) : want;
    const variants = Math.max(1, Math.min(MAX_VARIANTS, T?.variants ?? L?.variants ?? 1));
    const overrides = L?.overrides || T?.overrides ? mergeParams(L?.overrides ?? {}, T?.overrides) : undefined;
    const palette = L?.palette || T?.palette ? { ...L?.palette, ...T?.palette } : undefined;
    plans.push({ tile: name, def, shape: tileShape(def.face, layer), kitName, kit, storeys, variants, overrides, palette });
  }
  for (const name of Object.keys(look.tiles)) {
    if (!tiles.some((t) => t.name === name)) problems.push(`tiles.${name}: no such tile in ${look.building}`);
  }
  return { plans, problems };
}

/** The seed of variant `v` of a tile type. */
export const tileSeed = (look: Pick<LookConf, "seed">, tile: string, v: number): number =>
  (Math.imul(look.seed | 0, 7919) + (hashName(tile) % 100000) + v * 104729) | 0;

/** The parameters a plan's kit really uses: archetype defaults, then the kit, then the look's overrides. */
export function planParams(plan: TilePlan): ParamTree {
  const arch = BUILDING_ARCHETYPES.get(plan.kit.archetype);
  if (!arch) throw new Error(`unknown archetype "${plan.kit.archetype}"`);
  return mergeParams(arch.defaults, plan.kit.params, plan.overrides);
}

/** A look colour for colour scheme `scheme`: the colour itself, or the list's entry `scheme` (modulo its length). */
export const schemeColor = (c: string | string[], scheme: number): string =>
  Array.isArray(c) ? c[((Math.trunc(scheme) % c.length) + c.length) % c.length] : c;

/**
 * The colour of a role: the look's (colour scheme `scheme`), the kit's palette,
 * its archetype's, or a Voxel Environment model's ("env.<model>.<role>").
 */
function roleColors(plan: TilePlan, envModels: Record<string, ModelConf>, scheme: number): (role: string) => Vec3 {
  const arch = BUILDING_ARCHETYPES.get(plan.kit.archetype)!;
  const palette: Record<string, string> = { ...arch.palette, ...plan.kit.palette };
  for (const [role, c] of Object.entries(plan.palette ?? {})) palette[role] = schemeColor(c, scheme);
  const cache = new Map<string, Vec3>();
  return (role) => {
    let c = cache.get(role);
    if (c) return c;
    let hex = palette[role];
    if (!hex && role.startsWith("env.")) {
      const [, model, r] = role.split(".");
      const conf = envModels[model];
      hex = conf?.palette[r] ?? ENV_ARCHETYPES.get(conf?.archetype ?? "")?.palette[r] ?? MISSING_COLOR;
    }
    // "role^-2": the colour of "role" two tone steps darker (kits shade their hollows with it)
    const [base, tone] = splitTone(role);
    if (!hex && base !== role) hex = palette[base]; // "role^0" too: a hand-set neutral tone
    cache.set(role, c = toneColor(hexColor(hex ?? MISSING_COLOR), hex && !palette[role] ? tone : 0));
    return c;
  };
}

/**
 * Variant `v` of a tile type: its flat faces, coloured (palette, a small random
 * light change per face, darker at the foot over the first level, the same on
 * every tile so neighbours match). `scheme`: which colour of the look's colour
 * lists (0: the first, the one of the sheets).
 */
export function tileFaces(
  look: Pick<LookConf, "seed">,
  plan: TilePlan,
  v: number,
  envModels: Record<string, ModelConf> = {},
  scheme = 0,
): ColoredFace[] {
  const arch = BUILDING_ARCHETYPES.get(plan.kit.archetype);
  if (!arch) return [];
  const seed = tileSeed(look, plan.tile, v);
  const params = planParams(plan);
  const prims = arch.generate(params, plan.shape, { seed, storeys: plan.storeys, envModels });
  const shade = sub(params, "shade"), srng = subRng(seed, "shade-params");
  const jitter = pick(shade.faceJitter, srng, 0.03), ao = pick(shade.heightAO, srng, 0.15);
  const color = roleColors(plan, envModels, scheme), rng = subRng(seed, "shade");
  return modelFaces(prims).map((f) => {
    const base = color(f.role);
    const z = f.pts.reduce((s, p) => s + p[2], 0) / f.pts.length;
    const k = (1 - ao * (1 - Math.max(0, Math.min(1, z)))) * (1 + jitter * (rng() * 2 - 1));
    const face: ColoredFace = { pts: f.pts, color: [base[0] * k, base[1] * k, base[2] * k] as Vec3 };
    const material = f.role.startsWith("env.") ? envMaterial(f.role) : plan.kit.materials?.[splitTone(f.role)[0]] ?? arch.materials?.[splitTone(f.role)[0]];
    if (material) face.material = material;
    if (f.part) face.part = f.part;
    face.solid = f.solid;
    return face;
  });
}

/** How far a slice reaches into the next one: no seam where they meet. */
export const SLICE_OVERLAP = 0.02;

/** A convex polygon cut to the side where `keep(p)` >= 0 of a plane given by its signed distance. */
function clip(pts: Vec3[], dist: (p: Vec3) => number): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const da = dist(a), db = dist(b);
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  }
  return out;
}

/** The top of the faces, in levels. */
export const facesTop = (faces: ColoredFace[]): number => faces.reduce((m, f) => Math.max(m, ...f.pts.map((p) => p[2])), 0);

/** How many level slices the faces need (at least 1). */
export const sliceCount = (faces: ColoredFace[]): number => Math.max(1, Math.ceil(facesTop(faces) - 1e-3));

/**
 * The level slice `k`: every face cut to z in [k, k + 1 (+ overlap, except the
 * last slice)], moved down by k levels (the game draws it at h = k). Empty when
 * nothing is in the slice.
 */
export function sliceFaces(faces: ColoredFace[], k: number, last = false): ColoredFace[] {
  const lo = k, hi = last ? Infinity : k + 1 + SLICE_OVERLAP;
  const out: ColoredFace[] = [];
  for (const f of faces) {
    // A face all above the slice's top belongs to the next slice (the overlap is only for faces crossing it).
    if (!last && Math.min(...f.pts.map((p) => p[2])) >= k + 1 - 1e-6) continue;
    let pts = clip(f.pts, (p) => p[2] - lo + 1e-9);
    if (pts.length >= 3 && hi !== Infinity) pts = clip(pts, (p) => hi - p[2]);
    if (pts.length < 3) continue;
    out.push({ pts: pts.map((p) => [p[0], p[1], p[2] - k] as Vec3), color: f.color });
  }
  return out;
}

/** Coloured faces -> a mesh (one colour and normal per face). */
export const facesMesh = (faces: ColoredFace[]): EnvMesh =>
  facesToMesh(faces.map((f) => ({ pts: f.pts, role: "" })), (_f, i) => faces[i].color);
