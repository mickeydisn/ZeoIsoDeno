/** Moving goods, without a page: how many a gesture moves, when a press is a drag, and why nothing moves. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { amountOf, FAR, gripOf, isDrag, move, SLOP } from "../../../libs/web/gameUi/windows/moveGoods.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const stack = rules.items.find((i) => i.id === "wood")!.stack;

Deno.test("a stack, all with Shift, one with the right button; under six pixels a press stays a click", () => {
  assertEquals([gripOf(false, false), gripOf(true, false), gripOf(true, true)], ["stack", "all", "one"]);
  assertEquals((["stack", "all", "one"] as const).map((g) => amountOf(rules, "wood", 35, g)), [Math.min(stack, 35), 35, 1]);
  assertEquals(amountOf(rules, "wood", 0, "one"), 0);
  assert(!isDrag({ x: 0, y: 0 }, { x: SLOP, y: 0 }) && isDrag({ x: 0, y: 0 }, { x: SLOP, y: 1 }));
});

Deno.test("a release moves what is held to a building that takes it, else says why and moves nothing", () => {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const def = rules.builds.find((b) => b.id === "woodpile")!;
  const p: Placed = { id: 7, build: def.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [{ id: "wood", n: 5 }], input: [], worker: null, supply: null };
  Object.assign(s, { placed: [p], inventory: { ...s.inventory, slots: [{ id: "wood", n: 30 }] }, player: { ...s.player, x: 0, y: 0 } });
  const sent: unknown[] = [];
  const on = { take: (...a: unknown[]) => sent.push(["take", ...a]), deposit: (...a: unknown[]) => sent.push(["deposit", ...a]) };
  assertEquals(move(s, rules, on, "bag", [7], "wood", "stack"), "");
  assertEquals(move(s, rules, on, 7, "bag", "wood", "all"), "");
  assertEquals(sent, [["deposit", 7, "wood", Math.min(stack, 30)], ["take", 7, "wood", 5]]);
  assert(move(s, rules, on, 7, [7], "wood", "one"), "from a building to a building");
  s.player = { ...s.player!, x: 500 };
  assertEquals(move(s, rules, on, "bag", [7], "wood", "stack"), FAR);
  assertEquals(sent.length, 2);
});
