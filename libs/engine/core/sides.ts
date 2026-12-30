/** Neighbour steps (dx, dy), y growing south. The name gives the order, which decides ties. */
export const NESW: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const ESWN: readonly [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const EWSN: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** The four sides in ESWN order, then the four corners. */
export const AROUND: readonly [number, number][] = [...ESWN, [1, 1], [-1, 1], [-1, -1], [1, -1]];
