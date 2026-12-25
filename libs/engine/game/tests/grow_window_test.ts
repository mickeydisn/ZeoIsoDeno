/** What the window of a growing building can do: stop a part, share the crew, keep it in the save, raise a house, know when nothing more can grow. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { freeRoom, wantedOf } from "../conf.ts";
import { growFinal } from "../growLimits.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../save.ts";
import { newGame, reduce } from "../state.ts";
import { levelOffer } from "../upgrade.ts";
import { bedsOf } from "../walking.ts";
import type { Action, GameState, Placed } from "../types.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const build = (id: string) => rules.builds.find((b) => b.id === id)!;

function camp() {
  const s: GameState = newGame(rules, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const at = (id: number, b: string, x: number): Placed => ({ id, build: b, x, y: 0, r: 0, cells: [{ x, y: 0 }], age: 1, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  const part = (id: number, b: string, kind: string): Placed => ({ ...at(id, b, id), part: { of: 100, kind, n: 1, crew: 3 } });
  s.placed = [at(100, "grow_harvest1", 0), part(101, "gatherer", "wood"), part(102, "stonepicker", "stone")];
  s.nextId = 200;
  return s;
}
const act = (s: GameState, a: Action) => reduce(s, a, rules);
const of = (s: GameState, id: number) => s.placed.find((p) => p.id === id)!;

Deno.test("each part is stopped and given its people by itself, within the crew, and the save keeps it", () => {
  let s = act(camp(), { type: "configure", id: 101, set: { off: true } }).state;
  assertEquals(of(s, 101).conf, { off: true });
  s = act(s, { type: "configure", id: 101, set: { off: false } }).state;
  s = act(s, { type: "configure", id: 101, set: { crew: 2 } }).state;
  const no = act(s, { type: "configure", id: 102, set: { crew: 2 } });
  assert(no.events.some((e) => e.type === "refused"));
  assertEquals(of(no.state, 102).conf, undefined);
  // the automatic choice leaves the two places owed to the first part
  assertEquals(freeRoom(s, of(s, 102)), 1);
  // all the crew asked of one part stays a number
  s = act(s, { type: "configure", id: 101, set: { crew: 3 } }).state;
  assertEquals(of(s, 101).conf?.crew, 3);
  const back = parse(serialize(s), rules).state!;
  assertEquals(wantedOf(build("gatherer"), of(back, 101)), 3);
});

Deno.test("a growing house rises in beds, at a price that follows its size", () => {
  const s = camp();
  const house = { ...of(s, 100), id: 103, build: "grow_timber", grow: { seed: 1, level: 0, names: [], grown: [], closed: [], done: [] as { kind: string; n: number }[] } };
  s.placed.push(house);
  s.age = 3;
  const small = levelOffer(s, rules, house)!.next;
  house.grow.done = [{ kind: "rooms", n: 12 }];
  const big = levelOffer(s, rules, house)!.next;
  assertEquals(big.cost.map((c) => c.n), small.cost.map((c) => c.n * 2));
  assertEquals(build("grow_stone").levels?.[0].gain, "beds");
  const before = bedsOf(s, rules, house);
  assertEquals(bedsOf(s, rules, { ...house, level: 2 }), before + small.bonus);
});

Deno.test("what is at its last limit is no longer offered", () => {
  const g = build("grow_craft1").grows!;
  assertEquals(growFinal(g, []).size, 0);
  assertEquals(growFinal(g, [{ kind: "yard", n: g.max }]).size, g.kinds.length);
});
