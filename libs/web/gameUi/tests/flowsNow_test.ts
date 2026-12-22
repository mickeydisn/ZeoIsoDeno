import { assert } from "@std/assert";
import { flowsNow } from "../flowsNow.ts";
import { game, rules } from "../../../engine/game/tests/helpers.ts";

Deno.test("flowsNow: one reading is shared, a new state is read again", () => {
  const s = game();
  const first = flowsNow(s, rules);
  assert(flowsNow(s, rules) === first);
  assert(flowsNow({ ...s }, rules) !== first);
});
