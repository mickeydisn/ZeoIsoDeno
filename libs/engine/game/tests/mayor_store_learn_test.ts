/** A thing that no standing storage takes: the mayor asks for the research of the block that lists it (lever/stores.ts). */
import { assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { Knowledge } from "../mayor/know/knowledge.ts";
import { store } from "../mayor/lever/stores.ts";
import { checkRules } from "../rules.ts";
import type { Act } from "../mayor/act/option.ts";

const raw = JSON.parse(await readGameText());
const AGE_WORK = { below: 2, above: 1, speed: { same: 0.15, above: -0.15, below: [-0.1, -0.2] } };

/** What `store` gives when the block for cans is still locked. `stands`: a storage of a quarter that lists cans. */
function asked(ageWork: boolean, stands = false) {
  const rules = checkRules({ ...raw, settings: { ...raw.settings, ageWork: ageWork ? AGE_WORK : undefined } }).rules!;
  loadHabits(rules);
  const age5 = rules.builds.find((b) => b.id === "grow_store5")!, kind = age5.grows!.kinds.find((x) => x.accepts?.includes("can"))!;
  const gates = [{ id: kind.unlock }], depot = { id: 1, build: "grow_store5", store: [], built: true, grow: { done: [{ kind: kind.id, n: 1 }], grown: [1] } };
  const p = {
    rules, s: { age: 6, time: 0, placed: [] }, def: (id: string) => rules.builds.find((b) => b.id === id)!, have: () => 0,
    depots: () => stands ? [depot] : [], all: () => [], roomOf: () => 0, quarters: { more: () => ({ do: "study", gates }) },
  };
  const k = { p, roomShort: () => 60, open: () => false, posts: { bands: new Map(), look() {} } } as unknown as Knowledge;
  const own = Object.assign(Object.create(Knowledge.prototype), k);
  own.unplaced = (item: string) => !p.depots().some(() => item === "can");
  return store(own, "can") as Act | null;
}

Deno.test("mayor: no storage takes the thing and its block is not known: he studies it", () => {
  assertEquals(asked(true)?.do, "study");
});

Deno.test("mayor: a storage that takes it stands, or the rules have no work by age: no research for room", () => {
  assertEquals([asked(true, true), asked(false)], [null, null]);
});
