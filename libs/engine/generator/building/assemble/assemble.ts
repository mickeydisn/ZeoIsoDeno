/**
 * Puts a building together from its layers of configuration (types.ts), and says how much of it is drawn.
 * Pure: the server, the editors and the tests use the same function.
 */
import type { KitConf, LookConf } from "../../../asset/voxelBuilding/types.ts";
import { VOXEL_BUILDING_CONF_VERSION } from "../../../asset/voxelBuilding/conf.ts";
import { CONFIG_VERSION, normalizeConfig } from "../config/normalize.ts";
import type { BuildingConfig, TileDef } from "../types.ts";
import { pieceOf, turnAsset } from "./pieces.ts";
import type { BuildingGraph, BuildingKit, BuildingRecipe, KitPiece } from "./types.ts";

export interface BuildingParts {
  graphs: Record<string, BuildingGraph>;
  kits: Record<string, BuildingKit>;
  kits3d: Record<string, KitConf>;
}

/** A graph as the generator reads it: nothing drawn. `growth`: the building's own. */
export function graphConfig(id: string, graph: BuildingGraph, growth?: BuildingRecipe["growth"]): BuildingConfig {
  const g = structuredClone(graph);
  const tile = (t: BuildingGraph["listFaceKey"][number]): TileDef => ({ ...t, weight: growth?.weights?.[t.name ?? ""] ?? t.weight, color: "", variants: [] });
  const cfg: BuildingConfig = {
    id,
    name: g.name,
    description: g.description,
    version: CONFIG_VERSION,
    phases: structuredClone(growth?.phases ?? g.phases),
    growLoopCount: 0,
    endLoopMax: 0,
    edgeFactor: g.edgeFactor,
    faceLinkWeight: {},
    faceLinks: g.faceLinks,
    startTileOptions: g.startTileOptions.map(tile),
    listTileOptions: [],
    listFaceKey: g.listFaceKey.map(tile),
    layerColor: g.layerColor,
    edgeColor: g.edgeColor,
  };
  if (g.disabledFaceLinks) cfg.disabledFaceLinks = g.disabledFaceLinks;
  if (g.retryUnresolved !== undefined) cfg.retryUnresolved = g.retryUnresolved;
  return normalizeConfig(cfg);
}

/** Puts a piece of a kit on a tile turned `turn` quarter turns. */
function drawPiece(t: TileDef, p: KitPiece, turn: number): void {
  t.variants = p.variants.map((v) => ({ ...v, assets: v.assets.map((a) => turnAsset(a, turn)) }));
  if (p.pick === "building") t.pick = "building";
  if (p.rgb) t.rgb = [...p.rgb];
  if (p.rgbT) t.rgbT = [...p.rgbT];
}

/** The layer a tile takes its kit from. */
export const layerOf = (t: Pick<TileDef, "layer">): string => t.layer ?? "start";

/** The building the generator and the 2D game read, and what is missing from it. */
export function assembleBuilding(id: string, b: BuildingRecipe, parts: BuildingParts): { config: BuildingConfig | null; problems: string[] } {
  const graph = parts.graphs[b.graph], problems: string[] = [];
  if (!graph) return { config: null, problems: [`graph "${b.graph}" not found`] };
  const cfg = graphConfig(id, graph, b.growth);
  cfg.name = b.name;
  cfg.description = b.description;
  if (b.game) cfg.game = true;
  if (b.growth.sizes) cfg.sizes = structuredClone(b.growth.sizes);
  const tints: Record<string, string> = {};
  const tiles = [...cfg.startTileOptions, ...cfg.listFaceKey], layers = new Set(tiles.map(layerOf));
  for (const [name, l] of Object.entries(b.layers)) {
    if (!layers.has(name)) problems.push(`layer "${name}": not in the graph "${b.graph}"`);
    if (l.kit && !parts.kits[l.kit]) problems.push(`layer "${name}": 2D kit "${l.kit}" not found`);
    if (l.tint) tints[name] = l.tint;
  }
  if (Object.keys(tints).length) cfg.layerTint = tints;
  for (const name of Object.keys(b.tiles ?? {})) if (!tiles.some((t) => t.name === name)) problems.push(`tile "${name}": not in the graph "${b.graph}"`);
  for (const t of tiles) {
    const own = b.tiles?.[t.name ?? ""]?.draw;
    if (own) {
      drawPiece(t, own, 0);
      continue;
    }
    const at = pieceOf(t.face), p = at && parts.kits[b.layers[layerOf(t)]?.kit ?? ""]?.pieces[at.id];
    if (p) drawPiece(t, p, at.turn);
  }
  return { config: cfg, problems };
}

/** The 3D drawing of a building; null: nothing in 3D. */
export function assembleLook(id: string, b: BuildingRecipe, parts: Pick<BuildingParts, "kits3d">): { look: LookConf | null; problems: string[] } {
  const problems: string[] = [];
  const look: LookConf = { version: VOXEL_BUILDING_CONF_VERSION, building: b.variantOf ?? id, description: b.description, seed: b.seed3d ?? 1, layers: {}, tiles: {} };
  for (const [name, { kit3d }] of Object.entries(b.layers)) {
    if (!kit3d) continue;
    const { colors, palette, ...rest } = kit3d, kit = parts.kits3d[kit3d.kit];
    if (!kit) problems.push(`layer "${name}": 3D kit "${kit3d.kit}" not found`);
    const set = colors ? kit?.colors?.[colors] : undefined;
    if (kit && colors && !set) problems.push(`layer "${name}": 3D kit "${kit3d.kit}" has no colours "${colors}"`);
    look.layers[name] = { ...structuredClone(rest), ...(set || palette ? { palette: { ...set, ...palette } } : {}) };
  }
  for (const [name, t] of Object.entries(b.tiles ?? {})) if (t.look3d) look.tiles[name] = structuredClone(t.look3d);
  return { look: Object.keys(look.layers).length || Object.keys(look.tiles).length ? look : null, problems };
}

/** What a layer of a building draws: `none` when the layer is only ground (nothing drawn in 2D nor in 3D). */
export interface LayerCover {
  layer: string;
  in2d: boolean;
  in3d: boolean;
}

/** Which layers are drawn in 2D and in 3D. The building is full 3D when no layer drawn in 2D is missing in 3D. */
export function coverOf(b: BuildingRecipe, parts: BuildingParts): { layers: LayerCover[]; full3d: boolean; missing3d: string[] } {
  const graph = parts.graphs[b.graph], out: LayerCover[] = [];
  const tiles = graph ? [...graph.startTileOptions, ...graph.listFaceKey] : [];
  for (const layer of new Set(tiles.map(layerOf))) {
    const own = tiles.filter((t) => layerOf(t) === layer), l = b.layers[layer];
    const pieces = parts.kits[l?.kit ?? ""]?.pieces;
    const in2d = own.some((t) => {
      const mine = b.tiles?.[t.name ?? ""]?.draw;
      return mine ? mine.variants.length > 0 : !!pieces?.[pieceOf(t.face)?.id ?? ""]?.variants.length;
    });
    const in3d = !!parts.kits3d[l?.kit3d?.kit ?? ""] || own.some((t) => !!b.tiles?.[t.name ?? ""]?.look3d?.kit);
    if (in2d || in3d) out.push({ layer, in2d, in3d });
  }
  const missing3d = out.filter((l) => !l.in3d).map((l) => l.layer);
  return { layers: out, full3d: out.length > 0 && !missing3d.length, missing3d };
}
