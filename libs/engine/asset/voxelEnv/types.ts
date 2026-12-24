/**
 * Voxel Environment: the types of the static asset generator (trees, rocks,
 * plants). Pure: no DOM, no Deno. Any app (sprite sheets, game-world3d)
 * imports `generateModel` and gets an `EnvMesh`.
 *
 * Frame: x, y on the ground, in map tiles (1 = one tile); z up, in levels
 * (1 level is about 1 tile: 78 px against 90.5 px x cos 30°). The model's
 * origin is the centre of its tile, on the ground.
 */

export type Vec3 = [number, number, number];

/** A colour role of the palette (`bark`, `leaf`, `rock`, ...). */
export type ColorRole = string;

/** Where a primitive is: position, rotation (Euler radians, applied X then Y then Z), scale. */
export interface Placement {
  pos?: Vec3;
  rot?: Vec3;
  scale?: Vec3;
  /** A moving part of a model (1, 2, ...): its faces are kept apart so the page can turn them. 0 or none: fixed. */
  part?: number;
}

/** A box of size `size`, centred on x, y, its base at z = 0 (before placement). */
export interface BoxPrim extends Placement {
  shape: "box";
  size: Vec3;
  role: ColorRole;
}

/**
 * A truncated cone along +z, from z = 0 (radius r0) to z = h (radius r1),
 * with `sides` faces (r1 = 0: a cone; r1 = r0: a prism).
 */
export interface FrustumPrim extends Placement {
  shape: "frustum";
  r0: number;
  r1: number;
  h: number;
  sides: number;
  role: ColorRole;
  /** Turn of the first side, radians. */
  phase?: number;
}

/** A low-poly ball of radius 1 centred on 0 (scale it): an icosahedron, `detail` 0 (20 faces) or 1 (80). */
export interface BlobPrim extends Placement {
  shape: "blob";
  detail: number;
  role: ColorRole;
  /** Noise on the vertices, in units of the radius (0 = regular). */
  jitter?: number;
  /** Seed of the jitter. */
  seed?: number;
}

/** A convex polyhedron: the points p with n · p <= d for every plane [nx, ny, nz, d] (n need not be unit). */
export interface HullPrim extends Placement {
  shape: "hull";
  planes: [number, number, number, number][];
  role: ColorRole;
}

/**
 * A lathe along +z: rings of `sides` vertices, ring i of radius profile[i][0]
 * at height profile[i][1] (heights going up). Closed by flat caps where the
 * radius is not 0. Eggs, pine tiers, cactus columns.
 */
export interface LathePrim extends Placement {
  shape: "lathe";
  profile: [number, number][];
  sides: number;
  role: ColorRole;
  /** Turn of the first vertex, radians. */
  phase?: number;
  /** Extra turn of each ring over the one below, radians (twisted facets). */
  twist?: number;
}

export type Primitive = BoxPrim | FrustumPrim | BlobPrim | HullPrim | LathePrim;
export type PrimShape = Primitive["shape"];

/** A triangle mesh with one colour and one normal per vertex (flat faces: 3 own vertices each). */
export interface EnvMesh {
  /** x, y, z per vertex. */
  positions: Float32Array;
  normals: Float32Array;
  /** r, g, b in 0..1 per vertex. */
  colors: Float32Array;
  /** 3 vertex indices per triangle. */
  index: Uint32Array;
}

/** A parameter of a model: a value, or a range [min, max] drawn by the seed. */
export type ParamValue = number | [number, number] | string | boolean;
export interface ParamTree {
  [key: string]: ParamValue | ParamTree;
}

/** The look of the faces. */
export type EnvStyle = "lowpoly" | "rounded" | "voxel";

/** A model: a reusable recipe (iso-config/asset-voxel-env/models/<name>.json). */
export interface ModelConf {
  version: number;
  archetype: string;
  style: EnvStyle;
  description: string;
  /** Colour of each role, "#rrggbb". */
  palette: Record<ColorRole, string>;
  /** Only what differs from the archetype's defaults. */
  params: ParamTree;
}

/** A row of a sheet: one asset (its 4 directions). */
export interface SheetRow {
  label: string;
  model: string;
  seed: number;
  overrides?: ParamTree;
  /** Switched off: kept here and in the PNG, but not given to the game. */
  off?: boolean;
}

/** A sheet: the rows of one PNG (iso-config/asset-voxel-env/sheets/<Sheet>.json). */
export interface SheetConf {
  version: number;
  /** The PNG, relative to img/asset-gen. */
  out: string;
  rows: SheetRow[];
}

/** The light: hemisphere (sky above, ground below) plus a sun, as the Voxel Rigger. */
export interface EnvLight {
  sky: Vec3;
  ground: Vec3;
  skyIntensity: number;
  sun: Vec3;
  sunIntensity: number;
  /** Towards the sun, in the model frame of the NE view (need not be unit). */
  sunDir: Vec3;
}

/** How a mesh is seen. */
export interface EnvView {
  /** Quarter turns from NE (DIR_TURNS: NE 0, NW 1, SW 2, SE 3). */
  turns: number;
  /** Samples per pixel side (2: render at 2x, then average). */
  supersample: number;
  light: EnvLight;
}

/** Shading of the lowpoly style. */
export interface ShadeConf {
  /** Random light change per face, ± this fraction. */
  faceJitter: number;
  /** Darkening at the foot (fake ambient occlusion): 0 none, 1 black at z = 0. */
  heightAO: number;
}
