import { assert, assertEquals } from "@std/assert";
import { Land } from "../mayor/place/land.ts";
import type { Hands } from "../mayor/act/hands.ts";
import type { Placed, Point } from "../types.ts";

/** A path at x = 0, a quarter at x = 11, and between them a ridge `high` levels up, open at y = 5. The game bridges each tile of the ridge. */
function town(high: number, river = false) {
  const ridge = (x: number, y: number) => x >= 4 && x <= 6 && y !== 5;
  const paths = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`0,${i - 10}`, true]));
  const s = { age: 2, paths, bridges: {}, unlocks: [], placed: [] as Placed[], nextId: 2 };
  const view = {
    growLand: () => ({ level: (x: number, y: number) => ridge(x, y) ? high : 0, water: () => false }),
    grade: (_: string, tiles: Point[]) => ({ bridges: tiles.filter((t) => ridge(t.x, t.y) && high > 2) }),
  };
  const rules = { settings: { bridgeMax: 2 }, unlocks: [], builds: [], ages: [] };
  const water = (x: number, _y: number) => river && x === 2;
  const land = new Land({ s, rules, world: { view, water }, def: () => ({}), at: () => undefined } as unknown as Hands);
  const q = { id: 1, build: "woodpile", x: 11, y: 0, cells: [{ x: 11, y: 0 }] } as unknown as Placed;
  return Object.assign(land, { linked: () => false, streets: () => new Set(Object.keys(paths)), reserved: () => new Set<string>(), camp: { x: 0, y: 0 } }).link(q, river)!;
}

Deno.test("mayor: a path goes round the slopes the game would refuse straight over them", () => {
  const flat = town(0), steep = town(9);
  assertEquals(flat.wet, 0);
  assertEquals(steep.wet, 0);
  assert(steep.tiles.length > flat.tiles.length);
  assert(steep.tiles.some((t) => t.x === 5 && t.y === 5));
});

Deno.test("mayor: the wood of a bridge is counted on the tiles the game counts", () => {
  // one tile of river, and no tile of the ridge once it goes round
  assertEquals(town(9, true).wet, 1);
});
