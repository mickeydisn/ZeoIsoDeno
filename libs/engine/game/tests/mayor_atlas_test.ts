import { assertEquals } from "jsr:@std/assert";
import { explore, lacking, nearest, patches, savedAtlas, without } from "../mayor/see/atlas.ts";
import type { LandReader } from "../mayor/see/atlas_read.ts";
import type { GameState, Rules } from "../types.ts";

const rules = {
  builds: [{ id: "a", age: 1, extractor: { item: "tree" } }, { id: "b", age: 2, extractor: { item: "ore" } }],
  unlocks: [{ id: "dig", effects: { ores: ["ore"] } }],
} as unknown as Rules;

// a wood about the start, and one ore far past the first radius
const spots: [string, number, number, number][] = [["tree", 8, 8, 0], ["tree", 12, 8, 0], ["tree", 300, 0, 0], ["ore", 900, 0, 50]];
const land: LandReader = {
  items: new Set(["tree", "ore"]),
  read: (x0, y0, side, _step, add) => {
    for (const [item, x, y, n] of spots) if (x >= x0 && y >= y0 && x < x0 + side && y < y0 + side) add(item, x, y, n);
  },
};

function run<T>(g: Generator<void, T>): T {
  let step = g.next();
  while (!step.done) step = g.next();
  return step.value;
}

const at = { x: 0, y: 0 };

Deno.test("atlas: explored once, hidden ores kept with their research", () => {
  const atlas = run(explore(rules, land, at)), state = (unlocks: string[], a = atlas) => ({ unlocks, atlas: a }) as unknown as GameState;
  assertEquals(patches(state([]), "tree", at).map((p) => [p.tiles, p.x]), [[32, 8], [16, 300]]);
  assertEquals(nearest(state([]), "ore", at)?.study, "dig");
  assertEquals(nearest(state(["dig"]), "ore", at)?.study, undefined);
  assertEquals(lacking(rules, state([]), land.items, at, 200), [{ item: "ore", age: 2, d: 900, study: "dig" }]);

  assertEquals(nearest(state([], without(atlas, "tree", { x: 8, y: 8 })), "tree", at)?.x, 300);
  assertEquals(nearest(state([]), "tree", at)?.x, 8);
  assertEquals(savedAtlas(JSON.parse(JSON.stringify(atlas))).atlas, atlas);
  assertEquals(savedAtlas({ items: {} }), {});
});
