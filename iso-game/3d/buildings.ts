/**
 * The mesh of one building as the 3D preview draws it (made by placeable.ts).
 * Pure (no DOM).
 */

/**
 * One real building drawn: a mesh in the page's frame (y up; x, z = map tiles),
 * its floor at y = 0 (the page lifts it to the top of `lvl`).
 */
export interface BuildingMesh {
  id: number;
  look: string;
  lvl: number;
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  /** Four numbers per vertex: its material (`materialId`), a random number of its face (0 to 1), where the face looks (its angle, how much up), for the pattern. */
  fx: Float32Array;
  index: Uint32Array;
  /** Its fires (x, height, z, size): the page draws real flames there. */
  fires: number[];
  /**
   * Parts that turn when the building works (placeable with `split`): each is a mesh of its own, its vertices counted from `pivot`
   * (page frame), turning about `axis` at `speed` radians per second.
   */
  moving?: MovingMesh[];
  /** Chimneys (placeable with `split`): x, height, z, size. The page smokes them while the building works. */
  smoke?: number[];
}

export interface MovingMesh {
  pivot: [number, number, number];
  axis: [number, number, number];
  speed: number;
  /** A glow: not turned, only hidden while the building stops. */
  lamp?: boolean;
  /** Given: the part rocks by this angle (radians) instead of going round. */
  swing?: number;
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  fx: Float32Array;
  index: Uint32Array;
}
