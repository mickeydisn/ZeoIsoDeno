/**
 * Puts a building together from its layers of configuration (types.ts), and says how much of it is drawn.
 * Pure: the server, the editors and the tests use the same function.
 */
import type { KitConf, LookConf } from "../../voxelBuilding/types.ts";
import { VOXEL_BUILDING_CONF_VERSION } from "../../voxelBuilding/conf.ts";
import { canStack, kit2dName } from "../../voxelBuilding/model/relations.ts";
import { CONFIG_VERSION, normalizeConfig } from "../config/normalize.ts";
import type { BuildingConfig, TileDef } from "../types.ts";
import { pieceOf, turnAsset } from "./pieces.ts";
import type { BuildingGraph, BuildingKit, BuildingLayer, BuildingRecipe, KitPiece } from "./types.ts";

/** Different looks of each piece of a 3D kit, in 2D and in 3D. */
export const KIT_VARIANTS = 3;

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
  if (g.blockUnits !== undefined) cfg.blockUnits = g.blockUnits;
  if (g.blockGap !== undefined) cfg.blockGap = g.blockGap;
  if (g.yardStart) cfg.yardStart = true;
  return normalizeConfig(cfg);
}

/** Puts a piece of a kit on a tile turned `turn` quarter turns. */
function drawPiece(t: TileDef, p: KitPiece, turn: number): void {
  t.variants = p.variants.map((v) => ({ ...v, assets: v.assets.map((a) => turnAsset(a, turn)) }));
  if (p.pick === "building") t.pick = "building";
  if (p.rgb) t.rgb = [...p.rgb];
  if (p.rgbT) t.rgbT = [...p.rgbT];
}

/** A piece drawn two levels high (`levels: 2`), `n` levels high: the second level repeats, or goes. */
export function stackPiece(p: KitPiece, n: number): KitPiece {
  const up = Math.max(1, Math.round(n)) - 2;
  if (!up) return p;
  return {
    ...p,
    variants: p.variants.map((v) => ({
      ...v,
      assets: v.assets.flatMap((a) => {
        const h = a.h ?? 0;
        if (h < 1) return [a];
        return h < 2 ? Array.from({ length: up + 1 }, (_, i) => ({ ...a, h: h + i })) : [{ ...a, h: h + up }];
      }),
    })),
  };
}

/** The 2D kit a layer wears: its 2D only kit, or the 2D version of its 3D kit. */
export const flatKit = (l: BuildingLayer | undefined): string | undefined => l?.kit3d ? kit2dName(l.kit3d.kit, l.kit3d.colors) : l?.kit;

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
    const kit = flatKit(l);
    if (kit && !parts.kits[kit]) problems.push(`layer "${name}": 2D kit "${kit}" not found${l.kit3d ? " (save its 3D kit to draw it)" : ""}`);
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
    const l = b.layers[layerOf(t)], own3d = b.tiles?.[t.name ?? ""]?.look3d;
    const at = pieceOf(t.face), kit = parts.kits[flatKit(l) ?? ""], p = at && kit?.pieces[at.id];
    if (p && !own3d?.skip) drawPiece(t, kit.levels ? stackPiece(p, Number(own3d?.storeys ?? l.kit3d?.storeys ?? 1)) : p, at.turn);
    if (at && l?.ground) Object.assign(t, structuredClone(l.ground));
  }
  return { config: cfg, problems };
}

/** The 3D drawing of a building; null: nothing in 3D. */
export function assembleLook(id: string, b: BuildingRecipe, parts: Pick<BuildingParts, "kits3d">): { look: LookConf | null; problems: string[] } {
  const problems: string[] = [];
  const look: LookConf = { version: VOXEL_BUILDING_CONF_VERSION, building: b.variantOf ?? id, description: b.description, seed: b.seed3d ?? 1, layers: {}, tiles: {} };
  for (const [name, { kit3d }] of Object.entries(b.layers)) {
    if (!kit3d) continue;
    const { colors, storeys = 1 } = kit3d, kit = parts.kits3d[kit3d.kit];
    if (!kit) problems.push(`layer "${name}": 3D kit "${kit3d.kit}" not found`);
    const set = colors ? kit?.colors?.[colors] : undefined;
    if (kit && colors && !set) problems.push(`layer "${name}": 3D kit "${kit3d.kit}" has no colours "${colors}"`);
    look.layers[name] = { kit: kit3d.kit, variants: KIT_VARIANTS, ...(canStack(kit) ? { storeys } : {}), ...(set ? { palette: { ...set } } : {}) };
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
    const pieces = parts.kits[flatKit(l) ?? ""]?.pieces;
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
