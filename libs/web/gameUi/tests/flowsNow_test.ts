import { assert, assertEquals } from "@std/assert";
import type { flows } from "@iso-engine/game/flows.ts";
import { flowsNow } from "../flowsNow.ts";
import { game, rules } from "../../../engine/game/tests/helpers.ts";

Deno.test("flowsNow: one reading is shared, a new state is read again", () => {
  const s = game();
  const first = flowsNow(s, rules);
  assert(flowsNow(s, rules) === first);
  assert(flowsNow({ ...s }, rules) !== first);
});

Deno.test("flowsNow: in a big town (a costly reading) a new state waits, a building more does not", () => {
  const s = { ...game(), seed: 999 }; // another game: the reading kept from the test above is dropped
  let reads = 0;
  const slow = () => {
    reads++;
    for (const end = performance.now() + 8; performance.now() < end;);
    return { buildings: [], items: [] } as unknown as ReturnType<typeof flows>;
  };
  flowsNow(s, rules, slow);
  flowsNow({ ...s }, rules, slow);
  assertEquals(reads, 1);
  flowsNow({ ...s, placed: [...s.placed, s.placed[0]] }, rules, slow);
  assertEquals(reads, 2);
});
