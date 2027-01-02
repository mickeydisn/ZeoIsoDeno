/** Tiles put in roads the works can lay (../roads/works.ts): each tile beside the one before. Pure. */
import { keyOf, type Tile } from "../../streets/tiles.ts";
import { ESWN } from "../../../core/sides.ts";

const SIDES = ESWN;

/** The tiles in as many walks by the sides as it takes. */
export function chains(tiles: readonly Tile[]): Tile[][] {
  const left = new Set(tiles.map((t) => keyOf(t.x, t.y))), out: Tile[][] = [];
  for (const first of tiles) {
    const own: Tile[] = [];
    for (let at: Tile | null = first; at && left.delete(keyOf(at.x, at.y));) {
      own.push({ x: at.x, y: at.y });
      const { x, y }: Tile = at, way: number[] | undefined = SIDES.find(([dx, dy]) => left.has(keyOf(x + dx, y + dy)));
      at = way ? { x: x + way[0], y: y + way[1] } : null;
    }
    if (own.length) out.push(own);
  }
  return out;
}

/** Tiles near to one another, together: `most` in a group, `near` tiles apart. */
export function groups(tiles: readonly Tile[], most: number, near: number): Tile[][] {
  const left = new Map(tiles.map((t) => [keyOf(t.x, t.y), t])), out: Tile[][] = [];
  for (const first of tiles) {
    if (!left.delete(keyOf(first.x, first.y))) continue;
    const own = [first];
    for (const t of own) {
      for (let dx = -near; dx <= near; dx++) for (let dy = -near; dy <= near; dy++) {
        const k = keyOf(t.x + dx, t.y + dy), q = own.length < most && left.get(k);
        if (q) left.delete(k), own.push(q);
      }
    }
    out.push(own);
  }
  return out;
}
