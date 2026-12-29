/** The Demo Dungeon: what is packed for the page can be drawn, and one walks from the start through the gate to the middle. */
import { assert, assertEquals } from "@std/assert";
import type { DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { Arena } from "../web/js/beasts/arena.ts";
import { fieldTo, wayLeft } from "../web/js/beasts/field.ts";
import { packDungeon } from "../web/js/pack.ts";
import { type Grid, onGround, stands, walk } from "../web/js/walk.ts";

/** How many tiles one comes to from (x, y), by the middle of the tiles. */
function reached(g: Grid, x: number, y: number): Set<string> {
  const seen = new Set([`${x},${y}`]), queue = [{ x, y }];
  for (const at of queue) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const to = { x: at.x + dx, y: at.y + dy }, k = `${to.x},${to.y}`;
      if (!seen.has(k) && stands(g, at, to.x, to.y)) seen.add(k), queue.push(to);
    }
  }
  return seen;
}

Deno.test("a dungeon is whole, its arrays agree, and it is walked into from the start", () => {
  const p = packDungeon({ id: "camp", seed: 7, size: "small", relief: "gentle" }), n = p.position.length / 3;
  assertEquals([p.color.length, p.tile.length], [n * 4, n * 4]);
  assert(p.index.length > 0 && p.index.every((i) => i < n), "a corner that is not there");
  assert(p.position.every(Number.isFinite) && p.shown > 0);
  const { x, y } = p.start;
  assert(stands(p.grid, p.start, x, y), "the start is on something");
  // straight on through the gate: inside
  const inside = walk(p.grid, p.start, 0, 3);
  assert(inside.y > y + 2.9, "the gate is shut");
  const all = reached(p.grid, Math.floor(x) + 0.5, Math.floor(y) + 0.5);
  assert([...all].filter((k) => Number(k.split(",")[1]) > y + 10).length > 500, `only ${all.size} tiles`);
});

Deno.test("a larger size is a larger dungeon", () => {
  const tiles = (size: DungeonSize) => packDungeon({ id: "foundry", seed: 2, size, relief: "flat" }).grid.solid.reduce((n, s) => n + 1 - s, 0);
  assert(tiles("small") < tiles("medium"));
  assertEquals(packDungeon({ id: "foundry", seed: 2, size: "medium", relief: "steep" }).boosts.length, 12);
});

Deno.test("the ground is flat, uneven or very uneven, and one still walks to every beast", () => {
  const made = (relief: "flat" | "rough" | "steep") => packDungeon({ id: "camp", seed: 3, size: "small", relief }), high = (g: Grid) => Math.max(...g.level);
  const [flat, rough, steep] = [made("flat"), made("rough"), made("steep")];
  assertEquals(high(flat.grid), 0);
  assert(high(rough.grid) > 5 && high(steep.grid) > high(rough.grid) + 3, `${high(rough.grid)}, ${high(steep.grid)}`);
  for (const p of [flat, rough, steep]) {
    const { beasts } = new Arena(p), way = fieldTo(p.grid, p.start.x, p.start.y);
    assertEquals(beasts.filter((b) => b.role === "boss").length, 1);
    assertEquals(beasts.length, 8);
    // one court of each boost, where one comes to; no ground is left out for the relief
    assertEquals(new Set(p.boosts.map((b) => b.boost)).size, 6);
    assertEquals(p.boosts.length, 6);
    assert(p.boosts.every((b) => wayLeft(p.grid, way, b.x, b.y) < Infinity), "a boost out of reach");
    assert(beasts.every((b) => wayLeft(p.grid, way, b.x, b.y) < Infinity && Math.hypot(b.x - p.start.x, b.y - p.start.y) > 8));
  }
});

Deno.test("one slides along a wall, and does not climb two levels", () => {
  // a row of 4 tiles: ground, one step, a cliff of two; a wall over them all
  const g: Grid = { x: 0, y: 0, w: 4, h: 2, level: new Int16Array([0, 1, 3, 3, 0, 0, 0, 0]), solid: new Uint8Array([0, 0, 0, 0, 1, 1, 1, 1]) };
  const at = walk(g, { x: 0.5, y: 0.5 }, 1, 1);
  assert(at.x > 1.4 && at.y < 0.75, JSON.stringify(at));
  assert(walk(g, at, 2, 0).x < 2);
});

Deno.test("up on the screen is away from the eye", () => {
  const [x, y] = onGround(0, 1);
  assert(Math.abs(x - y) < 1e-9 && x > 0);
  assert(onGround(1, 0)[0] > 0 && onGround(1, 0)[1] < 0);
});
