import { assert, assertEquals } from "jsr:@std/assert";
import { blockTiles, OUTPOST_MAX, OUTPOST_MIN, outpostLayout } from "../grow/families/outpostGraph.ts";
import { OUTPOSTS, type OutpostPeople } from "../grow/families/outpostKinds.ts";
import { outpostScene } from "../../voxelBuilding/outpostScene.ts";

const key = ([x, y]: readonly [number, number]) => `${x},${y}`;
const near = ([x, y]: readonly [number, number]): [number, number][] => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];

Deno.test("outpost mould: houses in L or T and one alone, no overlap, ways, inner corner, seeds differ, grows", () => {
  for (const people of Object.keys(OUTPOSTS) as OutpostPeople[]) {
    const layouts = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      let before: string[] = [];
      for (let size = OUTPOST_MIN; size <= OUTPOST_MAX; size++) {
        const o = outpostLayout(people, seed, size), { houses, turrets } = o, at = `${people} ${seed} ${size}`;
        assertEquals(o, outpostLayout(people, seed, size));
        assertEquals(o.blocks.length + houses.length + turrets.length, size, at);
        const things = [...o.blocks.map(blockTiles), ...houses.map((h) => h.cells), ...turrets.map((t) => [t])];
        const tiles = things.flat().map(key), ground = new Set(o.ground.map(key)), built = new Set(tiles);
        assertEquals(built.size, tiles.length);
        assert(tiles.every((t) => ground.has(t)));
        assert(o.paths.every((p) => ground.has(key(p)) && !built.has(key(p))));
        const walk = new Set([...o.paths, ...o.square.filter((t) => !built.has(key(t)))].map(key)), reached = new Set(["0,0"]);
        for (const t of reached) for (const n of near(t.split(",").map(Number) as [number, number])) if (walk.has(key(n))) reached.add(key(n));
        for (const thing of things) assert(thing.some((t) => near(t).some((n) => reached.has(key(n)))), `${at} way`);
        // the main house with a corner, one alone
        assert(houses.length >= 2 && houses[0].cells.length >= 12 && houses[1].cells.length <= 6, `${at} houses`);
        assert(o.fence.some((r) => r.corner === "inner"), at);
        // the fence is one closed line, broken at the gate only
        const ends = new Set(o.fence.map((r) => key(r.b)));
        assertEquals(o.fence.filter((r) => !ends.has(key(r.a))).length, 1, at);
        const now = [...o.blocks, ...houses, ...turrets].map((t) => JSON.stringify(t));
        assert(before.every((b) => now.includes(b)));
        before = now;
      }
      layouts.add(JSON.stringify(outpostLayout(people, seed, 10).houses.map((h) => h.cells)));
    }
    assertEquals(layouts.size, 40);
  }
});

Deno.test("outpost scene: one entry a tile, faces kept inside it, houses and fence solid, deterministic", () => {
  for (const people of Object.keys(OUTPOSTS)) {
    const { tiles } = outpostScene(people, 3, 10);
    assertEquals(tiles, outpostScene(people, 3, 10).tiles);
    assertEquals(new Set(tiles.map((t) => key([t.x, t.y]))).size, tiles.length);
    assert(tiles.every((t) => Number.isInteger(t.x) && Number.isInteger(t.y)));
    assert(tiles.every((t) => t.faces.every((f) => f.pts.every(([x, y]) => Math.abs(x) <= 0.501 && Math.abs(y) <= 0.501))));
    assert(tiles.some((t) => t.solid === "house") && tiles.some((t) => t.solid === "fence") && tiles.some((t) => t.solid === null));
  }
});
