/** Work, blocks and storages by age (`settings.ageWork`, rules/ageBands.ts): the real rules plus the setting. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { growRoom } from "../growing/room.ts";
import { roomContext } from "../quarters/room.ts";
import { checkRules } from "../rules.ts";
import { ageWorkOf, asksOf, bandOf, carriesItem, isResearchPlace, kindAge, kindAllowed, mayWork, workAge, workGift } from "../rules/ageBands.ts";
import { formatRules } from "../rules/format.ts";
import { newGame } from "../state.ts";
import type { Placed } from "../types.ts";
import { placesOf } from "../conf.ts";
import { allWays } from "../mayor/place/gates.ts";
import { game } from "./growGame.ts";

const AGE_WORK = { below: 2, above: 1, speed: { same: 0.15, above: -0.15, below: [-0.1, -0.2] } };
const raw = JSON.parse(await readGameText());
const read = (ageWork?: unknown) => {
  const text = structuredClone(raw);
  if (ageWork) text.settings.ageWork = ageWork;
  else delete text.settings.ageWork;
  return checkRules(text).rules!;
};
const rules = read(AGE_WORK), plain = read();
const def = (id: string) => rules.builds.find((b) => b.id === id)!;
const kind = (build: string, id: string) => def(build).grows!.kinds.find((k) => k.id === id)!;

Deno.test("the setting is read and written back, and absent changes nothing", () => {
  assertEquals(ageWorkOf(rules), AGE_WORK);
  assertEquals(ageWorkOf(plain), null);
  assertEquals(JSON.parse(formatRules(rules)).settings.ageWork, AGE_WORK);
  assert(mayWork(plain, 1, 7, true));
  assertEquals(workGift(plain, 5, 5), 0);
  assert(kindAllowed(plain, def("grow_craft5"), kind("grow_craft5", "smelter3")));
});

Deno.test("a quarter holds its age up to the next quarter of its family", () => {
  assertEquals(bandOf(rules, def("grow_store5")), [5, 6]);
  assertEquals(bandOf(rules, def("grow_research5")), [5, 6]);
  assertEquals(bandOf(rules, def("grow_craft5")), [5, 5]);
  assertEquals(bandOf(rules, def("grow_store7")), [7, Infinity]);
  assertEquals(bandOf(rules, def("grow_harvest1")), [1, Infinity]);
});

Deno.test("the age of a block: what it stores, where one works, else its quarter", () => {
  assertEquals(kindAge(rules, def("grow_research5"), kind("grow_research5", "lab6")), 6);
  assertEquals(kindAge(rules, def("grow_store2"), kind("grow_store2", "stock")), 1);
  assertEquals(kindAge(rules, def("grow_craft5"), kind("grow_craft5", "smelter3")), 3);
  assertEquals(kindAge(rules, def("grow_store2"), kind("grow_store2", "relay")), 2);
  assertEquals(kindAge(rules, def("grow_craft5"), { ...kind("grow_craft5", "smelter3"), age: 5 }), 5);
});

Deno.test("only the blocks of the band are ordered; homes take the old ones", () => {
  assert(!kindAllowed(rules, def("grow_craft5"), kind("grow_craft5", "smelter3")));
  assert(kindAllowed(rules, def("grow_craft5"), kind("grow_craft5", "hall5")));
  assert(kindAllowed(rules, def("grow_home5"), kind("grow_home5", "cabin2")));
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -10, y: 0 } });
  const p = { id: 1, build: "grow_craft5", x: 0, y: 0, cells: [], grow: { done: [] } } as unknown as Placed;
  const room = growRoom(def("grow_craft5").grows!, [], [], [], 30, roomContext(s, rules, p));
  assertEquals(room.kinds.find((k) => k.id === "smelter3")!.why, "age");
  assert(!room.next.includes("smelter3"));
});

Deno.test("who may work where: two ages under, one above, the same age in knowledge", () => {
  assertEquals([1, 2, 3, 4, 5, 6, 7].filter((t) => mayWork(rules, 5, t, false)), [3, 4, 5, 6]);
  assertEquals([1, 2, 3, 4, 5, 6, 7].filter((t) => mayWork(rules, 5, t, true)), [5]);
});

Deno.test("the share of speed by the gap of ages", () => {
  assertEquals([5, 6, 4, 3].map((t) => workGift(rules, 5, t)), [0.15, -0.15, -0.1, -0.2]);
});

Deno.test("the age of a trade, and the places of knowledge", () => {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -10, y: 0 } });
  const at = (id: number, build: string, part?: { of: number; kind: string }) => ({ id, build, x: 0, y: 0, cells: [], ...(part ? { part: { ...part, n: 1 } } : {}) }) as unknown as Placed;
  const quarter = at(1, "grow_research5"), lab = at(2, "study6", { of: 1, kind: "lab6" }), post = at(3, "gatherer"), relay = at(4, "relay");
  s.placed = [quarter, lab, post, relay];
  assertEquals([workAge(s, rules, lab), workAge(s, rules, post), workAge(s, rules, relay), workAge(s, rules, quarter)], [6, 1, null, null]);
  assert(isResearchPlace(s, rules, lab) && isResearchPlace(s, rules, quarter));
  assert(!isResearchPlace(s, rules, post));
});

Deno.test("carriers take the things of their band, and those a block lists", () => {
  assert(carriesItem(rules, def("grow_store1"), "wood"));
  assert(!carriesItem(rules, def("grow_store1"), "plank"));
  assert(carriesItem(rules, def("grow_store2"), "plank"));
  // listed by its stock block, though older than the quarter
  assert(carriesItem(rules, def("grow_store2"), "wood"));
  assert(carriesItem(plain, def("grow_store1"), "plank"));
});

Deno.test("asks: a block the quarter does not take counts no more, and the mayor never aims at it", () => {
  assertEquals(asksOf(rules, def("grow_research2"), kind("grow_research2", "long")), []);
  assertEquals(asksOf(plain, def("grow_research2"), kind("grow_research2", "long")), ["elder"]);
  const room = growRoom(def("grow_research2").grows!, [], [], [], 30, roomContext(newGame(rules, { seed: 1, start: { x: 0, y: 0 } }), rules, { id: 1, build: "grow_research2" } as unknown as Placed));
  assert(room.kinds.find((k) => k.id === "long")!.why !== "asks");
  assert(allWays(rules).every((w) => kindAllowed(rules, w.grow, w.kind)));
  assert(allWays(plain).some((w) => w.grow.id === "grow_research2" && w.kind.id === "elder"));
});

Deno.test("the new relays and the new first block grow as places of work", () => {
  // what the copy of the rules adds (agent-tools/mayor/games/regles-metiers)
  const text = structuredClone(raw);
  text.settings.ageWork = AGE_WORK;
  const grows = (id: string) => text.builds.find((b: { id: string }) => b.id === id).grows;
  // (`target`: the drawing it grows with, one the generator of that storage has)
  const relay = (id: string, target: string) => ({ id, target, name: "Relais de porteurs", cost: [{ id: "brick", n: 4 }], seconds: 12, gives: { work: { build: "relay", porters: 3 } } });
  grows("grow_store1").kinds.push(relay("relay", "reserve"));
  grows("grow_store7").kinds.push(relay("relay7", "robothub"));
  grows("grow_research2").first = "long";
  const of = checkRules(text).rules!;
  for (const [age, build, id, work] of [[2, "grow_store1", "relay", "relay"], [7, "grow_store7", "relay7", "relay"], [2, "grow_research2", "long", "study2"]] as const) {
    const g = game(age, of), q = g.put(build, 0, 0);
    g.finish(q);
    if (of.builds.find((b) => b.id === build)!.grows!.first !== id) g.order(q, id);
    const part = g.s.placed.find((p) => p.part?.of === q && p.part.kind === id)!;
    assertEquals([part?.build, part?.built], [work, true], `${build}.${id}`);
    assert(placesOf(of.builds.find((b) => b.id === work)!, part) > 0, `${build}.${id} has places`);
  }
});
