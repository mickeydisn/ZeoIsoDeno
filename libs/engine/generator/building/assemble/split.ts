/**
 * The other way round: a whole building (compiled from a recipe, or an old file) taken apart into a graph, 2D kits and
 * a building config. What exists already is used again: the same graph, or a kit that draws the same pieces. Pure.
 */
import type { BuildingConfig, TileDef } from "../types.ts";
import { layerOf, stackPiece } from "./assemble.ts";
import { checkKit2d, graphOf } from "./conf.ts";
import { pieceOf, turnAsset } from "./pieces.ts";
import { ASSEMBLE_VERSION, type BuildingGraph, type BuildingKit, type BuildingLayer, type BuildingRecipe, type BuildingTile, type KitPiece, type KitRole } from "./types.ts";

export interface SplitBuilding {
  recipe: BuildingRecipe;
  /** The graph and the kits that were not there yet, by name. */
  graphs: Record<string, BuildingGraph>;
  kits: Record<string, BuildingKit>;
}

/** What a layer is for, from its name: H* houses, C* corridors, F* fences but FP (the yard), the rest yards. */
export const layerRole = (layer: string): KitRole =>
  layer.startsWith("H") ? "house" : layer.startsWith("C") ? "corridor" : layer.startsWith("F") && layer !== "FP" ? "fence" : "yard";

const J = JSON.stringify;
/** What makes two graphs the same: all but texts, phases and weights (a building has its own). */
const graphKey = (g: BuildingGraph): string => {
  const bare = (t: BuildingGraph["listFaceKey"][number]) => ({ ...t, weight: 0 });
  return J([g.startTileOptions.map(bare), g.listFaceKey.map(bare), g.faceLinks, g.edgeFactor, g.disabledFaceLinks ?? [], g.retryUnresolved ?? null, g.blockUnits ?? null, g.blockGap ?? null, g.yardStart ?? null, g.layerColor, g.edgeColor]);
};

const drawn = (t: TileDef, turn: number): KitPiece => ({
  ...(t.pick === "building" ? { pick: t.pick } : {}),
  variants: (t.variants ?? []).map((v) => ({ weight: v.weight, ...(v.name ? { name: v.name } : {}), assets: v.assets.map((a) => turnAsset(a, -turn)) })),
  ...(t.rgb ? { rgb: t.rgb } : {}),
  ...(t.rgbT ? { rgbT: t.rgbT } : {}),
});

export function splitBuilding(name: string, cfg: BuildingConfig, have: { graphs: Record<string, BuildingGraph>; kits: Record<string, BuildingKit> }): SplitBuilding {
  const out: SplitBuilding = { graphs: {}, kits: {}, recipe: null as never };
  const graph = graphOf(cfg), key = graphKey(graph);
  const free = (base: string, taken: object[]): string => {
    let n = base;
    for (let i = 2; taken.some((t) => n in t); i++) n = `${base}-${i}`;
    return n;
  };
  let graphName = Object.keys(have.graphs).find((n) => graphKey(have.graphs[n]) === key);
  if (!graphName) out.graphs[graphName = free(name.replace(/_[a-z]$/, ""), [have.graphs])] = graph;
  const base = have.graphs[graphName] ?? graph;

  const weights: Record<string, number> = {}, tiles: Record<string, BuildingTile> = {}, layers: BuildingRecipe["layers"] = {};
  const perLayer = new Map<string, { pieces: Record<string, KitPiece>; empty: Set<string> }>();
  for (const list of ["startTileOptions", "listFaceKey"] as const) {
    cfg[list].forEach((t, i) => {
      if (t.weight !== base[list][i].weight) weights[t.name!] = t.weight;
      const isDrawn = !!(t.variants?.length || t.rgb || t.rgbT), at = pieceOf(t.face), layer = layerOf(t);
      const l = perLayer.get(layer) ?? perLayer.set(layer, { pieces: {}, empty: new Set() }).get(layer)!;
      const piece = isDrawn ? drawn(t, at?.turn ?? 0) : null;
      if (!at) {
        if (piece) tiles[t.name!] = { draw: piece };
        return;
      }
      const first = !(at.id in l.pieces) && !l.empty.has(at.id);
      if (first && piece) l.pieces[at.id] = piece;
      else if (first) l.empty.add(at.id);
      // two tiles of one shape drawn differently: the second one is the building's own
      else if (piece ? J(l.pieces[at.id]) !== J(piece) : !l.empty.has(at.id)) tiles[t.name!] = { draw: isDrawn ? drawn(t, 0) : { variants: [] } };
    });
  }
  for (const [layer, { pieces: raw, empty }] of perLayer) {
    // through the check: the same pieces have the same text as the saved kits'
    const role = layerRole(layer), { pieces } = checkKit2d({ version: ASSEMBLE_VERSION, role, pieces: raw }).conf;
    const tint = cfg.layerTint?.[layer], ids = Object.keys(pieces);
    if (ids.length) {
      // a kit drawn two levels high is as high as the building says: 1 to 3 storeys, said on the 3D kit it comes from
      const fits = (k: BuildingKit, storeys: number) =>
        ids.every((id) => !!k.pieces[id] && J(checkKit2d({ version: ASSEMBLE_VERSION, role, pieces: { [id]: k.levels ? stackPiece(k.pieces[id], storeys) : k.pieces[id] } }).conf.pieces[id]) === J(pieces[id])) &&
        ![...empty].some((id) => k.pieces[id]);
      const known = Object.entries({ ...have.kits, ...out.kits }).flatMap(([n, k]) =>
        (k.levels && k.from ? [1, 2, 3] : [1]).filter((storeys) => fits(k, storeys)).map((storeys): BuildingLayer => storeys > 1 ? { kit3d: { ...k.from!, storeys } } : { kit: n })
      )[0];
      if (known) layers[layer] = known;
      else {
        const kit = free(`${role}-${name.replaceAll("_", "-")}`, [have.kits, out.kits]);
        out.kits[kit] = { version: ASSEMBLE_VERSION, role, description: "", pieces };
        layers[layer] = { kit };
      }
    }
    if (tint) layers[layer] = { ...layers[layer], tint };
  }
  out.recipe = {
    version: ASSEMBLE_VERSION,
    name: cfg.name,
    description: cfg.description ?? "",
    ...(cfg.game ? { game: true } : {}),
    graph: graphName,
    growth: { phases: cfg.phases, ...(cfg.sizes ? { sizes: cfg.sizes } : {}), ...(Object.keys(weights).length ? { weights } : {}) },
    layers,
    ...(Object.keys(tiles).length ? { tiles } : {}),
  };
  return out;
}
