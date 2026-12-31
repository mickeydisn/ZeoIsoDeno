/** What leads the player, the same in all the games: the way it takes, one colour and one arrow a game. And the bonuses the small games teach. */
import { assert, assertEquals } from "@std/assert";
import { ACTIONS } from "../web/js/decks/types.ts";
import { GAME_SIGNS } from "../web/js/decks/signs.ts";
import { HUES } from "../web/js/feast/draw.ts";
import { MARKS } from "../web/js/haul/draw.ts";
import { glyphOf, Guide, LOOKS } from "../web/js/shared/guide.ts";
import type { Grid } from "../web/js/walk.ts";
import { tileAt } from "../web/js/beasts/field.ts";

/** Twenty by twenty, a wall in the middle with one way round it, a house to the right. */
function yard(): Grid {
  const solid = new Uint8Array(400);
  for (let y = 0; y < 17; y++) solid[y * 20 + 8] = 1;
  for (let y = 4; y < 8; y++) for (let x = 13; x < 17; x++) solid[y * 20 + x] = 1;
  return { x: 0, y: 0, w: 20, h: 20, solid, level: new Int8Array(400) } as unknown as Grid;
}

Deno.test("the arrows follow a way one can walk, round the walls, and to the foot of a house that burns", () => {
  const grid = yard(), guide = new Guide(grid, () => 0), from = { x: 4.5, y: 3.5 };
  const way = guide.wayTo(from, { x: 14.5, y: 5.5 });
  assert(way.length > 20 && way.some((p) => p.y > 16.5), "round the wall");
  assert(way.every((p) => !grid.solid[tileAt(grid, p.x, p.y)]), "through nothing");
  grid.solid.fill(1, 17 * 20, 400), grid.solid[17 * 20 + 8] = 1;
  assertEquals(new Guide(grid, () => 0).wayTo(from, { x: 14.5, y: 5.5 }), []);
  // it draws arrows far away, none once one is there, the sign always
  const cubes = (to: { x: number; y: number }) => { const g = new Guide(yard(), () => 0); g.start(), g.lead(from, { look: "fire", ...to, z: 0 }, 1), g.end(); return (g.group.children as unknown as { count: number }[]).map((m) => m.count); };
  const [far, over] = cubes({ x: 14.5, y: 5.5 }), [near, sign] = cubes({ x: 5.5, y: 3.5 });
  assert(far >= 17 * 4 && over > sign && near === 0 && sign > 30, `${far} ${over} ${near} ${sign}`);
});

Deno.test("each game has its own colour, the same in the menus, in its small game and in the great arena", () => {
  assertEquals(new Set(Object.values(LOOKS)).size, Object.keys(LOOKS).length);
  for (const a of ACTIONS) assertEquals([LOOKS[a], glyphOf(a)], [GAME_SIGNS[a].color, GAME_SIGNS[a].glyph]);
  assertEquals([MARKS.take, MARKS.put, HUES.door, HUES.square], [LOOKS.haul, LOOKS.haul, LOOKS.feast, LOOKS.feast]);
});
