import { assert, assertEquals } from "@std/assert";
import { count } from "../goods/inventory.ts";
import { placeOf } from "../goals/parts.ts";
import { amountOf } from "../goods/piles.ts";
import { linkRate } from "../towns/towns.ts";
import type { GameState, Placed } from "../types.ts";
import { act, game, pass, rules, why, peopled } from "./worldFixture.ts";

const depot = (store: { id: string; n: number }[]): Placed =>
  ({ id: 1, build: "woodpile", x: 2, y: 2, r: 0, cells: [{ x: 2, y: 2 }], progress: 1, built: true, store, input: [], worker: null, supply: null });

/** A camp with towns open, goods in a reserve and ropes in the bag. */
function rich(): GameState {
  const s = game();
  peopled(s).unlocks.push("villes");
  s.placed = [depot([{ id: "wood", n: 40 }])];
  s.nextId = 2;
  s.inventory.slots = [{ id: "rope", n: 20 }, { id: "rope", n: 20 }];
  return s;
}
const found = (s: GameState) => act(s, { type: "foundTown", x: 80, y: 0, biome: "coast", name: "Port-Sel" });

Deno.test("village: trade near it, then wait; the second trade brings a newcomer", () => {
  let s = game();
  s.inventory.slots = [{ id: "wood", n: 10 }];
  const at = placeOf(s, rules, rules.neighbours![0]);
  assertEquals(why(act(s, { type: "trade", id: "fishers" }).events), "in_fog");
  s = pass(act(s, { type: "move", x: at.x, y: at.y }).state, 0.25).state;
  const one = act(s, { type: "trade", id: "fishers" });
  assertEquals(count(one.state.inventory, "salt"), 4);
  assertEquals(count(one.state.inventory, "wood"), 8);
  assertEquals(why(act(one.state, { type: "trade", id: "fishers" }).events), "village_wait");
  const two = act(pass(one.state, 241, 5).state, { type: "trade", id: "fishers" });
  assertEquals(two.state.neighbours!.fishers.trust, 2);
  assert(two.events.some((e) => e.type === "newcomers"));
});

Deno.test("second town: needs the research, produces its biome, is paid from the reserves", () => {
  assertEquals(why(found({ ...rich(), unlocks: [] }).events), "no_towns");
  const r = found(rich());
  assertEquals(r.state.towns![0].name, "Port-Sel");
  assertEquals(r.state.placed[0].store[0].n, 35); // the 5 wood of level 1
  const later = pass(r.state, 60).state;
  assertEquals(amountOf(later.towns![0].stock, "salt"), 6);
  assertEquals(amountOf(pass(later, 600, 5).state.towns![0].stock, "salt"), 20); // the cap
  assertEquals(why(act(r.state, { type: "foundTown", x: 80, y: 3, biome: "coast", name: "B" }).events), "town_near");
});

Deno.test("links: salt comes home, wood goes and the town grows", () => {
  let s = found(rich()).state;
  assertEquals(why(act(s, { type: "link", a: 0, b: 1, kind: "boat", item: "wood" }, { water: () => [] }).events), "need_water");
  const linked = act(s, { type: "link", a: 0, b: 1, kind: "porters", item: "wood", back: "salt" });
  assertEquals(count(linked.state.inventory, "rope"), 32); // 8 tens of tiles
  assertEquals(linkRate(linked.state, rules, linked.state.links![0]), 75);
  const r = pass(linked.state, 120);
  s = r.state;
  assert(r.events.some((e) => e.type === "townGrew" && e.level === 2));
  assert(amountOf(s.placed[0].store, "salt") > 0);
  assertEquals(act(s, { type: "unlink", id: 1 }).state.links, []);
  // one big tick or many small ones give the same towns
  assertEquals(pass(linked.state, 30, 30).state.towns, pass(linked.state, 30, 0.25).state.towns);
});

Deno.test("second town: its settlers leave the camp, and a camp too small cannot send any", () => {
  assertEquals(found(rich()).state.citizens.length, 4);
  const few = rich();
  few.citizens = few.citizens.slice(0, 9);
  assertEquals(why(found(few).events), "few_settlers");
});

Deno.test("delivery: the clock pushed, the goods arrive (said once), the town grows", () => {
  const linked = act(found(rich()).state, { type: "link", a: 0, b: 1, kind: "porters", item: "wood" }).state;
  assertEquals(amountOf(linked.towns![0].grows, "wood"), 0);
  const first = pass(linked, 10);
  const town = first.state.towns![0];
  assert(amountOf(town.grows, "wood") + amountOf(town.stock, "wood") > 0);
  assert(amountOf(first.state.placed[0].store, "wood") < amountOf(linked.placed[0].store, "wood"));
  assertEquals(first.events.filter((e) => e.type === "linkArrived").map((e) => e.type === "linkArrived" && [e.item, e.to]), [["wood", 1]]);
  const later = pass(first.state, 120);
  assertEquals(later.events.filter((e) => e.type === "linkArrived"), []);
  assertEquals(later.state.towns![0].level, 2);
});
