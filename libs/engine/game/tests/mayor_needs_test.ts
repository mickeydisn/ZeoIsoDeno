import { assert, assertEquals } from "@std/assert";
import { Purse } from "../mayor/choose/purse.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { mayTake } from "../mayor/know/reserve.ts";
import { quest } from "../mayor/lever/goals.ts";
import { playRules } from "../../../server/play/playRules.ts";

loadHabits(await playRules());

Deno.test("mayor: a quest of things to make, with no workshop for them, orders it through the chain of needs", () => {
  const rules = { builds: [] }, s = { stats: { produced: {} }, placed: [] }, asked: string[] = [];
  const k = { p: { s, rules, land: { isOutpost: () => false }, def: () => ({}) } };
  const means = { act: (item: string) => (asked.push(item), { do: "wait" as const, what: "workshop" }) };
  const o = { id: "m_can", line: "minute", text: "", when: { type: "produced", item: "can", n: 15 } };
  assertEquals(quest(k as never, o as never, means), { do: "wait", what: "workshop" });
  assertEquals(asked, ["can"]);
});

Deno.test("mayor: the reserve of a line is kept from an ordinary purchase, not from homes", () => {
  const p = {
    s: { unlocks: [] },
    rules: { settings: {} },
    quarters: { owed: () => new Map() },
    lacks: (cost: { id: string; n: number }[]) => cost.reduce((n, c) => n + c.n, 0) > 100 ? "wood" : null,
    have: () => 100,
  };
  const k = { p, memory: { savings: new Map() }, coin: { pieces: new Map(), chain: new Map() } }, price = [{ id: "wood", n: 10 }], act = { do: "pay", sort: "building", cost: price };
  const purse = new Purse(k as never, [{ id: "wood", n: 95 }]);
  const lack = (topic: string) => purse.lacks(price, topic, 1, { founds: false, mine: false, vital: mayTake(k as never, { topic }, act as never, new Set()) });
  assertEquals(lack("comfort"), "wood");
  assert(lack("beds") === null);
});
