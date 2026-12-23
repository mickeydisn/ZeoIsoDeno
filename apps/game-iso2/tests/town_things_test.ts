/** The towns drawn: a village, a burg and a city from the state; far ones cost nothing. */
import { assert, assertEquals } from "@std/assert";
import type { GameState, Rules } from "../../../libs/engine/game/types.ts";
import type { Town } from "../../../libs/engine/game/worldTypes.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { Towns } from "../web/js/play/townThings.ts";

const rules = JSON.parse(await readGameText()) as Rules;
const town = (people: number, homes: number): Town => ({ id: 1, name: "Essai", biome: "forest", x: 0, y: 0, level: 1, stock: [], grows: [], acc: 0, people, homes });
const state = (t: Town) => ({ towns: [t], paths: {}, placed: [], time: 200, age: 5 }) as unknown as GameState;
const flat = { wet: (_x: number, y: number) => y > 20, level: () => 0, dropped: () => [] };
const me = [{ x: 0, y: 0 }];

Deno.test("a town grows from village to city: houses, streets, fences, quay, people", () => {
  let before = 0;
  for (const [people, homes] of [[20, 10], [40, 14], [80, 20]]) {
    const towns = new Towns(flat), things = towns.things(state(town(people, homes)), rules, me, 0);
    const labels = things.map((t) => (t as { label?: string }).label ?? "");
    for (const wanted of ["path_", "bld_bourgade_fence", "bld_bourgade_quay", "man_"]) assert(labels.some((l) => l.startsWith(wanted)), `${people}: no ${wanted}`);
    assert(!labels.some((l) => /drapeau|bld_.*flag/.test(l)), "no flags");
    assertEquals(new Set(things.map((t) => t.id)).size, things.length, "two things with one id");
    assert(things.length > before * 0.8 && things.length < 1500);
    before = things.length;
    assert(towns.covered(state(town(people, homes)), rules).length > 50);
    assert(towns.at(0, 0) !== null || [...Array(9).keys()].some((i) => towns.at(i - 4, 0) === 1));
    console.log(people, "people:", things.length, "things");
  }
});

Deno.test("a town far from the player and the screen costs nothing", () => {
  let asked = 0;
  const towns = new Towns({ ...flat, dropped: () => (asked++, []) });
  assertEquals(towns.things(state(town(80, 20)), rules, [{ x: 500, y: 500 }], 0), []);
  assertEquals(asked, 0);
});

Deno.test("the time of a full city", () => {
  const towns = new Towns(flat), s = state(town(80, 20));
  towns.things(s, rules, me, 0);
  const t = performance.now();
  for (let i = 0; i < 200; i++) towns.things(s, rules, me, i / 4);
  console.log(`a full city: ${((performance.now() - t) / 200).toFixed(3)} ms every quarter of a second`);
});
