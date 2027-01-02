/**
 * The three layers of configuration of a building:
 *
 *   graph   (iso-config/generator-building-graph)  the tiles, the layers and which edges link: how it may grow
 *   kits    (iso-config/asset-building-kit: 2D pictures, iso-config/asset-voxel-building-kit: 3D shapes)
 *   building (iso-config/building-config)          a graph + a kit per layer + colours + growth steps
 *
 * `assembleBuilding` (assemble.ts) puts them together: a BuildingConfig, what the generator and the game read.
 */
import type { TileLook } from "../../voxelBuilding/types.ts";
import type { BuildingConfig, BuildingSize, Phase, TileDef, TilePick, TileVariant } from "../types.ts";

export const ASSEMBLE_VERSION = 1;

/** What a graph never says: the pictures, the colours over them and the sizes. */
export type GraphTile = Omit<TileDef, "variants" | "pick" | "rgb" | "rgbT" | "color">;

/** A graph. Its phases and weights are the usual growth: a building may have its own. */
export interface BuildingGraph extends
  Pick<BuildingConfig, "name" | "phases" | "edgeFactor" | "faceLinks" | "disabledFaceLinks" | "layerColor" | "edgeColor" | "retryUnresolved" | "blockUnits" | "blockGap" | "yardStart"> {
  version: number;
  description: string;
  startTileOptions: GraphTile[];
  listFaceKey: GraphTile[];
}

/** How a 2D kit draws one piece: one variant picked by weight. */
export interface KitPiece {
  /** "building": the same variant on every piece of a building. */
  pick?: TilePick;
  variants: TileVariant[];
  /** Ground colours under it. */
  rgb?: [number, number, number];
  rgbT?: [number, number, number];
}

/** What a kit is for: which layers it suits. */
export const KIT_ROLES = ["house", "hut", "fence", "corridor", "yard"] as const;
export type KitRole = typeof KIT_ROLES[number];

/** A 2D kit: a picture for each piece (assemble/pieces.ts). A piece left out is not drawn. */
export interface BuildingKit {
  version: number;
  role: KitRole;
  description: string;
  /** The 3D kit, and its colours, this one is drawn from (kit2d.ts): nobody edits it by hand. None: a 2D only kit. */
  from?: { kit: string; colors?: string };
  /** Drawn two levels high, the second one made to repeat: a building says how many levels it wants. */
  levels?: 2;
  pieces: Record<string, KitPiece>;
}

/** A 3D kit on a layer. The 2D game draws the same kit: its 2D version, in the same colours, as high. */
export interface Layer3d {
  kit: string;
  /** A name of the kit's `colors`; none: the kit's own. */
  colors?: string;
  /** Levels of the walls, for a house kit that says none. Default 1. */
  storeys?: number;
}

/** What a layer wears: a 3D kit (drawn in 2D and in 3D), or a 2D only kit. Never both. */
export interface BuildingLayer {
  kit3d?: Layer3d;
  /** A 2D only kit: the 3D game draws nothing there. */
  kit?: string;
  /** Colour change of the pictures of a 2D only kit (`#H<hue>_S<sat>_C<contrast>_B<bright>`). */
  tint?: string;
  /** Ground colours under the layer, over the kit's. */
  ground?: Pick<KitPiece, "rgb" | "rgbT">;
}

/** One tile of this building that does not follow its layer's kit. */
export interface BuildingTile {
  /** Its own pictures; an empty list of variants: nothing. */
  draw?: KitPiece;
  look3d?: TileLook;
}

export interface BuildingGrowth {
  phases: Phase[];
  sizes?: BuildingSize[];
  /** Weights of tiles, by name, where they are not the graph's. */
  weights?: Record<string, number>;
}

/** A building of the game. */
export interface BuildingRecipe {
  version: number;
  name: string;
  description: string;
  /** The game may place it. */
  game?: boolean;
  /** Another 3D look of this building: the 2D game does not list it. */
  variantOf?: string;
  graph: string;
  growth: BuildingGrowth;
  /** Seed of the 3D details. */
  seed3d?: number;
  /** By layer name of the graph ("start": start tiles with no layer). */
  layers: Record<string, BuildingLayer>;
  tiles?: Record<string, BuildingTile>;
}
