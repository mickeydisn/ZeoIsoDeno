/** What the growth effect takes and gives (mod.ts). */
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";

/** What the building is made of: the colour of the chips, the piles and the scaffolding. */
export type GrowMaterial = "wood" | "timber" | "stone" | "brick";

export interface GrowScene {
  /** The tiles before and after (`layoutOf`). Fewer after than before, or none: a removal. Either may be empty. */
  from: readonly LayoutTile[];
  to: readonly LayoutTile[];
  /** The same seed plays the same scene. */
  seed: number;
  /** Absent: read from the pictures of the tiles. */
  material?: GrowMaterial;
  /** Fewer and softer things that move, and shorter: for who asked for less movement. */
  calm?: boolean;
}

/** One tile that changes, and when (seconds from the start). */
export interface GrowTurn {
  x: number;
  y: number;
  from?: LayoutTile;
  to?: LayoutTile;
  at: number;
  /** `rise`: built from the ground. `fall`: taken down. `swap`: one picture for another, under the dust. `lay`: open ground. */
  how: "rise" | "fall" | "swap" | "lay";
}

export interface GrowPlan {
  /** The length of the scene. */
  seconds: number;
  removal: boolean;
  material: GrowMaterial;
  seed: number;
  calm: boolean;
  /** The tiles that do not change: draw them as always, the frames do not hold them. */
  still: LayoutTile[];
  turns: GrowTurn[];
  /** The clouds and chips of the scene, drawn once: the frames only move them. */
  puffs?: GrowPuff[];
}

/** A cloud or a chip: seconds, tiles, px at zoom 1. */
export interface GrowPuff {
  look: "dust" | "chip";
  at: number;
  life: number;
  x: number;
  y: number;
  /** How far it goes, in tiles: in all for a cloud, a second for a chip. */
  vx: number;
  vy: number;
  up: number;
  rise: number;
  size: number;
  color: string;
  turn: number;
  near?: number;
}

/** The time while the pieces come and the seconds run. */
export interface GrowWait {
  /** The tiles that will come, and what stands now (to know what is beside). */
  coming: readonly { x: number; y: number; solid?: LayoutTile["solid"] }[];
  standing?: readonly { x: number; y: number }[];
  seed: number;
  material?: GrowMaterial;
  /** What was brought, 0..1 of each thing asked: one pile each. */
  piles?: readonly { material: GrowMaterial; share: number }[];
  /** The seconds of growth done, 0..1. */
  progress: number;
  calm?: boolean;
}

/** A picture of the sheets standing on a tile. */
export interface GrowPicture {
  kind: "picture";
  id: string;
  /** Asset label with its direction, as in `LayoutTile.items`. */
  key: string;
  /** The tile corner, in tiles (its item offsets added). */
  x: number;
  y: number;
  /** Px at zoom 1 above the ground. */
  up: number;
  alpha: number;
  /** The slice of its picture to draw, from its foot (0) to its top (1). Absent: all of it. */
  from?: number;
  to?: number;
  /** Squash and stretch: how tall it is drawn, about its foot (1: as it is). `drawFrame` does it for its callers. */
  tall?: number;
}

/** A small thing drawn with lines (`drawShape`), at its depth among the pictures. */
export interface GrowShape {
  kind: "shape";
  id: string;
  look: "chalk" | "stake" | "rope" | "pile" | "scaffold" | "dust" | "chip";
  /** Where it stands, in tiles, fractions allowed: its depth too (x + y, the smallest in front). */
  x: number;
  y: number;
  /** Px at zoom 1 above the ground. */
  up: number;
  alpha: number;
  /** Its size: px at zoom 1 (dust, chip), 0..1 for what fills up (pile, scaffold). */
  size: number;
  color: string;
  /** Rope: how far it goes, in tiles. Chip: its turn (radians) as dx. Scaffold: its sides, 1 right, 2 left, as dx. Pile: its look as dx. Dust: which way it is turned as dx, how far it fell to pieces (0..1) as dy. */
  dx?: number;
  dy?: number;
  /** Tiles nearer than its look says: the ring of cloud rolls over the ground before it. */
  near?: number;
}

export type GrowPiece = GrowPicture | GrowShape;

/** How a page that owns a canvas shows a frame (`drawFrame`). */
export interface GrowView {
  /** Screen px of a tile corner on the ground. */
  at: (x: number, y: number) => [number, number];
  zoom: number;
  /** Draws a sheet picture whose tile corner is at (sx, sy), already lifted; `from`, `to`: the slice of it (0..1 from its foot). */
  picture: (ctx: GrowContext, p: GrowPicture, sx: number, sy: number) => void;
}

export type GrowContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
