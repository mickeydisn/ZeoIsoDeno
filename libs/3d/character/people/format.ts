/** The files of the people (iso-config/3d-people): written by apps/game-3d/tools/people, read by `load.ts`. */

export type Sex = "male" | "female";
/** Offset in bytes in people.bin, then number of values. */
export type Range = [number, number];

/** Scales of the whole numbers of people.bin. */
export const POSITION_ONE = 8192, NORMAL_ONE = 127, UV_ONE = 8192, QUAT_ONE = 32767;

/** One level of detail of one piece (positions in metres, standing on y = 0, facing +z). */
export interface MeshEntry {
  triangles: number;
  position: Range;
  normal: Range;
  uv: Range;
  /** Light left in each vertex (baked occlusion), one byte. */
  light: Range;
  joints: Range;
  weights: Range;
  index: Range;
}

export interface JointEntry {
  /** -1 = the root. */
  parent: number;
  position: number[];
  quaternion: number[];
  inverse: number[];
}

export interface ClipEntry {
  duration: number;
  /** Pelvis position, 3 floats a frame. */
  pelvis: Range;
  /** One a joint: 4 numbers a frame, or 4 only when it does not move. */
  tracks: Range[];
}

export interface SexEntry {
  joints: JointEntry[];
  meshes: Record<string, { material: string; lods: MeshEntry[] }>;
  clips: Record<string, ClipEntry>;
}

export interface PeopleFile {
  fps: number;
  joints: string[];
  sexes: Partial<Record<Sex, SexEntry>>;
}
