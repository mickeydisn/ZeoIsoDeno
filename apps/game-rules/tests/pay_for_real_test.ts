/**
 * Belts and trains are BOUGHT on the real rules, with a normal warehouse and the normal actions: nothing is
 * free. The test fills the store with the exact bill, and only with things `reachAt` says a player can make
 * at that age; then he takes the vials, learns, lays the rails, buys stations, a loco, a wagon, straps, arms.
 *
 *   deno test -A apps/game-rules/tests/pay_for_real_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { count } from "@iso-engine/game/inventory.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import { CRAFTS } from "@iso-engine/game/sailing.ts";
import { TRAIN_AGE, TRAIN_COSTS } from "@iso-engine/game/trainActions.ts";
import type { Action, Rules, Stack } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { reachAt } from "./reach.ts";

const RESEARCH = ["tuyauterie", "chaudronnerie", "vapeur", "rail_mine", "courroies"];
const RAILS = 14, STRAPS = 6, ARMS = 2;
const row = (y: number, n: number) => Array.from({ length: n }, (_, x) => ({ x: x + 2, y }));

/** Everything the purchases ask for, added up by item. */
function bill(rules: Rules): Stack[] {
  const all = new Map<string, number>();
  const add = (list: Stack[], times = 1) => list.forEach((x) => all.set(x.id, (all.get(x.id) ?? 0) + x.n * times));
  for (const id of RESEARCH) add(rules.unlocks.find((u) => u.id === id)!.cost);
  const { rail, strap } = rules.settings.pathKinds;
  add([{ id: rail.item!, n: rail.n! }], RAILS);
  add([{ id: strap.item!, n: strap.n! }], STRAPS);
  add(TRAIN_COSTS.station, 2);
  add(TRAIN_COSTS.loco);
  add(TRAIN_COSTS.wagon);
  add(rules.builds.find((b) => b.id === "beltarm")!.cost, ARMS);
  return [...all].map(([id, n]) => ({ id, n }));
}

Deno.test("real purchases: a camp pays research, rails, stations, loco, wagon, straps and arms from its store", async () => {
  const { rules: real, problems } = checkRules(JSON.parse(await readGameText()));
  assertEquals(problems, []);
  // trains belong to the transport between towns, set aside by a setting
  const rules = { ...real, settings: { ...real.settings, townTransport: true } };
  const shopping = bill(rules), reach = reachAt(rules, TRAIN_AGE);
  for (const x of shopping) assert(reach.items.has(x.id), `${x.id} cannot be had at age ${TRAIN_AGE}`);
  for (const id of RESEARCH) assert(reach.unlocks.has(id), `research ${id} is out of reach`);
  console.log("bill:", shopping.map((x) => `${x.n} ${x.id} (${reach.from.get(x.id)})`).join(", "));

  let s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -90, y: 10 }, world: "bot", wreck: false });
  s.age = TRAIN_AGE;
  const store = { id: s.nextId++, build: "warehouse", x: -4, y: 0, r: 0, built: true, progress: 1, cells: [{ x: -4, y: 0 }], input: [], store: structuredClone(shopping), worker: null, supply: 0 };
  s.placed.push(store);
  s.inventory = { ...s.inventory, slots: [] };
  const view = { near: () => [], blocked: () => null };
  const send = (a: Action) => {
    const r = reduce(s, a, rules, view);
    s = r.state;
    const no = r.events.find((e) => e.type === "refused");
    assert(!no, `${a.type} refused: ${no && "text" in no ? no.text : ""}`);
  };
  const inStore = (id: string) => s.placed.find((p) => p.id === store.id)!.store.find((x) => x.id === id)?.n ?? 0;

  // the vials are taken from the store to the bag, then Ama learns
  for (const id of RESEARCH) {
    for (const x of rules.unlocks.find((u) => u.id === id)!.cost) send({ type: "take", id: store.id, item: x.id, n: x.n });
    send({ type: "research", unlock: id });
    for (let i = 0; i < 600 && !s.unlocks.includes(id); i++) send({ type: "tick", dt: 1 });
    assert(s.unlocks.includes(id), `${id} not learnt`);
  }
  send({ type: "path", tiles: row(4, RAILS), on: true, kind: "rail" });
  send({ type: "rail", op: "station", x: 6, y: 4, name: "La Mine" });
  send({ type: "rail", op: "station", x: 12, y: 4, name: "Le Bourg" });
  send({ type: "rail", op: "train", station: s.rail!.stations[0].id, wagons: 1 });
  assertEquals([s.rail!.stations.length, s.rail!.trains.length, s.rail!.trains[0].wagons], [2, 1, 1]);
  send({ type: "path", tiles: row(8, STRAPS), on: true, kind: "strap" });
  assertEquals(s.belts![0].tiles.length, STRAPS);
  // an arm is a building: its pieces go from the store to the bag first
  for (const x of rules.builds.find((b) => b.id === "beltarm")!.cost) send({ type: "take", id: store.id, item: x.id, n: x.n * ARMS });
  for (let i = 0; i < ARMS; i++) send({ type: "place", build: "beltarm", x: i + 1, y: 1, r: 0, cells: [{ x: i + 1, y: 1 }] });
  assertEquals(s.placed.filter((p) => p.build === "beltarm").length, ARMS);
  // all of it was paid: nothing is left of the bill
  for (const x of shopping) assertEquals(inStore(x.id) + count(s.inventory, x.id), 0, `left over: ${x.id}`);
});

Deno.test("real costs: what a build, a path, a boat or a train asks can be had when it opens", async () => {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  const ages = rules.ages.map((_, i) => reachAt(rules, i + 1));
  const lack: string[] = [];
  const check = (what: string, age: number, cost: Stack[]) => {
    const got = ages[Math.min(age, ages.length) - 1];
    for (const x of cost) if (!got.items.has(x.id)) lack.push(`${what} (age ${age}): ${x.id}`);
  };
  for (const b of rules.builds.filter((b) => !b.tableOf)) check(b.id, b.age, [...b.cost, ...(b.stages ?? []).flatMap((s) => s.cost), ...(b.workshop?.in ?? [])]);
  for (const [kind, d] of Object.entries(rules.settings.pathKinds)) check(kind, d.age ?? 1, [...(d.item ? [{ id: d.item, n: 1 }] : []), ...(d.also ?? [])]);
  for (const b of CRAFTS) check(b.id, b.age, b.cost);
  for (const [what, cost] of Object.entries(TRAIN_COSTS)) check(what, TRAIN_AGE, cost);
  assertEquals(lack, []);
  assertEquals(rules.unlocks.filter((u) => !ages.at(-1)!.unlocks.has(u.id)).map((u) => u.id), []);
});
