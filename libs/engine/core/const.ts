/** Tiles per chunk side. Shared by the map and city simulators. */
export const CHUNK_SIZE = 32;

export const AXE_DIRECTION = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const;

export const AXE_DIRECTION2 = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
] as const;
