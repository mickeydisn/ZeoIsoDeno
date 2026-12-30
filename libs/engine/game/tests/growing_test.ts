/** Growing buildings: order, delivery, growth, refusal, footprint, ground, save and dismantle. */
import { assert, assertEquals } from "@std/assert";
import { drawingsOf } from "../../generator/building/grow/quarters/siteKinds.ts";
import { familyOf } from "../../generator/building/grow/quarters/quarters.ts";
import { growGround } from "../growing/growing.ts";
import { placesOf, wantedOf } from "../conf.ts";
import { orderWhy } from "../work/workshops.ts";
import { extractorOf } from "../sites/levels.ts";
import { checkRules } from "../rules.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { readOldHousesText } from "./oldHouses.ts";
import type { GrowAnswer, GrowAsk } from "../growing/types.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce, STATE_VERSION } from "../state.ts";
import type { Action, GameState, Rules } from "../types.ts";
import { bedsOf } from "../research/effects.ts";
import { hamlet, R } from "./hameau.ts";
import { growRoom } from "../growing/room.ts";
import { growMissing, growQueue } from "../growing/pay.ts";
import { growBlocked, startAsk } from "../growing/land.ts";
import { buildingAt, partReach } from "../growing/parts.ts";

const rules = {
  ...R,
  builds: [...R.builds, {
    id: "grow", name: "Maison", building: "x", look: "x", role: "house", age: 1, seconds: 1, houses: 1, cost: [{ id: "wood", n: 2 }],
    grows: { config: "grow_house2", max: 4, reach: 4, kinds: [
      { id: "rooms", name: "Pièces", target: "H", steps: 2, cost: [{ id: "wood", n: 3 }], seconds: 5, gives: { beds: 1 } },
      { id: "yard", name: "Cour", target: "FP", steps: 4, cost: [{ id: "stone", n: 2 }], seconds: 5 },
    ] },
  }],
} as unknown as Rules;

function play(s: GameState, a: Action) {
  const r = reduce(s, a, rules);
  const no = r.events.find((e) => e.type === "refused");
  const ask = r.events.find((e) => e.type === "growReady");
  return { s: r.state, events: r.events, no: no?.type === "refused" ? no.reason : undefined, ask: ask?.type === "growReady" ? ask.ask as GrowAsk : undefined };
}
/** A generator of one row: each unit is one more tile to the west (the front, east, stays free). */
function answer(ask: GrowAsk) {
  const names = ask.from ? [...ask.from.names] : ["start", "room"];
  const grown = ask.from ? [...ask.from.grown] : [[0, 0, 0, 0, -1] as [number, number, number, number, number]];
  const steps = ask.units.map((_, unit) => {
    const cell = [-grown.length, 0, 1, 0, -1] as [number, number, number, number, number];
    grown.push(cell);
    return { cell, unit };
  });
  return { ok: true as const, names, grown, closed: [[0, 1, 1, 0, -1] as [number, number, number, number, number]], steps, unresolved: 0 };
}
/** A built house with its start grown. */
function house() {
  let s = newGame(R);
  Object.assign(s, { player: null, placed: [], paths: {} });
  s.inventory = { ...s.inventory, size: 40 };
  s.inventory.slots.push({ id: "wood", n: 20 }, { id: "stone", n: 20 });
  s = play(s, { type: "place", build: "grow", x: 0, y: 0, r: 0, cells: [] }).s;
  const id = s.placed[0].id;
  s = play(s, { type: "work", id, dt: 100 }).s;
  const first = play(s, { type: "tick", dt: 1 });
  assertEquals(first.ask?.units, []);
  return { s: play(first.s, { type: "grown", id, answer: answer(first.ask!) }).s, id };
}
const have = (s: GameState, item: string) => s.inventory.slots.reduce((n, x) => n + (x.id === item ? x.n : 0), 0);
function fill(s: GameState, id: number) {
  for (const st of growMissing(rules, s.placed[0])) s = play(s, { type: "deposit", id, item: st.id, n: st.n }).s;
  return s;
}
const order = [{ kind: "rooms", n: 2 }, { kind: "yard", n: 1 }];

/** The page answers every ask until nothing more comes. */
function growAll(s: GameState, id: number, reply: (ask: GrowAsk) => GrowAnswer = answer) {
  for (let i = 0; i < 40; i++) {
    const t = play(s, { type: "tick", dt: 1 });
    s = t.ask ? play(t.s, { type: "grown", id, answer: reply(t.ask) }).s : t.s;
  }
  return s;
}

Deno.test("order, delivery, growth: each unit paid grows alone, its bed at once; the first ones are served first", () => {
  let { s, id } = house();
  s = play(s, { type: "growOrder", id, units: order }).s;
  assertEquals(growMissing(rules, s.placed[0]), [{ id: "wood", n: 6 }, { id: "stone", n: 2 }]);
  // wood for one room and a bit: the first one is paid, the rest waits in the queue
  s = play(s, { type: "deposit", id, item: "wood", n: 4 }).s;
  const early = play(s, { type: "tick", dt: 1 });
  assertEquals(early.ask, undefined);
  assertEquals(growQueue(rules, early.s.placed[0]).map((q) => [q.kind, q.state, q.since, q.cost.map((c) => c.has)]), [["rooms", "growing", 1, [3]], ["rooms", "waits", 0, [1]], ["yard", "waits", 0, [0]]]);
  assertEquals(growMissing(rules, early.s.placed[0]), [{ id: "wood", n: 2 }, { id: "stone", n: 2 }]);
  const ready = play(early.s, { type: "tick", dt: 4 });
  assertEquals(ready.ask?.units.map((u) => u.target), ["H"]);
  assertEquals(play(ready.s, { type: "tick", dt: 30 }).ask, undefined);
  s = play(ready.s, { type: "grown", id, answer: answer(ready.ask!) }).s;
  assertEquals([s.placed[0].grow!.done, bedsOf(s, rules, s.placed[0]), s.placed[0].grow!.order!.units], [[{ kind: "rooms", n: 1 }], 2, [{ kind: "rooms", n: 1 }, { kind: "yard", n: 1 }]]);
  assertEquals(play(s, { type: "tick", dt: 30 }).ask, undefined);
  const done = growAll(fill(s, id), id), p = done.placed[0];
  assertEquals([p.cells.length, p.grow!.done, p.grow!.order, p.grow!.tiles], [5, order, undefined, [1, 1, 1]]);
  assertEquals(bedsOf(done, rules, p), 3);
  // the tiles are taken, the front lane stays free
  assertEquals(play(done, { type: "path", tiles: [{ x: -2, y: 0 }], on: true }).s.paths, {});
  assert(growBlocked(done, rules, undefined, id).includes("1,0"));
  // dismantled: everything comes back, the tiles are free
  const gone = play(done, { type: "dismantle", id }).s;
  assertEquals([have(gone, "wood"), have(gone, "stone"), gone.placed.length], [20, 20, 0]);
});

Deno.test("editing and cancelling gives back what was brought", () => {
  let { s, id } = house();
  s = play(s, { type: "growOrder", id, units: order }).s;
  s = play(s, { type: "deposit", id, item: "wood", n: 2 }).s;
  s = play(s, { type: "tick", dt: 1 }).s;
  s = play(s, { type: "growOrder", id, units: [{ kind: "yard", n: 1 }] }).s;
  assertEquals([have(s, "wood"), s.placed[0].grow!.order!.got], [18, []]);
  s = play(s, { type: "growOrder", id, units: [] }).s;
  assertEquals([have(s, "wood"), s.placed[0].grow!.order], [18, undefined]);
});

Deno.test("while a unit grows the rest is still the player's: only the growing one stays", () => {
  let { s, id } = house();
  s = fill(play(s, { type: "growOrder", id, units: order }).s, id);
  s = play(s, { type: "tick", dt: 1 }).s;
  assertEquals([have(s, "wood"), have(s, "stone")], [12, 18]);
  // the yard before the second room: the growing room stays first, nothing is lost
  s = play(s, { type: "growOrder", id, units: [{ kind: "yard", n: 1 }, { kind: "rooms", n: 1 }] }).s;
  assertEquals(s.placed[0].grow!.order!.units.map((u) => u.kind), ["rooms", "yard", "rooms"]);
  assertEquals([have(s, "wood"), have(s, "stone"), growMissing(rules, s.placed[0])], [12, 18, []]);
  assertEquals(s.placed[0].grow!.order!.since, 1);
  s = play(s, { type: "growOrder", id, units: [] }).s;
  assertEquals([s.placed[0].grow!.order!.units, have(s, "wood"), have(s, "stone")], [[{ kind: "rooms", n: 1 }], 15, 20]);
  s = growAll(s, id);
  assertEquals([s.placed[0].grow!.done, s.placed[0].grow!.order], [[{ kind: "rooms", n: 1 }], undefined]);
});

Deno.test("no room, or an answer on a forbidden tile: that unit goes with its price, the queue goes on", () => {
  for (const bad of [false, true]) {
    let { s, id } = house();
    s = fill(play(s, { type: "growOrder", id, units: order }).s, id);
    const ready = play(s, { type: "tick", dt: 30 });
    const a = bad ? { ...answer(ready.ask!), closed: [[1, 0, 1, 0, -1] as [number, number, number, number, number]] } : { ok: false as const, why: "no_room" as const };
    const after = play(ready.s, { type: "grown", id, answer: a }), e = after.events.find((e) => e.type === "growFailed");
    assertEquals(e?.type === "growFailed" && [e.why, e.units], ["no_room", [{ kind: "rooms", n: 1 }]]);
    assertEquals([have(after.s, "wood"), after.s.placed[0].grow!.order!.units, after.s.placed[0].grow!.done], [15, [{ kind: "rooms", n: 1 }, { kind: "yard", n: 1 }], []]);
    const end = growAll(after.s, id);
    assertEquals([end.placed[0].grow!.done, have(end, "wood"), have(end, "stone")], [[{ kind: "rooms", n: 1 }, { kind: "yard", n: 1 }], 15, 18]);
  }
});

Deno.test("a unit that added no tile is given back and counts for nothing", () => {
  let { s, id } = house(), n = 0;
  s = fill(play(s, { type: "growOrder", id, units: order }).s, id);
  // the second room finds no place
  s = growAll(s, id, (ask) => ++n === 2 ? { ...answer({ ...ask, units: [] }) } : answer(ask));
  const p = s.placed[0];
  assertEquals([have(s, "wood"), p.grow!.done, bedsOf(s, rules, p)], [15, [{ kind: "rooms", n: 1 }, { kind: "yard", n: 1 }], 2]);
});

Deno.test("a full bag loses nothing: what comes back lies at the building and serves its next order", () => {
  let { s, id } = house();
  s = fill(play(s, { type: "growOrder", id, units: order }).s, id);
  const ready = play(s, { type: "tick", dt: 30 });
  ready.s.inventory = { ...ready.s.inventory, size: 1, slots: [{ id: "stone", n: 9999 }] };
  const after = play(ready.s, { type: "grown", id, answer: { ok: false, why: "no_room" } }).s;
  assertEquals(after.placed[0].input, [{ id: "wood", n: 3 }]);
});

Deno.test("the save keeps the building, asks again, and a version 5 save opens", () => {
  let { s, id } = house();
  s = fill(play(s, { type: "growOrder", id, units: order }).s, id);
  s = play(s, { type: "tick", dt: 6 }).s;
  const back = parse(serialize(s));
  assertEquals(back.problems, []);
  assertEquals([back.state!.placed[0].grow!.grown, back.state!.placed[0].cells], [s.placed[0].grow!.grown, s.placed[0].cells]);
  assertEquals(play(back.state!, { type: "tick", dt: 0.1 }).ask?.units.length, 1);
  const { asked: _, ...kept } = s.placed[0].grow!.order!;
  assertEquals(back.state!.placed[0].grow!.order, kept);
  const end = growAll(back.state!, id);
  assertEquals([end.placed[0].grow!.done, have(end, "wood"), have(end, "stone")], [order, 12, 18]);
  const old = JSON.parse(serialize(newGame(R)));
  old.version = 5;
  assertEquals([parse(JSON.stringify(old)).problems, parse(JSON.stringify(old)).state!.version], [[], STATE_VERSION]);
});

Deno.test("a save of before, its whole order paid and its seconds running, or half brought: nothing lost nor paid twice", () => {
  for (const [got, since] of [[[{ id: "wood", n: 6 }, { id: "stone", n: 2 }], 12], [[{ id: "wood", n: 4 }], undefined]] as const) {
    let { s, id } = house();
    s = play(s, { type: "growOrder", id, units: order }).s;
    for (const g of got) s = play(s, { type: "deposit", id, item: g.id, n: g.n }).s;
    s.placed[0].input = [];
    s.placed[0].grow!.order = { units: order, got: got.map((g) => ({ ...g })), ...(since ? { since } : {}) };
    s = parse(serialize(s)).state!;
    s = growAll(s, id);
    if (!since) {
      assertEquals([s.placed[0].grow!.done, growMissing(rules, s.placed[0])], [[{ kind: "rooms", n: 1 }], [{ id: "wood", n: 2 }, { id: "stone", n: 2 }]]);
      s = growAll(fill(s, id), id);
    }
    assertEquals([s.placed[0].grow!.done, have(s, "wood"), have(s, "stone")], [order, 12, 18]);
  }
});

Deno.test("the ground: flat under the building, eased around, and its own again without it", () => {
  const { s } = house(), far = () => 7;
  const ground = growGround(s.placed, far, () => true);
  // the land is moved less the further from the building: here four levels at most
  assertEquals([ground.get("0,0"), ground.get("2,0"), ground.get("9,9")], [0, 3, undefined]);
  assertEquals(growGround([], far, () => true).size, 0);
});

Deno.test("the carriers bring the order, no more than it asks", () => {
  const h = hamlet([["pile", "woodpile", 6], ["relais", "relay", 10]], { wood: 30, stone: 10 });
  const run = (s: GameState, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.25) s = reduce(s, { type: "tick", dt: 0.25 }, rules).state;
    return s;
  };
  let s = reduce(h.s, { type: "move", x: 17, y: 1 }, rules).state;
  s = reduce(s, { type: "place", build: "grow", x: 16, y: 1, r: 0, cells: [{ x: 16, y: 1 }] }, rules).state;
  const id = s.placed.at(-1)!.id;
  s = run(reduce(s, { type: "work", id, dt: 100 }, rules).state, 0.5);
  s = reduce(s, { type: "grown", id, answer: answer({ units: [] } as unknown as GrowAsk) }, rules).state;
  s = reduce(s, { type: "growOrder", id, units: [{ kind: "rooms", n: 1 }] }, rules).state;
  s = run(s, 120);
  const p = s.placed.at(-1)!;
  assertEquals([p.grow!.order?.paid, p.grow!.order?.asked, p.input], [[[{ id: "wood", n: 3 }]], true, []]);
});

// a growing building that is a reserve too (grow_stone)
const store = { ...rules, builds: [...rules.builds, { ...rules.builds.find((b) => b.id === "grow")!, id: "growstore", role: "depot", capacity: 40 }] } as Rules;
function growingStore(mine: number) {
  const h = hamlet([["pile", "woodpile", 6], ["relais", "relay", 10]], { wood: 30, stone: 10 });
  const run = (s: GameState, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.25) s = reduce(s, { type: "tick", dt: 0.25 }, store).state;
    return s;
  };
  let s = reduce(h.s, { type: "move", x: 17, y: 1 }, store).state;
  s = reduce(s, { type: "place", build: "growstore", x: 16, y: 1, r: 0, cells: [{ x: 16, y: 1 }] }, store).state;
  const id = s.placed.at(-1)!.id;
  s = run(reduce(s, { type: "work", id, dt: 100 }, store).state, 0.5);
  s = reduce(s, { type: "grown", id, answer: answer({ units: [] } as unknown as GrowAsk) }, store).state;
  if (mine) s.placed.at(-1)!.store.push({ id: "wood", n: mine });
  s = reduce(s, { type: "growOrder", id, units: [{ kind: "rooms", n: 1 }] }, store).state;
  return run(s, 120).placed.at(-1)!;
}

Deno.test("a growing reserve: the carriers bring its order to the input, not to its own store", () => {
  const p = growingStore(0);
  assertEquals([p.grow!.order?.paid, p.grow!.order?.asked, p.input, p.store], [[[{ id: "wood", n: 3 }]], true, [], []]);
});

Deno.test("a growing reserve: what it holds serves its own order first", () => {
  const p = growingStore(10);
  assertEquals([p.grow!.order?.paid, p.grow!.order?.asked, p.store], [[[{ id: "wood", n: 3 }]], true, [{ id: "wood", n: 7 }]]);
});

const tiered = { config: "x", max: 6, reach: 4, kinds: [
  { id: "rooms", name: "Pièces", target: "H", steps: 1, cost: [], seconds: 1 },
  { id: "yard", name: "Cour", target: "FP", steps: 1, cost: [], seconds: 1 },
], tiers: [{ upTo: 3, most: { rooms: 2, yard: 2 } }, { upTo: 6, most: { rooms: 4, yard: 3 } }] };

Deno.test("tiers: unit by unit, the ratio holds; an older building above a limit is only blocked", () => {
  const room = (done: [string, number][], units: [string, number][] = []) =>
    growRoom(tiered, done.map(([kind, n]) => ({ kind, n })), units.map(([kind, n]) => ({ kind, n })));
  assertEquals(room([], [["rooms", 2]]).next, ["yard"]);
  assertEquals(room([], [["rooms", 3]]).refused, { at: 2, kind: "rooms", why: "ratio" });
  assertEquals(room([], [["rooms", 2], ["yard", 1], ["rooms", 2]]).refused, undefined);
  // the same units in another order: not valid
  assertEquals(room([], [["rooms", 3], ["yard", 1]]).refused?.at, 2);
  assertEquals([room([["rooms", 5]]).next, room([["rooms", 5]], [["yard", 1]]).refused], [["yard"], undefined]);
  assertEquals(room([["rooms", 3], ["yard", 3]], [["yard", 1]]).refused?.why, "full");
  // a kind closed at this size, and when it opens
  const later = { ...tiered, tiers: [{ upTo: 3, most: { rooms: 0 } as Record<string, number> }, { upTo: 6, most: {} }] };
  assertEquals(growRoom(later, []).kinds[0], { id: "rooms", count: 0, limit: 0, locked: false, can: false, opens: 4 });
});

Deno.test("tiers: the action refuses with the kinds still possible", () => {
  const two = { ...rules, builds: rules.builds.map((b) => b.id === "grow" ? { ...b, grows: { ...b.grows!, tiers: [{ upTo: 4, most: { rooms: 1 } }] } } : b) };
  const { s, id } = house();
  const r = reduce(s, { type: "growOrder", id, units: [{ kind: "rooms", n: 2 }] }, two);
  const no = r.events.find((e) => e.type === "refused");
  assertEquals(no?.type === "refused" && no.reason, "grow_start");
});

Deno.test("tiers: the real rules are sound, and tiers that cannot be filled are refused", async () => {
  const text = await readOldHousesText(), real = checkRules(JSON.parse(text));
  const growing = real.rules.builds.filter((b) => b.grows);
  assertEquals([real.rules.texts.grow_start, real.rules.texts.grow_ratio], ["Commence par {kinds}.", "Ajoute d'abord {kinds} pour continuer."]);
  assertEquals(growing.filter((b) => ["grow_timber", "grow_colombage"].includes(b.id)).map((b) => [b.grows!.max, b.grows!.reach, b.grows!.tiers?.length, b.grows!.kinds[0].id]), [1, 2].map(() => [24, 12, 4, "yard"]));
  const locked = JSON.parse(text), timber = locked.builds.find((b: { id: string }) => b.id === "grow_timber").grows;
  timber.kinds.find((k: { id: string }) => k.id === "yard").unlock = "charpente";
  assert(checkRules(locked).problems.length > real.problems.length, "a locked yard empties the first tier");
  for (const tiers of [[{ upTo: 24, most: { rooms: 1, yard: 1, wing: 1, tall: 1 } }], [{ upTo: 12, most: {} }], [{ upTo: 24, most: { nope: 1 } }], [{ upTo: 24, most: {} }, { upTo: 24, most: {} }]]) {
    const raw = JSON.parse(text);
    raw.builds.find((b: { id: string }) => b.id === "grow_timber").grows.tiers = tiers;
    const bad = checkRules(raw);
    assert(bad.problems.length > real.problems.length, JSON.stringify(tiers));
    assertEquals(bad.rules.builds.find((b) => b.id === "grow_timber")!.grows!.tiers, undefined);
  }
});

// a growing camp: a kind that works as the gatherer does
const camp = { ...rules, builds: [...rules.builds, {
  id: "camp", name: "Camp", building: "x", look: "x", role: "other", age: 1, seconds: 1, cost: [{ id: "wood", n: 2 }],
  grows: { config: "x", max: 6, reach: 4, kinds: [
    { id: "gather", name: "Cueilleur", target: "gatherer", steps: 1, cost: [{ id: "wood", n: 1 }], seconds: 1, dearer: 0.5, gives: { work: { build: "gatherer", radius: 2 } } },
    { id: "hand", name: "Décoration", target: "worker", steps: 1, cost: [{ id: "wood", n: 1 }], seconds: 1 },
  ] },
}] } as unknown as Rules;

Deno.test("a kind that works: the first unit opens a part, the next ones reach farther, all goes with the building", () => {
  const act = (s: GameState, a: Action) => reduce(s, a, camp);
  let s = newGame(R);
  Object.assign(s, { player: null, placed: [], paths: {} });
  s.inventory = { ...s.inventory, size: 40 };
  s.inventory.slots.push({ id: "wood", n: 20 });
  s = act(s, { type: "place", build: "camp", x: 0, y: 0, r: 0, cells: [] }).state;
  const id = s.placed[0].id;
  s = act(s, { type: "work", id, dt: 100 }).state;
  let r = act(s, { type: "tick", dt: 1 });
  const ask = () => (r.events.find((e) => e.type === "growReady") as { ask: GrowAsk }).ask;
  s = act(r.state, { type: "grown", id, answer: answer(ask()) }).state;
  const grow = (kind = "gather", price = 1) => {
    s = act(s, { type: "growOrder", id, units: [{ kind, n: 1 }] }).state;
    assertEquals(growMissing(camp, s.placed[0]), [{ id: "wood", n: price }]);
    s = act(s, { type: "deposit", id, item: "wood", n: price }).state;
    r = act(s, { type: "tick", dt: 2 });
    const done = act(r.state, { type: "grown", id, answer: answer(ask()) });
    s = done.state;
    return done.events;
  };
  assert(grow().some((e) => e.type === "partOpened"));
  const part = () => s.placed.find((p) => p.part)!, def = camp.builds.find((b) => b.id === "gatherer")!;
  assertEquals([part().build, part().built, part().part, part().cells], ["gatherer", true, { of: id, kind: "gather", n: 1 }, [{ x: -1, y: 0 }]]);
  assertEquals([buildingAt(s, -1, 0)!.id, buildingAt(s, 0, 0)!.id], [part().id, id]);
  assert(grow("gather", 2).some((e) => e.type === "partGrown" && e.n === 2));
  grow("hand"); // a decoration: no place, no part
  assertEquals(partReach(s, camp, part(), [{ kind: "gather", n: 1 }])!.next, def.extractor!.radius + 4);
  assertEquals([s.placed.length, part().cells.length, part().part!.n], [2, 2, 2]);
  assertEquals([extractorOf(def, part())!.radius, placesOf(def, part()), wantedOf(def, part())], [def.extractor!.radius + 2, 2, 2]);
  // its own parts are no obstacle to it
  assert(!growBlocked(s, camp, undefined, id).includes("-1,0"));
  const back = parse(serialize(s));
  assertEquals([back.problems, back.state!.placed[1].part], [[], part().part]);
  assertEquals((act(s, { type: "dismantle", id: part().id }).events[0] as { reason: string }).reason, "part_of");
  part().store.push({ id: "wood", n: 3 });
  const before = have(s, "wood");
  const gone = act(s, { type: "dismantle", id }).state;
  assertEquals([gone.placed, have(gone, "wood") - before], [[], 2 + (1 + 2 + 1) + 3]);
});

Deno.test("tiers: the kinds that work are limited together", () => {
  const g = { ...tiered, kinds: [...tiered.kinds, { id: "a", name: "A", target: "a", steps: 1, cost: [], seconds: 1, gives: { work: { build: "a" } } }, { id: "b", name: "B", target: "b", steps: 1, cost: [], seconds: 1, gives: { work: { build: "b" } } }], tiers: [{ upTo: 6, most: {}, working: 1 }] };
  assertEquals(growRoom(g, [], [{ kind: "a", n: 1 }, { kind: "b", n: 1 }]).refused, { at: 1, kind: "b", why: "ratio" });
  assertEquals([growRoom(g, [], [{ kind: "a", n: 1 }]).next, growRoom(g, []).working], [["rooms", "yard"], { count: 0, limit: 1 }]);
});

Deno.test("the real working builds: every kind works as a building of its age", async () => {
  const { rules: real, problems } = checkRules(JSON.parse(await readGameText()));
  assertEquals(problems, []);
  for (const [id, max] of [["grow_harvest1", 36], ["grow_craft1", 8], ["grow_craft2", 32], ["grow_farm2", 48], ["grow_craft3", 32], ["grow_store1", 24], ["grow_store2", 36], ["grow_stone", 40], ["grow_store4", 44]] as const) {
    const b = real.builds.find((q) => q.id === id)!;
    const ways = b.grows!.kinds.filter((k) => k.way), pieces = b.grows!.kinds.filter((k) => !k.way);
    assertEquals([b.grows!.max, pieces[0].id, b.capacity], [max, "yard", b.role === "depot" ? { grow_store1: 180, grow_store2: 300, grow_stone: 600, grow_store4: 900 }[id as string] : undefined], id);
    // the free ways are no buildings: homes, stores, crafts and farms have exactly these two, on paths, with no price and nothing given; the harvest camp has none
    const free = id === "grow_harvest1" ? [] : [[`plaza${b.age}`, "plaza", "path", [], undefined], [`wideway${b.age}`, "wide", "path", [], undefined]];
    assertEquals(ways.map((k) => [k.id, k.way, k.target, k.cost, k.gives]), free, id);
    for (const k of pieces) {
      const of = real.builds.find((q) => q.id === k.gives?.work?.build);
      assert(k.role || k.id === "yard" || k.id === "worker" || k.gives?.capacity || k.id === "fence" || (of && (of.age <= b.age || k.unlock)), `${id} ${k.id}`);
    }
  }
});

Deno.test("every kind of the real rules grows on a layer its config has", async () => {
  const { rules: real } = checkRules(JSON.parse(await readGameText()));
  for (const b of real.builds) {
    if (!b.grows) continue;
    const config = JSON.parse(await Deno.readTextFile(new URL(`../../../../iso-config/building-config/${b.grows.config}.json`, import.meta.url)));
    // some targets of the rules stand for a kind of the family (`Family.alias`), or for several drawings
    const family = familyOf(config.graph ? { listFaceKey: Object.keys(config.tiles).map((name) => ({ name })) } : config)?.family;
    for (const k of b.grows.kinds) for (const t of drawingsOf(family, k.target)) assert(t in config.layers, `${b.id} ${k.id}: no layer "${k.target}" in ${b.grows.config}`);
  }
});

Deno.test("a store grown before stores were taken away still loads, with its stock", () => {
  let s = newGame(R);
  Object.assign(s, { player: null, placed: [], paths: {} });
  s.inventory.slots.push({ id: "wood", n: 9 });
  s = reduce(s, { type: "place", build: "grow", x: 0, y: 0, r: 0, cells: [] }, rules).state;
  const p = s.placed[0];
  p.built = true;
  p.grow!.done = [{ kind: "store", n: 2 }];
  p.store = [{ id: "wood", n: 30 }];
  const back = parse(serialize(s));
  assertEquals([back.problems, back.state!.placed[0].store, back.state!.placed[0].grow!.done], [[], [{ id: "wood", n: 30 }], [{ kind: "store", n: 2 }]]);
});

Deno.test("a player beside the edge of a large yard can give items, though far from its middle", () => {
  let { s, id } = house();
  s = play(s, { type: "growOrder", id, units: order }).s;
  s.placed[0].cells = Array.from({ length: 20 }, (_, x) => ({ x: -x, y: 0 }));
  s.player = { x: 1, y: 0 };
  assertEquals(play(s, { type: "deposit", id, item: "wood", n: 1 }).no, undefined);
  s.player = { x: 12, y: 0 };
  assert(play(s, { type: "deposit", id, item: "wood", n: 1 }).no, "far from every tile of it");
});

Deno.test("an unpaid order says why nothing comes", () => {
  let { s, id } = house();
  s = play(s, { type: "growOrder", id, units: order }).s;
  assertEquals(orderWhy(s, rules, s.placed[0])?.code, "no_depot_built");
});

Deno.test("a building that starts with its court: the roads are told, the lane goes where its gate is", () => {
  let s = newGame(R);
  Object.assign(s, { player: null, placed: [], paths: { "0,-1": "path", "1,-1": "path" } });
  s.inventory = { ...s.inventory, size: 40 };
  s.inventory.slots.push({ id: "wood", n: 20 });
  s = play(s, { type: "place", build: "grow", x: 0, y: 0, r: 0, cells: [] }).s;
  const id = s.placed[0].id;
  s = play(s, { type: "work", id, dt: 100 }).s;
  const first = play(s, { type: "tick", dt: 1 }), ask = first.ask!;
  // nothing grown: the lane is told apart from what is forbidden
  assert(ask.lane!.includes("1,0") && !ask.blocked.includes("1,0"));
  assertEquals([...ask.roads!].sort(), ["0,-1", "1,-1"]);
  s = play(first.s, { type: "grown", id, answer: { ...answer(ask), gate: 0 } }).s;
  assertEquals(s.placed[0].grow!.gate, 0);
  // the lane is beyond the gate (north), no longer before the front of the start building
  const blocked = growBlocked(s, rules, undefined, id);
  assert(blocked.includes("0,-2") && !blocked.includes("2,0"));
  assertEquals(parse(serialize(s)).state!.placed[0].grow!.gate, 0);
});

Deno.test("the placing ghost asks what the game asks: the same footprint and roads, whatever side the road is on", () => {
  // the four sides of a 2 x 2 footprint, the start tile first as placing gives it
  const cells = [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }];
  for (const road of [{ x: 5, y: 4 }, { x: 7, y: 6 }, { x: 6, y: 7 }, { x: 4, y: 5 }]) {
    let s = newGame(R);
    Object.assign(s, { player: null, placed: [], paths: {} });
    s.inventory = { ...s.inventory, size: 40 };
    s.inventory.slots.push({ id: "wood", n: 20 });
    s = play(s, { type: "path", tiles: [road], on: true }).s;
    const ghost = startAsk(s, rules, undefined, "grow", 0, cells)!;
    s = play(s, { type: "place", build: "grow", x: 5, y: 5, r: 0, cells }).s;
    s = play(s, { type: "work", id: s.placed[0].id, dt: 100 }).s;
    const asked = play(s, { type: "tick", dt: 1 }).ask;
    assertEquals(ghost, asked);
    assertEquals([ghost.footprint?.length, ghost.roads], [4, [`${road.x - 5},${road.y - 5}`]]);
  }
});
