/** A second town becomes a village in 20 minutes of game and sends its speciality to the camp. */
import { assert, assertEquals } from "@std/assert";
import { parse, serialize } from "../saves/save.ts";
import { townLacks, townPeople, townRank } from "../towns/townLife.ts";
import { amountOf } from "../goods/piles.ts";
import type { GameState, Placed } from "../types.ts";
import { act, game, pass, rules, peopled } from "./worldFixture.ts";

const depot: Placed = { id: 1, build: "woodpile", x: 2, y: 2, r: 0, cells: [{ x: 2, y: 2 }], progress: 1, built: true, store: [{ id: "wood", n: 40 }], input: [], worker: null, supply: null };

Deno.test("town life: founded with a cart, a village in 20 minutes, its speciality comes home by cart", () => {
  const s: GameState = peopled(game());
  s.unlocks.push("villes");
  s.placed = [structuredClone(depot)];
  s.nextId = 2;
  s.inventory.slots = [{ id: "rope", n: 20 }, { id: "rope", n: 20 }];
  let now = act(s, { type: "foundTown", x: 80, y: 0, biome: "coast", name: "Port-Sel" }).state;
  assertEquals(townRank(now.towns![0]), 0);
  now = act(now, { type: "link", a: 1, b: 0, kind: rules.links![0].id, item: "salt" }).state;
  assertEquals(now.links?.length, 1);
  const end = pass(now, 1200, 1).state, town = end.towns![0];
  assert(townRank(town) >= 2, `rank ${townRank(town)}, ${townPeople(town)} people, lacks ${townLacks(town)}`);
  const home = end.placed.reduce((n, p) => n + amountOf(p.store, "salt"), 0);
  assert(home > 0, "salt delivered");
  // without more planks it stops growing, and says so; the save keeps it
  assert(townLacks(town).includes("des planches"));
  assertEquals(parse(serialize(end)).state!.towns, end.towns);
});
