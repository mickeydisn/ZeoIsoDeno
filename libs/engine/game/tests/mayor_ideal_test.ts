/** The ideal count of the mayor (mayor/ideal.ts): pure sums on the graph of the rules. */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { idealOf, sequenceOf, slackOf, type Source, sources, wantsOfStudy } from "../mayor/know/ideal.ts";
import { studyAge } from "../mayor/place/gates.ts";
import { checkRules } from "../rules.ts";
import type { BuildDef } from "../types.ts";
import { HABITS, loadHabits } from "../mayor/know/habits.ts";
import { playRules } from "../../../server/play/playRules.ts";

loadHabits(await playRules());

const { rules } = checkRules(JSON.parse(await readGameText()));

/** A saw makes a plank and one sawdust of 2 wood in a minute; paper takes 3 sawdust. */
const saw = { id: "saw", workshop: { in: [{ id: "wood", n: 2 }], out: [{ id: "plank", n: 1 }, { id: "dust", n: 1 }], seconds: 60 } } as BuildDef;
const graph: Record<string, Source> = {
  wood: { minutes: 0.5, takes: [] },
  plank: { def: saw, minutes: 1, takes: [{ id: "wood", n: 2 }] },
  dust: { def: saw, side: true, minutes: 1, takes: [{ id: "wood", n: 2 }] },
  paper: { minutes: 1, takes: [{ id: "dust", n: 3 }] },
};
const source = (item: string) => graph[item];

Deno.test("ideal: pieces, pace, people and stock down to the raw things", () => {
  const { shares, work } = idealOf([{ id: "plank", n: 30 }], { minutes: 10, source });
  const wood = shares.get("wood")!;
  assertEquals([wood.need, wood.perMin, wood.people, wood.stock], [60, 6, 3, 6 * HABITS.know.cover]);
  assertEquals([shares.get("plank")!.perMin, shares.get("plank")!.people, work], [3, 3, 60]);
});

Deno.test("ideal: a by-product that falls anyway is not made twice", () => {
  const { shares } = idealOf([{ id: "paper", n: 10 }, { id: "plank", n: 20 }], { minutes: 10, source });
  // 30 dust wanted, 20 fall beside the planks: 10 more turns of the saw
  assertEquals([shares.get("wood")!.need, shares.get("dust")!.need, shares.get("dust")!.people], [60, 30, 1]);
});

Deno.test("ideal: what is held is taken off, all along the chain", () => {
  const { shares } = idealOf([{ id: "plank", n: 30 }], { minutes: 10, source, held: (id) => id === "plank" ? 10 : id === "wood" ? 15 : 0 });
  assertEquals([shares.get("plank")!.need, shares.get("wood")!.need], [20, 25]);
});

Deno.test("ideal: every research of the game has a count, and none needs itself", () => {
  for (const u of rules!.unlocks) {
    if (u.auto || !u.cost.length) continue;
    const { shares, minutes } = idealOf(wantsOfStudy(rules!, u.id), { people: 100, source: sources(rules!, studyAge(rules!, u), u.id) });
    assert(Number.isFinite(minutes) && minutes > 0, u.id);
    for (const c of u.cost) assert(shares.get(c.id)!.need >= c.n - 1e-6, `${u.id}: ${c.id}`);
    for (const x of shares.values()) {
      assert(Number.isFinite(x.perMin) && Number.isFinite(x.people), `${u.id}: ${x.item}`);
      assertAlmostEquals(x.need / minutes, x.perMin, 1e-6);
      assert(!x.source.def || !u.effects.builds?.includes(x.source.def.id), `${u.id} waits for ${x.source.def?.id}, that it opens`);
    }
  }
});

Deno.test("sequence: a raw thing is wanted sooner than what is made of it, by each workshop on the way", () => {
  const { items, ends } = sequenceOf([{ id: "paper", n: 10, step: 0 }], { people: 10, source });
  const at = (id: string) => items.get(id)!.dues[0].at;
  assertEquals(at("paper"), ends[0]);
  assert(at("dust") < at("paper") && at("wood") < at("dust") - 2);
  assert(items.get("paper")!.lead > items.get("dust")!.lead && items.get("dust")!.lead > items.get("wood")!.lead);
});

Deno.test("sequence: the goals behind count too, and what is held serves the first ones first", () => {
  const goal = (step: number) => ({ id: "plank", n: 20, step }), held = (id: string) => id === "plank" ? 25 : 0;
  const one = sequenceOf([goal(0)], { people: 5, source, held }), two = sequenceOf([goal(0), goal(1), goal(2)], { people: 5, source, held });
  assertEquals([one.items.get("plank")!.need, two.items.get("plank")!.need], [0, 35]);
  // nothing lacks for the first goal: the first due is that of the second one
  assertEquals(two.items.get("plank")!.dues[0], { at: two.ends[1], n: 15 });
  // a slow town is late, a quick one has time left
  const plank = two.items.get("plank")!;
  assert(slackOf(plank, 0.1) < 0 && slackOf(plank, 100) > 0 && slackOf(plank, 100, 1000) < 0);
});
