/**
 * Building recipes: a short description of a layout (its modules and rules), compiled into a
 * full BuildingConfig (labels, links, tiles) by compile.ts. See
 * apps/generator-building/.agent/PLAN.md.
 *
 * Vocabulary:
 * - layer kind: how a layer's tiles are shaped and what they touch (LayerKind);
 * - socket: one side of one tile kind (`{ layer, type, part }`), before it has a label;
 * - rule: a pair of sockets that must never touch (removes links, which splits labels).
 */
import type { BuildingSize, Phase } from "../types.ts";

/**
 * - ground: the root layer X (bare label, null edges at the map's side);
 * - ring:   a closed band (fence, yard path): corner, wall, inner corner; `in` faces its children;
 * - house:  a region with walls (`out`, `outD` door), along edges (`l`/`r`) and an inside (`eq`);
 * - network: corridors: `in` continues the network, `out`/`outD` face the container;
 * - filler: one tile of `all` edges (props) that fills its container next to the others.
 */
export type LayerKind = "ground" | "ring" | "house" | "network" | "filler";

export interface LayerSpec {
  id: string;
  kind: LayerKind;
  /** Containing layer (none for the ground). */
  parent?: string;
}

/**
 * One side of a tile kind: its layer, edge type (`out`, `outD`, `in`, `l`, `r`, `eq`, `all`,
 * "" for X) and the part of the building it belongs to (`corner`, `wall`, `door`...): the
 * rules read the part.
 */
export interface Socket {
  layer: string;
  type: string;
  part: string;
}

/** A tile kind before compilation: sides [N, E, S, W], null = open (map side). */
export interface TileKind {
  name: string;
  layer: string;
  part: string;
  sides: (Socket | null)[];
  weight: number;
  isFrise: boolean;
  empty?: boolean;
}

/** True when the two sockets must never touch. Checked both ways. */
export type Rule = (a: Socket, b: Socket) => boolean;

/** Overrides of a module's tile weights, by part (`corner: 50`). */
export type PartWeights = Record<string, number>;

export type Module =
  | { kind: "ground"; layer?: string; weights?: PartWeights }
  /** `rings` nested fence rings F, F2, F3... (each inside the previous). */
  | { kind: "fences"; rings: number; layer?: string; weights?: PartWeights }
  | { kind: "yard"; layer?: string; weights?: PartWeights }
  | { kind: "house"; layer?: string; doors?: boolean; in?: string; weights?: PartWeights }
  | { kind: "tunnel"; layer?: string; in?: string; weights?: PartWeights }
  | { kind: "props"; layer?: string; in?: string; weights?: PartWeights };

export interface Recipe {
  id: string;
  name: string;
  description?: string;
  game?: boolean;
  modules: Module[];
  /** Ids of rules.ts rules to apply. */
  rules?: string[];
  phases: Phase[];
  sizes?: BuildingSize[];
  /** Manual edge factors, by compiled label (default 1, X 0). */
  edgeFactor?: Record<string, number>;
}
