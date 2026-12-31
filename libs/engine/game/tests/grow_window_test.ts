/** What the window of a growing building can do: stop a part, set its people, keep it in the save, raise a house, know when nothing more can grow. */
import { isFree } from "../growing/free.ts";
import { assert, assertEquals } from "@std/assert";
import { readOldHousesText } from "./oldHouses.ts";
import { wantedOf } from "../conf.ts";
import { growMissing } from "../growing/pay.ts";
import { growFinal } from "../growing/limits.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import { levelOffer } from "../sites/upgrade.ts";
import { bedsOf } from "../research/effects.ts";
import type { Action, GameState, Placed } from "../types.ts";

const { rules } = checkRules(JSON.parse(await readOldHousesText()));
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
  assert(big.cost.every((c, i) => c.n > small.cost[i].n), JSON.stringify([small.cost, big.cost]));
  const before = bedsOf(s, rules, house);
  assertEquals(bedsOf(s, rules, { ...house, level: 2 }), before + small.beds!);
});

Deno.test("what is at its last limit is no longer offered", () => {
  const g = build("grow_craft1").grows!;
  assertEquals(growFinal(g, []).size, 0);
  // a full building offers no piece any more; the free ways and the lamps do not count in its size and stay until their own limit
  const full = [{ kind: "yard", n: g.max }];
  assertEquals([...growFinal(g, full)].sort(), g.kinds.filter((k) => !isFree(k)).map((k) => k.id).sort());
  assertEquals(growFinal(g, [...full, ...g.kinds.filter(isFree).map((k) => ({ kind: k.id, n: k.most! }))]).size, g.kinds.length);
});

Deno.test("an order paid before a price rose is not asked for more; one not paid yet asks the new price", () => {
  const s = camp();
  const depot = { ...of(s, 100), id: 103, build: "grow_stone", grow: { seed: 1, level: 0, names: [], grown: [], closed: [], done: [], order: { units: [{ kind: "strong", n: 1 }], got: [{ id: "cutstone", n: 4 }, { id: "nail", n: 2 }] } as { units: { kind: string; n: number }[]; got: { id: string; n: number }[]; since?: number } } };
  const price = build("grow_stone").grows!.kinds.find((k) => k.id === "strong")!.cost;
  const left = price.map((c) => ({ id: c.id, n: c.n - (depot.grow.order.got.find((g) => g.id === c.id)?.n ?? 0) })).filter((c) => c.n > 0);
  assert(left.length > 0);
  assertEquals(growMissing(rules, depot), left);
  depot.grow.order.since = 3;
  assertEquals(growMissing(rules, depot), []);
});
