/** Choosing on the building what to take down: the piece of a tile, the colours of its impact, the answer shown given to the rules. */
import { assert, assertEquals } from "@std/assert";
import { grow } from "../../../libs/engine/generator/building/grow/grow.ts";
import { layoutOf } from "../../../libs/engine/generator/building/grow/layout.ts";
import { BUILDINGS } from "../../../libs/engine/generator/building/tests/buildings.ts";
import { growCost, merged, newGrow, unitsOf } from "../../../libs/engine/game/growing/lookup.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import type { Action, GameEvent, GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readOldHousesText } from "../../../libs/engine/game/tests/oldHouses.ts";
import { CHOICE_COLORS, GrowChoice } from "../web/js/play/growing/growChoice.ts";

const real = checkRules(JSON.parse(await readOldHousesText())).rules;
const rules = { ...real, builds: real.builds.map((b) => b.grows ? { ...b, grows: { ...b.grows, kinds: b.grows.kinds.map((k) => ({ ...k, seconds: 0.1, unlock: undefined })) } } : b) };
const cfg = BUILDINGS.grow_house2;

/** A timber house of a few units, and its choice; the generator answers at once. */
function setup(kinds: string[]) {
  let s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { placed: [], citizens: [], age: 3 });
  s.inventory = { ...s.inventory, size: 400 };
  s.placed.push({ id: 50, build: "grow_timber", x: 10, y: 10, r: 0, cells: [{ x: 10, y: 10 }], age: 3, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: newGrow(7, 0, 1) } as Placed);
  let asked = 0;
  const p = () => s.placed.find((q) => q.id === 50)!;
  const at = () => layoutOf(cfg, p().grow!.names, p().grow!.grown, p().grow!.closed).map((t) => ({ ...t, x: t.x + 10, y: t.y + 10 }));
  const choice = new GrowChoice({ state: () => s, rules: () => rules, ground: () => undefined, config: () => cfg, tiles: at, layout: (_, a) => Promise.resolve(layoutOf(cfg, a.names, a.grown, a.closed)), grow: (ask, done) => (asked++, done(grow(cfg, ask))) });
  const act = (a: Action): GameEvent[] => {
    const r = reduce(s, a, rules);
    s = r.state;
    return r.events;
  };
  const tick = (reply?: GrowChoice) => {
    for (const e of act({ type: "tick", dt: 0.5 })) if (e.type === "growReady") act({ type: "grown", id: e.id, answer: reply?.reply(e.id, e.ask) ?? grow(cfg, e.ask) });
  };
  tick();
  for (const k of kinds) {
    const no = act({ type: "growOrder", id: 50, units: [{ kind: k, n: 1 }] }).find((e) => e.type === "refused");
    assertEquals(no, undefined);
    p().input.push(...growCost(rules.builds.find((b) => b.id === "grow_timber")!.grows!, merged([k]), p().grow!.done));
    tick(), tick();
  }
  assertEquals(unitsOf(p().grow!.done), kinds);
  choice.open(50);
  return { choice, p, at, tick, act, asked: () => asked, state: (): GameState => s };
}
/** The answers are read a moment later. */
const wait = () => new Promise((done) => setTimeout(done, 0));

Deno.test("a click chooses the unit of the tile, another click gives it back; its impact shows, then exactly that is done", async () => {
  const { choice, p, at, tick, act } = setup(["yard", "rooms", "yard", "rooms"]);
  const g = p().grow!, first = g.grown.length - g.tiles!.reduce((a, b) => a + b, 0) + g.tiles![0], [x, y] = g.grown[first];
  choice.pick(true);
  const unit = choice.unitAt(10 + x, 10 + y)!;
  assertEquals(unit, 1);
  choice.hover(unit);
  assertEquals([...choice.colors(null).values()].filter((c) => c === CHOICE_COLORS.over).length, g.tiles![1]);
  choice.toggle(unit), choice.toggle(unit);
  assertEquals(choice.view().units, []);
  choice.toggle(unit), choice.update();
  await wait();
  const v = choice.view(), before = new Set(at().map((t) => `${t.x},${t.y}`));
  assertEquals([v.state, v.units, v.loss!.kinds], ["ready", [1], [{ kind: "rooms", n: 1 }]]);
  assert(v.gone > 0 && v.loss!.beds > 0 && v.loss!.back.length > 0);
  const red = choice.freed().map(([a, b]) => `${a},${b}`), colors = choice.colors(null);
  for (const k of red) assertEquals([before.has(k), colors.get(k)], [true, CHOICE_COLORS.gone]);
  act(choice.confirm()!);
  tick(choice);
  assertEquals(unitsOf(p().grow!.done), ["yard", "yard", "rooms"]);
  // the ground shown as given back is the one given back
  const after = new Set(at().map((t) => `${t.x},${t.y}`));
  assertEquals([...before].filter((k) => !after.has(k)).sort(), red.sort());
  choice.update();
  assertEquals([choice.view().units, choice.colors(null).size], [[], 0]);
});

Deno.test("several at once, by their kind too; what cannot leave says why and cannot be confirmed", async () => {
  const { choice, tick, act, p, asked } = setup(["yard", "rooms", "yard", "rooms", "yard"]);
  choice.less("rooms"), choice.less("yard"), choice.update();
  await wait();
  assertEquals([choice.view().state, choice.view().units.length], ["ready", 2]);
  const n = asked();
  choice.update();
  assertEquals(asked(), n, "asked once");
  // the yards that carry the rooms, all of them
  choice.clear();
  for (const i of [0, 2, 4]) choice.toggle(i);
  choice.update();
  const v = choice.view();
  assertEquals([v.state, choice.confirm(), asked()], ["refused", null, n]);
  assert(v.loss!.why!.code.startsWith("grow_cut_"));
  // with the rooms: all of it may go
  for (const i of [1, 3]) choice.toggle(i);
  choice.update();
  await wait();
  assertEquals(choice.view().state, "ready");
  act(choice.confirm()!);
  tick(choice);
  assertEquals(p().grow!.done, []);
});
