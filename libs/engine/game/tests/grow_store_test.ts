/** The storage places (grow_store1, grow_store2): real rules, real generator. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { placesOf } from "../conf.ts";
import { growMissing, growRoom } from "../growing.ts";
import type { GrowAsk } from "../growTypes.ts";
import { capacityOf } from "../levels.ts";
import { isLit } from "../light.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState, Placed, WorldView } from "../types.ts";

const { rules, problems } = checkRules(JSON.parse(await readGameText()));
const def = (id: string) => rules.builds.find((b) => b.id === id)!;
const view: WorldView = { near: () => [] };

function game(build: string, seed: number) {
  const g = def(build).grows!;
  let s: GameState = newGame(rules, { seed, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { age: 2, calm: true, unlocks: rules.unlocks.filter((u) => (u.age ?? 1) <= 2).map((u) => u.id), placed: [], paths: {} });
  const asks: GrowAsk[] = [];
  const act = (a: Action) => {
    const r = reduce(s, a, rules, view);
    s = r.state;
    for (const e of r.events) {
      if (e.type === "refused") throw new Error(`${a.type}: ${e.text}`);
      if (e.type === "growReady") asks.push(e.ask);
      if (e.type === "growFailed") throw new Error("growFailed");
    }
  };
  const fill = () => void (s.inventory = { size: 200, slots: rules.items.map((i) => ({ id: i.id, n: 100 })) });
  fill();
  act({ type: "move", x: 1, y: 0 });
  act({ type: "place", build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }] });
  const id = s.placed.at(-1)!.id;
  const placed = () => s.placed.find((p) => p.id === id)!;
  act({ type: "work", id, dt: 1000 });
  const step = () => {
    act({ type: "tick", dt: 0.25 });
    const ask = asks.shift();
    if (ask) act({ type: "grown", id, answer: grow(normalizeConfig(structuredClone(BUILDINGS[g.config])), ask) });
  };
  const order = (kind: string) => {
    fill();
    act({ type: "move", x: 1, y: 0 });
    act({ type: "growOrder", id, units: [{ kind, n: 1 }] });
    for (const st of growMissing(rules, placed())) act({ type: "deposit", id, item: st.id, n: st.n });
    for (let i = 0; i < 400 && placed().grow!.order; i++) step();
  };
  for (let i = 0; i < 20; i++) step();
  placed().level = 3;
  return { g, order, placed, state: () => s, part: (k: string): Placed => s.placed.find((p) => p.part?.of === id && p.part.kind === k)! };
}

Deno.test("the storage rules hold: capacities are whole stacks of 20", () => {
  assertEquals(problems.filter((p) => p.includes("store")), []);
  for (const id of ["grow_store1", "grow_store2"]) {
    const b = def(id);
    assertEquals([b.role, b.capacity! % 20, ...b.grows!.kinds.map((k) => (k.gives?.capacity ?? 0) % 20)].filter((v) => v !== 0), ["depot"]);
  }
  assert(!rules.unlocks.find((u) => u.id === "charpente")!.needs!.includes("grenier"));
});

Deno.test("the storage units cannot go past what the yards allow", () => {
  for (const [id, kind] of [["grow_store1", "reserve"], ["grow_store2", "granary"]]) {
    const g = def(id).grows!;
    const limit = (yards: number) => growRoom(g, [{ kind: "yard", n: yards }, { kind, n: 2 * yards + 2 }]).kinds.find((k) => k.id === kind)!;
    assert(!growRoom(g, [{ kind, n: 2 }]).next.includes(kind), "no yard: two only");
    assert(growRoom(g, [{ kind, n: 2 }, { kind: "yard", n: 1 }, { kind: "bench", n: 1 }]).next.includes(kind), "a yard: more");
    assert(!limit(1).can);
    // decor never stands in the way of storage
    assert(growRoom(g, [{ kind: "yard", n: 3 }, { kind: "bench", n: 3 }, { kind: "fence", n: 4 }]).next.includes(kind));
  }
});

for (const [id, unit, each] of [["grow_store1", "reserve", 40], ["grow_store2", "granary", 100]] as const) {
  Deno.test(`${id}: every kind grows and does its job`, () => {
    const t = game(id, 5), kinds = t.g.kinds.map((k) => k.id);
    for (const k of ["yard", "worker", ...kinds, unit]) t.order(k);
    for (const k of kinds) assert(t.placed().grow!.done.some((d) => d.kind === k), k);
    assertEquals(capacityOf(def(id), t.placed()), def(id).capacity! + 2 * each);
    const relay = t.part("relay");
    assert(placesOf(def("relay"), relay) > 0, "carriers work from it");
    if (id === "grow_store2") {
      const lamp = t.part("lamp"), at = lamp.cells.at(-1)!;
      assert(isLit(t.state(), rules, { ...t.placed(), id: -1, part: undefined, cells: [at], x: at.x, y: at.y }));
    }
  });

  Deno.test(`${id}: grows to its full size`, () => {
    for (const seed of [1, 9]) {
      const t = game(id, seed), max = t.g.max;
      const count = () => t.placed().grow!.done.reduce((n, d) => n + d.n, 0);
      for (let i = 0; count() < max && i < max * 2; i++) {
        const done = t.placed().grow!.done, room = growRoom(t.g, done, [], t.state().unlocks);
        // yards as soon as they may, then storage, then the rest in turn
        const k = ["yard", unit].find((k) => room.next.includes(k)) ?? room.next[i % room.next.length];
        t.order(k);
      }
      assertEquals(count(), max, `seed ${seed}: ${JSON.stringify(t.placed().grow!.done)}`);
    }
  });
}
