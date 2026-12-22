/// <reference lib="dom" />
/**
 * Constants, types and small pure helpers shared by the layers of `ChunkWorld`.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { type Cells } from "./cells.ts";
import { PALETTE } from "./look/palette.ts";
import type { BuildingMesh } from "./buildings.ts";

/** Tiles per chunk side (two chunks of the engine's smoothing). */
export const CHUNK = 64;
/** Tiles per sample, from near to far (flyMenu's mapGridMod). */
export const MODS = [1, 2, 4, 8, 16, 32];
/** The centre area (tiles), exact, with the city and the characters. */
export const CENTRE = 192;
/**
 * Grains, from near to far: one 3D unit = `grain` tiles (flyMenu's mapGridMod,
 * past the window). Not past 16: farther, the world's shapes (a few hundred
 * tiles) are smaller than a sample and the picture becomes noise.
 */
export const GRAINS = [1, 2, 4, 8, 16];
/** Samples per side of the first overview. */
export const OVERVIEW = 128;
/** Height of one tile level, in tiles, and of the whole relief at most (at height 1). */
export const LEVEL = 0.35;
export const MAX_RELIEF = 30;
/** Farther than this from the camera, trees cast no shadow (units). */
export const SHADOW_FAR = 110;
/** Time given each frame to building meshes (ms). */
export const BUILD_BUDGET = 6;
/** Colour of the river tiles (peak type 1) in the column mode: the palette's water. */
export const RIVER = PALETTE.water.shallow;
/** Half the picture's height at one unit, for the usual lens (45 degrees). */
export const LENS = Math.tan(Math.PI / 8);
/** Weights of the average that rounds the paths. */
export const BANK_BLUR = [1, 2, 3, 4, 3, 2, 1].map((x) => x / 16);
export const PATH_BLUR = [1, 2, 3, 2, 1].map((x) => x / 9);
/** Colour of the road tiles in the column mode (the surface modes paint the cobbles in the shader). */
export const ROAD = PALETTE.road.stone;
/** Colour a road or water vertex takes when no land is around it (the shader paints over it anyway). */
export const LAND_FALLBACK = [100, 150, 62];
/** Triangles of full models allowed per sample of the "Detail" budget (300 000 -> 1.5 M triangles). */
export const FULL_TRIS = 7;
/** The same for the lighter trees of the middling distance, and how far they go (units). */
export const MID_TRIS = 5, MID_FAR = 110;

/** How a chunk's items are drawn: none, proxies (8 triangles), the full models, lighter trees between them. */
export const enum Tier {
  None = 0,
  Proxy = 1,
  Full = 2,
  Mid = 3,
}

/** Mist puffs over a chunk whose ground is mostly above the mountain level, their width (units). */
export const MIST_PUFFS = 3;
export const MIST_SIZE = 40;
/** Share of a chunk's samples over the mountain level for it to get mist. */
export const MIST_SHARE = 0.25;

/** A number from a tile, the same each time: picks the shape of a label. */
export const tileHash = (x: number, y: number) => (Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663)) >>> 0;
/** A tile with an item shows 3 to 6 of them, at random places in the tile (the same each time). */
export const COPIES_MIN = 3, COPIES_MAX = 6;
/** Average copies, for the triangle budget. */
export const COPIES_AVG = (COPIES_MIN + COPIES_MAX) / 2;
/** A second hash from a first one, to draw several numbers per tile. */
export const rehash = (h: number) => {
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
};
export const unit = (h: number) => h / 0x100000000;
/** One number per tile (the game's plants taken are kept by it). */
export const tileId = (x: number, y: number) => (x + 0x100000) * 0x200000 + (y + 0x100000);

/** A plant of the map as the game sees it: its tile, its sheet and label. */
export interface PlantRef {
  x: number;
  y: number;
  sheet: string;
  label: string;
  /** Height of the model in the world (tiles), to find it under the mouse. */
  height: number;
  /** Stands on the vertex of its tile (one per tile); the others are spread inside the cell. */
  tree: boolean;
}

/** One copy of a plant on screen: the instance of a chunk's mesh, and where it stands. */
export interface PlantInstance {
  mesh: THREE.InstancedMesh;
  i: number;
  x: number;
  z: number;
}

/** How the ground is drawn: columns, a faceted surface (low poly), or a smooth one with softened heights. */
export type GroundMode = "cubes" | "flat" | "natural";

export interface CityStats {
  roads: number;
  buildings: number;
  /** How many are real buildings (a Voxel Building look each); the others are blocks. */
  real: number;
  /** The real buildings' meshes. */
  meshes: BuildingMesh[];
  ms: number;
}

/** For what never moves: its matrix is made once, not at every frame. */
export function still(o: THREE.Object3D): void {
  o.updateMatrix();
  o.matrixAutoUpdate = false;
}

export interface Chunk {
  x: number;
  y: number;
  /** Tile at the middle, for the distance. */
  mx: number;
  my: number;
  box: THREE.Box3;
  dist: number;
  /** Mod wanted for its distance, mod of its data (0 = none), mod drawn (0 = none), mod asked (0 = none). */
  want: number;
  have: number;
  shown: number;
  loading: number;
  data: Cells | null;
  dirty: boolean;
  ground: THREE.Mesh | null;
  /** The items: one instanced mesh per shape. */
  plants: THREE.Group | null;
  /** Tier drawn, tier wanted for the triangle budget, triangles drawn. */
  tier: Tier;
  full: boolean;
  plantTris: number;
  /** The items' tier changed: only they are drawn again. */
  plantsDirty: boolean;
  /** Drawn with the lighter trees, their triangles, the data these were counted on. */
  mid: boolean;
  midEst: number;
  midOf: Chunk["data"];
  /** Triangles of the full models of `estOf` (its data at step 1). */
  est: number;
  estOf: Cells | null;
  /** Mist over a mountain chunk (see mist.ts). */
  mist: THREE.Group | null;
  /** Dropped when the world moved away; its answers are thrown away. */
  gone?: boolean;
}

export type Job =
  | { kind: "overview"; win: number }
  | { kind: "centre" }
  | { kind: "chunk"; chunk: Chunk; mod: number };

export interface Slot {
  worker: Worker;
  job: Job | null;
}

/** A box without its bottom face, never seen from above (BoxGeometry faces: +x -x +y -y +z -z). */
export function columnGeometry(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const index = Array.from(g.getIndex()!.array);
  g.setIndex([...index.slice(0, 18), ...index.slice(24)]);
  g.clearGroups();
  // the ground shader reads a mask (road, water, light, depth): none here
  g.setAttribute("aMask", new THREE.Float32BufferAttribute(new Float32Array(24 * 4), 4));
  return g;
}
