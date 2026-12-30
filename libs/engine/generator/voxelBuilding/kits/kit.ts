/** The interface of a building archetype: what a kit's `archetype` names. */
import type { ModelConf, Primitive } from "../../../asset/voxelEnv/types.ts";
import type { Material } from "../model/materials.ts";
import type { ParamTree, TileShape } from "../types.ts";

/** What a kit knows when it draws a tile. */
export interface KitContext {
  /** The tile's seed (its variant's). */
  seed: number;
  /** Height in levels when the look gives one (else the kit's `storeys`). */
  storeys?: number;
  /** Voxel Environment models, for the yard's `env:<model>` items. */
  envModels: Record<string, ModelConf>;
}

export interface BuildingArchetype {
  id: string;
  label: string;
  /** Every parameter with its default. A kit holds only what differs. */
  defaults: ParamTree;
  /** Every colour role with its default colour (measured on img/asset-opti/banana3). */
  palette: Record<string, string>;
  /** What its roles are made of (a kit may say otherwise). */
  materials?: Record<string, Material>;
  /** Primitives of a tile of shape `shape`. Roles "env.<model>.<role>" take the colours of that Voxel Environment model. */
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[];
}
