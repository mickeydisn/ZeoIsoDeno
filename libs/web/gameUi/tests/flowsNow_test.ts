import { assert, assertEquals } from "@std/assert";
import type { flows } from "@iso-engine/game/goods/flows.ts";
import { flowsNow } from "../messages/flowsNow.ts";
import { game, rules } from "../../../engine/game/tests/helpers.ts";

/** A reading that takes `cost` ms on a clock of its own: a busy computer changes nothing. */
function reading(cost: number) {
  const r = { reads: 0, now: 0 };
  return Object.assign(r, {
    clock: () => r.now,
    read: () => {
      r.reads++;
      r.now += cost;
      return { buildings: [], items: [] } as unknown as ReturnType<typeof flows>;
    },
  });
}

Deno.test("flowsNow: one reading is shared, a new state is read again", () => {
  const s = game(), { read, clock } = reading(1);
  const first = flowsNow(s, rules, read, clock);
  assert(flowsNow(s, rules, read, clock) === first);
  assert(flowsNow({ ...s }, rules, read, clock) !== first);
});

Deno.test("flowsNow: in a big town (a costly reading) a new state waits, a building more does not", () => {
  const s = { ...game(), seed: 999 }, r = reading(8); // another game: the reading kept from the test above is dropped
  flowsNow(s, rules, r.read, r.clock);
  flowsNow({ ...s }, rules, r.read, r.clock);
  assertEquals(r.reads, 1);
  const more = { ...s, placed: [...s.placed, s.placed[0]] };
  flowsNow(more, rules, r.read, r.clock);
  assertEquals(r.reads, 2);
  r.now += 751; // kept long enough: read again
  flowsNow({ ...more }, rules, r.read, r.clock);
  assertEquals(r.reads, 3);
});
