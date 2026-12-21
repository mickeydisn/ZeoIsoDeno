/**
 * A whole building in 3D: its layout grown by the building generator (the same
 * seed gives the same layout as the game and the editors), each placed cell
 * drawn with its tile type's faces, turned with the cell and moved to it. For
 * the app's 3D view, and later game-world3d.
 */
import { generateLayout, type GenerationSuccess } from "../../generator/building/generate/generator.ts";
import { withSteps } from "../../generator/building/place.ts";
import type { BuildingConfig } from "../../generator/building/types.ts";
import type { ModelConf } from "../voxelEnv/types.ts";
import { hashName } from "../voxelEnv/params.ts";
import { turnPoint } from "./edges.ts";
import { planTiles, tileFaces } from "./generate.ts";
import type { ColoredFace, KitConf, LookConf, Vec3 } from "./types.ts";

export interface PlacedTile {
  x: number;
  y: number;
  tile: string;
  r: number;
  variant: number;
}

/** The variant cell (x, y) of a tile type with `variants` looks draws: a hash, never Math.random. */
export const cellVariant = (seed: number, x: number, y: number, tile: string, variants: number): number =>
  variants <= 1 ? 0 : ((Math.imul(seed | 0, 73856093) ^ Math.imul(x, 19349663) ^ Math.imul(y, 83492791) ^ hashName(tile)) >>> 0) % variants;

/** A cell of a grown layout: its tile type and quarter turns (map tiles). */
export interface LayoutCell {
  x: number;
  y: number;
  tile: string;
  r: number;
}

/** The drawn cells of a generator result (configured, not blocked, with a tile type). */
export function layoutCells(result: GenerationSuccess): LayoutCell[] {
  const out: LayoutCell[] = [];
  for (const cell of result.cells.values()) {
    if (!cell.configured || cell.blocked || !cell.conf?.t) continue;
    out.push({ x: cell.x, y: cell.y, tile: cell.conf.t.name ?? "", r: cell.conf.r });
  }
  return out;
}

/**
 * Given cells of a building (a layout grown by the game on its own map, or by
 * `buildingFaces`), as coloured faces in map tiles (x E, y S, z up in levels).
 * `seed`: the variant of each cell; `scheme`: the colours (default the seed).
 */
export function cellsFaces(
  look: LookConf,
  building: BuildingConfig,
  kits: Record<string, KitConf>,
  layout: LayoutCell[],
  opts: { seed: number; envModels?: Record<string, ModelConf>; scheme?: number },
): { faces: ColoredFace[]; cells: PlacedTile[] } {
  const { plans } = planTiles(look, building, kits);
  const byTile = new Map(plans.map((p) => [p.tile, p]));
  const cache = new Map<string, ColoredFace[]>();
  const faces: ColoredFace[] = [];
  const cells: PlacedTile[] = [];
  const scheme = opts.scheme ?? opts.seed;
  for (const cell of layout) {
    const plan = byTile.get(cell.tile);
    if (!plan) continue;
    const v = cellVariant(opts.seed, cell.x, cell.y, plan.tile, plan.variants);
    const key = `${plan.tile}/${v}`;
    let own = cache.get(key);
    if (!own) cache.set(key, own = tileFaces(look, plan, v, opts.envModels ?? {}, scheme));
    cells.push({ x: cell.x, y: cell.y, tile: plan.tile, r: cell.r, variant: v });
    for (const f of own) {
      faces.push({ pts: f.pts.map((p) => {
        const q = turnPoint(p, cell.r);
        return [q[0] + cell.x, q[1] + cell.y, q[2]] as Vec3;
      }), color: f.color, ...(f.material && { material: f.material }) });
    }
  }
  return { faces, cells };
}

/**
 * The building grown with `seed` (`grow`: its steps in all, as a size of the
 * building; none: the config's own), as coloured faces in map tiles around the
 * start cell (0, 0). `scheme`: which colour of the look's colour lists the
 * building wears (default: the seed, so each building of the game has its own).
 */
export function buildingFaces(
  look: LookConf,
  building: BuildingConfig,
  kits: Record<string, KitConf>,
  opts: { seed: number; grow?: number; envModels?: Record<string, ModelConf>; scheme?: number },
): { ok: true; faces: ColoredFace[]; cells: PlacedTile[] } | { ok: false; error: string } {
  const cfg = opts.grow ? withSteps(building, opts.grow) : building;
  const result = generateLayout(cfg, { seed: opts.seed, isBlocked: () => false, start: { x: 0, y: 0 }, startTile: null });
  if (!result.ok) return result;
  return { ok: true, ...cellsFaces(look, building, kits, layoutCells(result), opts) };
}
