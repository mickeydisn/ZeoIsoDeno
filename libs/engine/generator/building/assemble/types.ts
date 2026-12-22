/**
 * The three layers of configuration of a building:
 *
 *   graph   (iso-config/generator-building-graph)  the tiles, the layers and which edges link: how it may grow
 *   kits    (iso-config/asset-building-kit: 2D pictures, iso-config/asset-voxel-building-kit: 3D shapes)
 *   building (iso-config/building-config)          a graph + a kit per layer + colours + growth steps
 *
 * `assembleBuilding` (assemble.ts) puts them together: a BuildingConfig, what the generator and the game read.
 */
import type { LayerLook, LookPalette, TileLook } from "../../../asset/voxelBuilding/types.ts";
import type { BuildingConfig, BuildingSize, Phase, TileDef, TilePick, TileVariant } from "../types.ts";

export const ASSEMBLE_VERSION = 1;

/** What a graph never says: the pictures, the colours over them and the sizes. */
export type GraphTile = Omit<TileDef, "variants" | "pick" | "rgb" | "rgbT" | "color">;

/** A graph. Its phases and weights are the usual growth: a building may have its own. */
export interface BuildingGraph extends
  Pick<BuildingConfig, "name" | "phases" | "edgeFactor" | "faceLinks" | "disabledFaceLinks" | "layerColor" | "edgeColor" | "retryUnresolved"> {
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
  /** The same kit in 3D, and its colours: the one it was drawn from, or its match. None: a 2D only kit. */
  from?: { kit: string; colors?: string };
  pieces: Record<string, KitPiece>;
}

/** The 3D side of a layer: a 3D kit, its colours (a name of the kit's `colors`) and its settings. */
export interface Layer3d extends Omit<LayerLook, "palette"> {
  colors?: string;
  palette?: LookPalette;
}

export interface BuildingLayer {
  /** The 2D kit. None: the layer is not drawn in 2D. */
  kit?: string;
  /** Colour change of the 2D pictures (`#H<hue>_S<sat>_C<contrast>_B<bright>`). */
  tint?: string;
  /** The 3D kit. None: the layer is not drawn in 3D. */
  kit3d?: Layer3d;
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
