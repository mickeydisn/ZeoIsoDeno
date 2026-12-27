/** What the window of a growing building can do: stop a part, set its people, keep it in the save, raise a house, know when nothing more can grow. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { wantedOf } from "../conf.ts";
import { growMissing } from "../growing.ts";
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
  const part = (id: number, b: string, kind: string): Placed => ({ ...at(id, b, id), part: { of: 100, kind, n: 3 } });
  s.placed = [at(100, "grow_harvest1", 0), part(101, "gatherer", "wood"), part(102, "stonepicker", "stone")];
  s.nextId = 200;
  return s;
}
const act = (s: GameState, a: Action) => reduce(s, a, rules);
const of = (s: GameState, id: number) => s.placed.find((p) => p.id === id)!;

Deno.test("each part is stopped and given its people by itself, up to its places, and the save keeps it", () => {
  let s = act(camp(), { type: "configure", id: 101, set: { off: true } }).state;
  assertEquals(of(s, 101).conf, { off: true });
  s = act(s, { type: "configure", id: 101, set: { off: false } }).state;
  s = act(s, { type: "configure", id: 101, set: { crew: 2 } }).state;
  const no = act(s, { type: "configure", id: 102, set: { crew: 4 } });
  assert(no.events.some((e) => e.type === "refused"));
  assertEquals(of(no.state, 102).conf, undefined);
  const back = parse(serialize(s)).state!;
  assertEquals([101, 102].map((id) => wantedOf(build(of(back, id).build), of(back, id))), [2, 3]);
  // all the places again: no number is kept, the places it grows later are wanted too
  s = act(s, { type: "configure", id: 101, set: { crew: 3 } }).state;
  assertEquals(of(s, 101).conf?.crew, undefined);
});

Deno.test("a growing house rises in beds, at a price that follows its size", () => {
  const s = camp();
  const house = { ...of(s, 100), id: 103, build: "grow_timber", grow: { seed: 1, level: 0, names: [], grown: [], closed: [], done: [] as { kind: string; n: number }[] } };
  s.placed.push(house);
  s.age = 3;
  const small = levelOffer(s, rules, house)!.next;
  house.grow.done = [{ kind: "rooms", n: 7 }];
  const big = levelOffer(s, rules, house)!.next;
  assertEquals(big.cost.map((c) => c.n), small.cost.map((c) => c.n * 2));
  assertEquals(build("grow_stone").levels?.[0].gain, "size");
  const before = bedsOf(s, rules, house);
  assertEquals(bedsOf(s, rules, { ...house, level: 2 }), before + small.beds!);
});

Deno.test("the stone depot lodges nobody: it only stores, each kind the things of its age", () => {
  const def = build("grow_stone"), kinds = def.grows!.kinds;
  assertEquals([def.houses, def.capacity, def.storeAge], [undefined, 600, 3]);
  assertEquals(kinds.map((k) => [k.id, k.gives?.beds, k.gives?.capacity, k.gives?.storeAge]), [
    ...["plaza3", "wideway3"].map((id) => [id, undefined, undefined, undefined]),
    ["yard", undefined, undefined, undefined],
    ["stock", undefined, 120, 1],
    ["reserve", undefined, 180, 2],
    ["granary", undefined, 300, 2],
    ["loft", undefined, 480, 2],
    ["timber", undefined, 540, 3],
    ["strong", undefined, 540, 3],
    ["barn", undefined, 780, 3],
    ...["relay", "bench", "lamp", "well"].map((id) => [id, undefined, undefined, undefined]),
  ]);
});

Deno.test("what is at its last limit is no longer offered", () => {
  const g = build("grow_craft1").grows!;
  assertEquals(growFinal(g, []).size, 0);
  // a full building offers no piece any more; the free ways do not count in its size and stay until their own limit
  const full = [{ kind: "yard", n: g.max }];
  assertEquals([...growFinal(g, full)].sort(), g.kinds.filter((k) => !k.way).map((k) => k.id).sort());
  assertEquals(growFinal(g, [...full, ...g.kinds.filter((k) => k.way).map((k) => ({ kind: k.id, n: k.most! }))]).size, g.kinds.length);
});

Deno.test("an order paid before a price rose is not asked for more; one not paid yet asks the new price", () => {
  const s = camp();
  const depot = { ...of(s, 100), id: 103, build: "grow_stone", grow: { seed: 1, level: 0, names: [], grown: [], closed: [], done: [], order: { units: [{ kind: "strong", n: 1 }], got: [{ id: "cutstone", n: 4 }, { id: "nail", n: 2 }] } as { units: { kind: string; n: number }[]; got: { id: string; n: number }[]; since?: number } } };
  assertEquals(growMissing(rules, depot), [{ id: "cutstone", n: 8 }, { id: "nail", n: 2 }]);
  depot.grow.order.since = 3;
  assertEquals(growMissing(rules, depot), []);
});
