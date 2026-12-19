/**
 * A first look for a building, guessed from its 2D drawing: each layer gets the
 * kit of the family its 2D assets belong to (walls and roofs: house, fences:
 * fence, tunnels and corridors: corridor, anything else drawn: yard). For the
 * mass creation of looks (tools/looks.ts) and the app's "New look".
 */
import type { BuildingConfig } from "../../generator/building/types.ts";
import { buildingTiles } from "./generate.ts";
import type { LayerLook, LookConf } from "./types.ts";
import { VOXEL_BUILDING_CONF_VERSION } from "./conf.ts";

export type KitRole = "house" | "fence" | "corridor" | "yard";

/** The family of a 2D asset label, or null for none of the building families. */
export function assetFamily(key: string): KitRole | null {
  if (/roof|wall/i.test(key)) return "house";
  if (/fence/i.test(key)) return "fence";
  if (/tunnel|corridor/i.test(key)) return "corridor";
  return null;
}

/** The family of each layer that draws something in 2D: the one most of its assets belong to (yard when none). */
export function layerFamilies(building: Pick<BuildingConfig, "startTileOptions" | "listFaceKey">): Record<string, KitRole> {
  const votes = new Map<string, Map<KitRole, number>>();
  for (const t of buildingTiles(building)) {
    const layer = t.layer ?? "";
    for (const v of t.variants ?? []) {
      for (const a of v.assets) {
        const fam = assetFamily(a.key) ?? "yard";
        const m = votes.get(layer) ?? new Map<KitRole, number>();
        m.set(fam, (m.get(fam) ?? 0) + 1);
        votes.set(layer, m);
      }
    }
  }
  const out: Record<string, KitRole> = {};
  for (const [layer, m] of votes) out[layer] = [...m].sort((a, b) => b[1] - a[1])[0][0];
  return out;
}

/**
 * A look of `building` (named `name` in generator-building) with the kit of
 * each family taken from `kits` (a family missing there: the layer draws nothing).
 */
export function suggestLook(
  name: string,
  building: Pick<BuildingConfig, "startTileOptions" | "listFaceKey" | "description">,
  kits: Partial<Record<KitRole, string>>,
  opts: { yardVariants?: number; seed?: number } = {},
): LookConf {
  const layers: Record<string, LayerLook> = {};
  for (const [layer, fam] of Object.entries(layerFamilies(building))) {
    const kit = kits[fam];
    if (!kit) continue;
    const l: LayerLook = { kit };
    if (fam === "house") l.storeys = "auto";
    if (fam === "yard") l.variants = opts.yardVariants ?? 4;
    layers[layer] = l;
  }
  return {
    version: VOXEL_BUILDING_CONF_VERSION,
    building: name,
    description: `3D look of ${name}`,
    seed: opts.seed ?? 1,
    layers,
    tiles: {},
  };
}
