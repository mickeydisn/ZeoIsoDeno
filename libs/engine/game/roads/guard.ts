/**
 * The ground road works never move: the tiles of the buildings, of the ways already laid (bridges with them), of a town
 * and of the water, and one tile around each, so that nothing laid is deformed or cut off and no water runs. A road may
 * go over such a tile (a building and water apart) only at the level it has. A deposit is not held: it goes up or down
 * with its ground. Pure.
 */
export interface Laid {
  built(x: number, y: number): boolean;
  way(x: number, y: number): boolean;
  water(x: number, y: number): boolean;
  /** A town's or a village's ground. */
  kept?(x: number, y: number): boolean;
}

export function guardOf({ built, way, water, kept }: Laid): (x: number, y: number) => boolean {
  return (x, y) => {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const a = x + dx, b = y + dy;
        if (built(a, b) || way(a, b) || water(a, b) || kept?.(a, b)) return true;
      }
    }
    return false;
  };
}
