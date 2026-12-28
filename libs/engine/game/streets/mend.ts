/**
 * What is put right in the streets that stand, before the city goes on from them: the doubled ends that lead nowhere
 * go, the buildings apart are joined. Pure.
 */
import { routeStreet, SQUARE, streetTiles } from "./route.ts";
import type { Terrain } from "./terrain.ts";
import { AROUND, far, keyOf, type Tile, tileOf } from "./tiles.ts";

/** A doubled end is this long at most, and has another street this near all along. */
const STUB = 14, BESIDE = 3;
/** A building farther than this from the streets is left apart (an outpost). */
const APART = 40;

const nextTo = (t: Tile): Tile[] => AROUND.map(([dx, dy]) => ({ x: t.x + dx, y: t.y + dy }));

/**
 * The dead ends, one tile wide, that run beside another street and touch no building. Only an end is taken, from its
 * tip to where it leaves the street: no way through is ever cut.
 */
export function doubledEnds(paths: ReadonlySet<string>, buildings: readonly (readonly Tile[])[]): Tile[] {
  const built = new Set(buildings.flatMap((b) => b.map((c) => keyOf(c.x, c.y)))), out: Tile[] = [];
  const near = (t: Tile) => nextTo(t).filter((q) => paths.has(keyOf(q.x, q.y)));
  for (const k of paths) {
    let t: Tile | undefined = tileOf(k);
    if (near(t).length !== 1) continue;
    const stub: Tile[] = [], own = new Set<string>();
    while (t && stub.length <= STUB && near(t).length <= 2) {
      stub.push(t), own.add(keyOf(t.x, t.y));
      t = near(t).find((q) => !own.has(keyOf(q.x, q.y)));
    }
    if (!t || stub.length > STUB || stub.some((q) => nextTo(q).some((n) => built.has(keyOf(n.x, n.y))))) continue;
    const beside = (q: Tile) => {
      for (let dx = -BESIDE; dx <= BESIDE; dx++) for (let dy = -BESIDE; dy <= BESIDE; dy++) {
        const n = keyOf(q.x + dx, q.y + dy);
        if (paths.has(n) && !own.has(n)) return true;
      }
      return false;
    };
    if (stub.every(beside)) out.push(...stub);
  }
  return out;
}

/** The short streets that bring the buildings apart to the nearest street. */
export function spurs(buildings: readonly (readonly Tile[])[], laid: ReadonlySet<string>, ground: Terrain): Tile[][] {
  const out: Tile[][] = [], tiles = [...laid].map(tileOf);
  for (const cells of buildings) {
    if (!cells.length || cells.some((c) => nextTo(c).some((q) => laid.has(keyOf(q.x, q.y))))) continue;
    const mid = { x: cells.reduce((n, c) => n + c.x, 0) / cells.length, y: cells.reduce((n, c) => n + c.y, 0) / cells.length };
    const street = tiles.filter((t) => SQUARE.every(([dx, dy]) => laid.has(keyOf(t.x + dx, t.y + dy)))).sort((a, b) => far(a, mid) - far(b, mid) || a.x - b.x || a.y - b.y)[0];
    if (!street || far(street, mid) > APART) continue;
    const own = new Set(cells.map((c) => keyOf(c.x, c.y)));
    const doors = [...cells].flatMap((c) => [-2, -1, 0, 1].flatMap((dx) => [-2, -1, 0, 1].map((dy) => ({ x: c.x + dx, y: c.y + dy })))).filter((d) => SQUARE.every(([dx, dy]) => !own.has(keyOf(d.x + dx, d.y + dy)) && ground.free(d.x + dx, d.y + dy)));
    const door = doors.sort((a, b) => far(a, street) - far(b, street) || a.x - b.x || a.y - b.y)[0];
    const line = door && routeStreet(street, door, ground, { open: (x, y) => laid.has(keyOf(x, y)) || ground.free(x, y) });
    if (line) out.push(streetTiles(line).filter((t) => !laid.has(keyOf(t.x, t.y))));
  }
  return out;
}
