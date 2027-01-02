/** Which quarter is under the mouse: block, court, inner path, roof, street outside, tool in hand (quarterUnder.ts). */
import { assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import type { GameState, Placed, Point } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { QuarterIndex, quarterUnder } from "../web/js/play/growing/quarterUnder.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const grows = rules.builds.find((b) => b.grows)!, plain = rules.builds.find((b) => !b.grows)!;
const at = (x: number, y: number): Point => ({ x, y });
const placed = (id: number, build: string, cells: Point[], more: Partial<Placed> = {}) => ({ id, build, cells, ...more }) as Placed;

Deno.test("a quarter answers on its blocks, court, inner path, part and roof; not a street, nor to a tool", () => {
  // block, court, inner path; the part's tile; a hut beside; (9,9) is a city street
  const s = { placed: [placed(1, grows.id, [at(0, 0), at(1, 0), at(2, 0)]), placed(2, plain.id, [at(3, 0)], { part: { of: 1, kind: "k", n: 1 } }), placed(3, plain.id, [at(8, 8)])] } as GameState;
  const index = new QuarterIndex().update(s, rules);
  // a flat view: one tile each 100 px
  const under = (x: number, y: number) => at(Math.floor(x / 100), Math.floor(y / 100));
  const tiles = () => [{ x: 0, y: 0, solid: "house" as const, items: [] }];
  const ask = (x: number, y: number, tool = false) => quarterUnder(index, under, tiles, 1, x * 100 + 50, y * 100 + 50, tool)?.id ?? null;

  assertEquals([ask(0, 0), ask(1, 0), ask(2, 0), ask(3, 0)], [1, 1, 1, 1]);
  assertEquals([ask(9, 9), ask(8, 8)], [null, null]);
  assertEquals(ask(1, 0, true), null);
  // the roof of the block, 40 px above its ground, drawn over the tile behind
  assertEquals(quarterUnder(index, under, tiles, 1, 50, -10)?.tile, at(0, 0));

  const version = index.version;
  assertEquals(index.update(s, rules).version, version);
  s.placed[0].cells = [...s.placed[0].cells, at(4, 0)];
  assertEquals(index.update(s, rules).at(4, 0), 1);
  assertEquals(index.version, version + 1);
});
