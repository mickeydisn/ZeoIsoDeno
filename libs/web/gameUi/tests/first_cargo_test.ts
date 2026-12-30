/** The goods the button "Charger un premier camp" puts in the hold. */
import { assertEquals } from "@std/assert";
import { copiedFrom, rulesOn } from "@iso-engine/game/land/planets.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { campLacks, firstCargo } from "../travel/travelData.ts";

const one = (id: string, n: number) => ({ id, n });
const whole = {
  items: [], unlocks: [], objectives: [], harvest: [], settings: { foods: ["meat"] }, planets: [{ id: "lune", map: "m" }],
  recipes: [{ id: "cell", in: [one("lens", 2), one("iron", 1)], out: one("cell", 1) }],
  builds: [
    { id: "pile", role: "depot", cost: [] }, { id: "campfire", cost: [one("wood", 3)] }, { id: "hut", cost: [one("wood", 10)] },
    { id: "quarry", planet: "lune", extractor: { item: "ore" }, cost: [one("wood", 20)] },
    { id: "oven", planet: "lune", workshop: { in: [one("ore", 2)], out: [one("lens", 1)] }, cost: [one("brick", 20)] },
    { id: "flag", planet: "lune", flag: true, cost: [one("cell", 10), one("lens", 10), one("hull", 5)] },
  ],
} as unknown as Rules;
const stock = (n: number) => ({ placed: [{ built: true, build: "pile", store: ["wood", "brick", "iron", "hull", "meat", "gold"].map((id) => one(id, n)) }] }) as unknown as GameState;

Deno.test("cargo: the first camp, what its beacon asks from home, and meals; the page holds a copy of the rules of one world", () => {
  const all = [one("wood", 53), one("brick", 20), one("iron", 10), one("hull", 5), one("meat", 20)];
  assertEquals(firstCargo(stock(99), whole, "lune"), all);
  const page = { ...rulesOn(whole) };
  copiedFrom(page, whole);
  assertEquals(firstCargo(stock(99), page, "lune"), all);
  assertEquals(firstCargo(stock(4), whole, "lune").every((x) => x.n <= 4), true, "never more than the reserves hold");
});

Deno.test("cargo: what a first camp still lacks, the fuel of the way included", () => {
  const rules = { ...whole, travel: { item: "fuel", fuel: 20, cargo: 200 } } as unknown as Rules;
  assertEquals(campLacks(stock(20), rules, "lune"), [one("wood", 33), one("fuel", 20)]);
});
