/** The bill of the age (mayor/know/plan.ts) knows who may hold a trade: the home of an age that nobody lives at is asked first. */
import { assert, assertEquals } from "@std/assert";
import { playRules } from "../../../server/play/playRules.ts";
import type { Hands } from "../mayor/act/hands.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { billOf } from "../mayor/know/plan.ts";
import { newGame } from "../state.ts";
import type { Placed, Rules } from "../types.ts";

const rules = await playRules(), plain: Rules = { ...rules, settings: { ...rules.settings, ageWork: undefined } };
loadHabits(rules);

/** The bill of a town of age 6 that wants dispatches, with these homes. */
function bill(r: Rules, homes: number[], shut: string[] = []) {
  const s = { ...newGame(r, { seed: 1, start: { x: 0, y: 0 } }), age: 6, unlocks: r.unlocks.map((u) => u.id).filter((id) => !shut.includes(id)) };
  s.placed = homes.map((n, i) => ({ id: i + 1, build: `grow_home${n}`, x: 9 * i, y: 0, r: 0, cells: [{ x: 9 * i, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { done: [], grown: [{}], closed: [] } } as unknown as Placed));
  const p = {
    s, rules: r, have: () => 0, heaped: () => 0, recipe: (id: string) => r.recipes.find((x) => x.out.id === id), def: (id: string) => r.builds.find((b) => b.id === id)!,
    all: (id: string) => s.placed.filter((q) => q.build === id), quarters: { of: () => [] }, land: { source: () => null, isOutpost: () => false },
  } as unknown as Hands;
  return billOf(p, [{ id: "dispatch", n: 5 }]);
}
const home = rules.builds.find((b) => b.id === "grow_home6")!.cost, asksHome = (b: ReturnType<typeof bill>) => home.every((c) => b.asks.some((a) => a.id === c.id && a.early && a.n >= c.n));

Deno.test("mayor: dispatches ask for a home of age 6 when nobody lives in one, with its research", () => {
  const opens = rules.unlocks.find((u) => u.effects.builds?.includes("grow_home6"))!;
  const b = bill(rules, [3, 5], [opens.id]);
  assert(asksHome(b), JSON.stringify(b.asks));
  assert(b.unlocks.some((u) => u.id === opens.id));
});

Deno.test("mayor: no home is asked when one of that age stands, nor without work by age", () => {
  const added = (r: Rules, homes: number[]) => bill(r, homes).asks.filter((a) => a.early).reduce((n, a) => n + a.n, 0), price = home.reduce((n, c) => n + c.n, 0);
  // (the other trades of the line ask for the same homes in both)
  assertEquals([added(rules, [3, 5]) - added(rules, [3, 5, 6]), added(plain, [3, 5]) - added(plain, [3, 5, 6])], [price, 0]);
});
