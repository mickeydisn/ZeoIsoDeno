/** The ladders of tools: the next step from hands, and nothing past the top. */
import { assert, assertEquals } from "@std/assert";
import { newGame } from "@iso-engine/game/state.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { toolSteps } from "../../../libs/web/gameUi/pictures/toolSteps.ts";

const R = checkRules(JSON.parse(await readGameText())).rules;

Deno.test("tools: a new player sees the next axe, pick, bag and cart", () => {
  const s = newGame(R), steps = toolSteps(s, R);
  assertEquals(steps.map((t) => t.id), ["axe", "pickaxe", "bag", "cart"]);
  for (const t of steps) assert(t.next, t.id);
  const first = R.items.filter((i) => i.use?.family === "axe").sort((a, b) => a.use!.tier - b.use!.tier)[0];
  assertEquals(steps[0].next!.picture, first.id);
  s.tools = R.items.filter((i) => i.use?.family === "axe").map((i) => i.id);
  assertEquals(toolSteps(s, R)[0].next, null);
});
