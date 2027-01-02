/** A stone storage of an older save (`grow_stone`, house tiles) is grown again as halls: same place, goods kept. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import type { GrowAnswer, GrowAsk } from "../growing/types.ts";
import { capacityOf } from "../sites/levels.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import type { GameState, Placed, WorldView } from "../types.ts";
import { bedsOf } from "../research/effects.ts";
import { stockTotal } from "../goods/piles.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const view: WorldView = { near: () => [] };
const def = rules.builds.find((b) => b.id === "grow_stone")!;

/** A save with the storage of before: `done` its old units, `store` its goods. */
function older(done: { kind: string; n: number }[], store: Placed["store"], more: object = {}): GameState {
  const s = newGame(rules, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { age: 3, calm: true, placed: [], paths: {}, player: { x: -60, y: 0 } });
  const cells = Array.from({ length: 49 }, (_, i) => ({ x: i % 7 - 3, y: Math.floor(i / 7) - 3 }));
  s.placed.push({
    id: 1, build: "grow_stone", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }, ...cells.filter((c) => c.x || c.y)], progress: 1, built: true, store, input: [], worker: null, supply: null, level: 2,
    grow: { seed: 77, level: 0, base: 1, names: ["HouseStart", "House1", "YardIn"], grown: [[0, 0, 0, 0, 0], [1, 0, 1, 0, 0]], closed: [[0, 1, 2, 0, 0]], done, ...more },
  } as unknown as Placed);
  s.nextId = 2;
  return parse(serialize(s)).state!;
}

const tick = (s: GameState) => reduce(s, { type: "tick", dt: 0.25 }, rules, view);
const units = (p: Placed) => Object.fromEntries(p.grow!.done.reduce((m, d) => m.set(d.kind, (m.get(d.kind) ?? 0) + d.n), new Map<string, number>()));

function redo(s: GameState): { s: GameState; ask: GrowAsk } {
  const r = tick(s), ready = r.events.flatMap((e) => e.type === "growReady" ? [e.ask] : []);
  assertEquals(ready.length, 1);
  assertEquals(tick(r.state).events.filter((e) => e.type === "growReady").length, 0, "asked once");
  const answer: GrowAnswer = grow(normalizeConfig(structuredClone(BUILDINGS[ready[0].config])), ready[0]);
  return { s: reduce(r.state, { type: "grown", id: 1, answer }, rules, view).state, ask: ready[0] };
}

Deno.test("an old stone storage becomes halls at the same place, its goods kept", () => {
  const goods = [{ id: "nail", n: 900 }, { id: "wood", n: 200 }];
  const { s, ask } = redo(older([{ kind: "yard", n: 6 }, { kind: "rooms", n: 9 }, { kind: "wing", n: 4 }, { kind: "tall", n: 2 }], goods));
  const p = s.placed[0];
  assertEquals([p.x, p.y, p.level, p.store, p.grow!.redo], [0, 0, 2, goods, undefined]);
  // nine rooms: as many stone stores, no kind has a limit of its own any more
  assertEquals(units(p), { yard: 6, strong: 9, timber: 4, barn: 2 });
  assertEquals([p.grow!.tiles!.length, p.grow!.tiles!.every((n) => n > 0)], [ask.units.length, true]);
  assert(p.grow!.names.some((n) => n.startsWith("Core3Lone")));
  // it goes on growing, from the save too
  const back = parse(serialize(s)).state!;
  assertEquals(tick(back).events.filter((e) => e.type === "growReady").length, 0);
  assertEquals(back.placed[0].grow, p.grow);
  back.unlocks.push("entrepot", "piece_barn");
  const more = reduce(back, { type: "growOrder", id: 1, units: [{ kind: "barn", n: 1 }] }, rules, view);
  assertEquals(more.events.filter((e) => e.type === "refused"), []);
});

Deno.test("never less room than what is stored, and an order on its way gives its pieces back", () => {
  const goods = [{ id: "plank", n: 700 }, { id: "nail", n: 380 }];
  const first = older([{ kind: "yard", n: 12 }], goods, { order: { units: [{ kind: "rooms", n: 1 }], got: [{ id: "cutstone", n: 8 }] } });
  const { s } = redo(first), p = s.placed[0];
  assertEquals(p.store, goods);
  assert(capacityOf(def, p) >= stockTotal(p), `${capacityOf(def, p)}`);
  // no block of age 2 is added in a quarter of age 3: the places for the planks are of its own age
  assertEquals([units(p).granary, units(p).barn > 0], [undefined, true]);
  assertEquals(p.grow!.order, undefined);
  assertEquals([...s.inventory.slots, ...p.input].filter((x) => x.id === "cutstone").reduce((n, x) => n + x.n, 0), 8);
});

Deno.test("while it waits for the page nothing is lost, and it is asked again after a load", () => {
  const goods = [{ id: "nail", n: 50 }], s = tick(older([{ kind: "yard", n: 1 }, { kind: "rooms", n: 1 }], goods)).state;
  assertEquals([s.placed[0].store, s.placed[0].cells.length, units(s.placed[0])], [goods, 49, { yard: 1, strong: 1 }]);
  const again = reduce(s, { type: "grown", id: 1, answer: { ok: false, why: "no_room" } }, rules, view).state;
  assertEquals(again.placed[0].store, goods);
  assert(redo(parse(serialize(again)).state!).s.placed[0].grow!.grown.length > 0);
});

Deno.test("a storage that still has its fence loses it when the save is read: its tiles are free, the rest stays", () => {
  const names = ["HouseStart", "ReserveSingle", "PathIn", "FenceWall", "FenceGate", "Grass", "ReserveCorner"];
  for (const build of ["grow_stone", "grow_store4"]) {
    const s = older([{ kind: rules.builds.find((b) => b.id === build)!.grows!.kinds.find((k) => k.gives?.capacity)!.id, n: 1 }], [{ id: "wood", n: 40 }]);
    const p = s.placed[0], grown = [[0, 0, 0, 0, 0], ...[[1, 1], [2, 1], [1, 2], [2, 2]].map(([x, y]) => [x, y, 1, 0, 0])] as [number, number, number, number, number][];
    const closed = [[0, -1, 2, 0, 0], [0, -2, 4, 2, 0], [1, -2, 3, 0, 0], [1, 0, 5, 0, 0], ...[[1, 1], [2, 1], [1, 2], [2, 2]].map(([x, y]) => [x, y, 6, 0, 0])] as typeof grown;
    Object.assign(p, { build, cells: [{ x: 0, y: 0 }, ...[...grown.slice(1), ...closed.slice(0, 4)].map(([x, y]) => ({ x, y }))] });
    Object.assign(p.grow!, { names, grown, closed });
    const after = tick(parse(serialize(s)).state!), q = after.state.placed[0], g = q.grow!;
    assertEquals([g.grown, q.store, after.events.filter((e) => e.type === "growReady").length], [grown, p.store, 0], build);
    assertEquals(g.closed.map((c) => g.names[c[2]]).filter((n) => /^(Fence|Grass)/.test(n)), []);
    assertEquals(g.closed.filter((c) => g.names[c[2]] === "Entry").map((c) => [c[0], c[1], c[3]]), [[0, -2, 2]]);
    assertEquals(q.cells.map((c) => `${c.x},${c.y}`).sort(), ["0,-1", "0,-2", "0,0", "1,1", "1,2", "2,1", "2,2"]);
    assertEquals(tick(after.state).state.placed[0].grow, g, "once");
  }
});

Deno.test("the workshops and stores once laid tile by tile are grown again as small buildings, those of today are left alone", () => {
  const s = older([{ kind: "reserve", n: 2 }], [{ id: "wood", n: 200 }]), was = s.placed[0];
  Object.assign(was, { build: "grow_store1" }), delete was.grow!.redo;
  Object.assign(was.grow!, { names: ["HouseStart", "PathIn", "ReserveSingle"], grown: [[0, 0, 0, 0, 0], [1, 0, 2, 0, 0]], closed: [[0, 1, 1, 0, 0]], done: [{ kind: "reserve", n: 2 }] });
  const back = parse(serialize(s)).state!, { s: after } = redo(back), p = after.placed[0];
  assertEquals([p.store, units(p), p.grow!.redo], [[{ id: "wood", n: 200 }], { reserve: 2 }, undefined]);
  assertEquals(tick(parse(serialize(after)).state!).events.filter((e) => e.type === "growReady").length, 0);
});

Deno.test("a house that is no more becomes its quarter: as many beds at least, its goods kept, asked once", () => {
  const goods = [{ id: "wood", n: 5 }];
  for (const [build, to, done, beds, today] of [
    ["grow_timber", "grow_home2", [{ kind: "yard", n: 2 }, { kind: "rooms", n: 3 }, { kind: "wing", n: 2 }, { kind: "tall", n: 1 }], 2 + 10, { cabin2: 5, thing2: 1 }],
    ["grow_colombage", "grow_home3", [{ kind: "yard", n: 1 }, { kind: "rooms", n: 4 }, { kind: "tall", n: 1 }, { kind: "stone", n: 1 }], 4 + 20, { wing3: 10, thing3: 1 }],
  ] as const) {
    const old = older([...done], goods), was = old.placed[0];
    Object.assign(was, { build }), delete was.grow!.redo;
    const { s } = redo(parse(serialize(old)).state!), p = s.placed[0];
    assertEquals([p.id, p.build, p.x, p.y, p.level, p.store, p.grow!.redo, units(p)], [1, to, 0, 0, 2, goods, undefined, today], build);
    assert(bedsOf(s, rules, p, true) >= beds, `${build}: ${bedsOf(s, rules, p, true)}`);
    assertEquals(tick(parse(serialize(s)).state!).events.filter((e) => e.type === "growReady").length, 0);
  }
});

Deno.test("a camp or a farm of blocks two by two is grown again as slim houses", () => {
  for (const [build, block, unit] of [["grow_harvest1", "GathererLone0", "wood"], ["grow_farm2", "KitchenLone0", "kitchen"]]) {
    for (const [name, asked] of [[block, 1], ["Patio1Lone0", 0]] as const) {
      const s = older([{ kind: unit, n: 1 }], []), p = s.placed[0];
      Object.assign(p, { build }), delete p.grow!.redo;
      Object.assign(p.grow!, { names: ["HouseStart", name], grown: [[0, 0, 0, 0, 0], [1, 0, 1, 0, 0]], closed: [] });
      assertEquals(tick(parse(serialize(s)).state!).events.filter((e) => e.type === "growReady").length, asked, `${build} ${name}`);
    }
  }
});

Deno.test("workshops of blocks two by two are grown again as slim houses, their own quarters and the later ones", () => {
  // the last of each: a block that stays one
  for (const [build, unit, name, asked] of [["grow_craft2", "carpenter", "CarpenterLone0", 1], ["grow_craft3", "forge", "ForgeLone0", 1], ["grow_craft4", "carpenter2", "Carpenter2Lone0", 1], ["grow_craft5", "forge3", "Forge3Lone0", 1], ["grow_craft6", "loom2", "Loom2Lone0", 1], ["grow_craft2", "carpenter", "Patio2Lone0", 0], ["grow_craft4", "slab1", "Slab1Lone0", 0]] as const) {
    const s = older([{ kind: unit, n: 1 }], []), p = s.placed[0];
    Object.assign(p, { build }), delete p.grow!.redo;
    Object.assign(p.grow!, { names: ["HouseStart", name], grown: [[0, 0, 0, 0, 0], [1, 0, 1, 0, 0]], closed: [] });
    assertEquals(tick(parse(serialize(s)).state!).events.filter((e) => e.type === "growReady").length, asked, `${build} ${name}`);
  }
});
