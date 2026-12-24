/**
 * Building recipes: a short description of a layout (its modules and rules), compiled into a
 * full BuildingConfig (labels, links, tiles) by compile.ts. See
 * apps/generator-building-graph/.agent/PLAN.md.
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
  /** House layers: storeys of its walls (the looks stack that many walls under the roof). */
  storeys?: number;
}

/**
 * How a tunnel network meets the houses:
 * - none: tunnel ends (`outD`) open on the yard only;
 * - door: tunnel ends only on a house door (the house's `outD`, part `door`);
 * - dock: tunnel ends only on a tunnel door of the house wall (a new tile, part `dock`, used
 *   by nothing else);
 * - both: tunnel ends on house doors or on the yard.
 */
export type TunnelConnect = "none" | "door" | "dock" | "both";

/**
 * One side of a tile kind: its layer, edge type (`out`, `outD`, `in`, `l`, `r`, `eq`, `all`,
 * "" for X) and the part of the building it belongs to (`corner`, `wall`, `door`...): the
 * rules read the part.
 */
export interface Socket {
  layer: string;
  /** The layer's kind: rules can target houses only, fences only... */
  kind: LayerKind;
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
  /** The building's start tile (startTileOptions), not a tile the generator picks. */
  start?: boolean;
}

/** True when the two sockets must never touch. Checked both ways. */
export type Rule = (a: Socket, b: Socket) => boolean;

/** Overrides of a module's tile weights, by part (`corner: 50`). */
export type PartWeights = Record<string, number>;

export type Module =
  | { kind: "ground"; layer?: string; weights?: PartWeights }
  /**
   * `rings` nested fence rings F, F2, F3... (each inside the previous). `gates`: true = a gate
   * tile (part `gate`, an `outD` side) in every ring, or the ring numbers (1 = outer) that get one.
   */
  | { kind: "fences"; rings: number; gates?: boolean | number[]; layer?: string; weights?: PartWeights }
  | { kind: "yard"; layer?: string; weights?: PartWeights }
  /**
   * A house layer. `in` a house layer = a core (taller part grown inside the other's inside);
   * `touch`: sibling house layers its outside walls may lean on (a wing). `doors`: default true,
   * false for a core.
   */
  | {
    kind: "house";
    layer?: string;
    storeys?: number;
    doors?: boolean;
    in?: string;
    touch?: string[];
    weights?: PartWeights;
  }
  /** `to`: house layers the tunnels connect to (default: every house layer of its container). */
  | { kind: "tunnel"; layer?: string; in?: string; connect?: TunnelConnect; to?: string[]; weights?: PartWeights }
  | { kind: "props"; layer?: string; in?: string; weights?: PartWeights };

export interface Recipe {
  id: string;
  name: string;
  description?: string;
  game?: boolean;
  modules: Module[];
  /**
   * Name of the tile the building starts from (the config's start tile, `<name>Start`): the
   * inside of a core, so a tower grows from its middle out. None: the generator's X X X X.
   */
  start?: string;
  /** Ids of rules.ts rules to apply. */
  rules?: string[];
  phases: Phase[];
  sizes?: BuildingSize[];
  /** Extra seeds when a building leaves unresolved cells (BuildingConfig.retryUnresolved). */
  retryUnresolved?: number;
  /** Manual edge factors, by compiled label (default 1, X 0). */
  edgeFactor?: Record<string, number>;
}
