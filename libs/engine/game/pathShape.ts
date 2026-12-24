/**
 * The shape of a path tile from its neighbours, and which square blocks of paths changed: a view draws
 * (or chooses the picture of) a tile from these only. Pure.
 */

/** The neighbours, as bits of a shape: the four sides, then the four corners. */
export const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
export const CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const;

/**
 * The signature of tile (x, y), 0 to 255: bits 0 to 3 the sides joined (+x, +y, -x, -y), bits 4 to 7 the
 * corners (+x+y, -x+y, -x-y, +x-y). A corner counts only when the two sides beside it are joined, so there
 * are 47 shapes.
 */
export function pathShape(x: number, y: number, joined: (x: number, y: number) => boolean): number {
  let shape = 0;
  SIDES.forEach(([dx, dy], i) => {
    if (joined(x + dx, y + dy)) shape |= 1 << i;
  });
  CORNERS.forEach(([dx, dy], i) => {
    const beside = (1 << i) | (1 << ((i + 1) % 4));
    if ((shape & beside) === beside && joined(x + dx, y + dy)) shape |= 16 << i;
  });
  return shape;
}

/** Side of a block of path drawing, in tiles. */
export const BLOCK = 16;

/**
 * What each block shows: block key -> signature. A path tile counts for every block within two tiles,
 * since the sheet of a tile looks at its neighbours and theirs.
 */
export function blockSignatures(paths: Record<string, unknown>, bridges: Record<string, unknown> = {}): Map<string, string> {
  const out = new Map<string, string>();
  for (const k of Object.keys(paths)) {
    if (!paths[k]) continue;
    const [x, y] = k.split(",").map(Number), entry = `${k}:${paths[k]}${bridges[k] ? "~" : ""};`;
    for (let by = Math.floor((y - 2) / BLOCK); by <= Math.floor((y + 2) / BLOCK); by++) {
      for (let bx = Math.floor((x - 2) / BLOCK); bx <= Math.floor((x + 2) / BLOCK); bx++) {
        const b = `${bx},${by}`;
        out.set(b, (out.get(b) ?? "") + entry);
      }
    }
  }
  return out;
}
