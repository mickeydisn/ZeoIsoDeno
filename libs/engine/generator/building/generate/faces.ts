import type { Face, TileDef } from "../types.ts";

/** A tile in one rotation ("conf"). `t` is null for synthetic confs. */
export interface Conf {
  t: TileDef | null;
  /** Index of the tile in its source list, or -1. */
  ti: number;
  /** Rotation, 0..3 quarter turns. */
  r: number;
  face: Face;
  weight: number;
}

/** Neighbor offsets for sides [N, E, S, W]. */
export const DIRECTIONS: readonly [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** Side facing `side` on the neighboring cell. */
export const opposite = (side: number): number => (side + 2) % 4;

export const ALL_X: Face = ["X", "X", "X", "X"];

/** Map key of a face. */
export const faceKey = (f: Face): string =>
  f.map((k) => (k === null ? "null" : k)).join("|");

/** Map key of a grid cell. */
export const cellKey = (x: number, y: number): string => `${x},${y}`;

export const parseCellKey = (key: string): [number, number] =>
  key.split(",").map(Number) as [number, number];

export const sameFace = (a: Face, b: Face): boolean =>
  a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];

/**
 * Port of confRawTile_to_confsTile: each tile in its 4 rotations.
 * Duplicates are kept, so symmetric tiles weigh more.
 */
export function expandRotations(list: TileDef[]): Conf[] {
  const out: Conf[] = [];
  list.forEach((t, ti) => {
    let f = [...t.face];
    for (let r = 0; r < 4; r++) {
      out.push({ t, ti, r, face: f, weight: t.weight });
      f = [f[3], f[0], f[1], f[2]];
    }
  });
  return out;
}
