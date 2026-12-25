/** The storage places (grow_store1, grow_store2): real rules, real generator. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { placesOf } from "../conf.ts";
import { growCrew, growMissing, growRoom } from "../growing.ts";
import type { GrowAsk } from "../growTypes.ts";
import { capacityByAge, capacityOf } from "../levels.ts";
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
  const put = (b: string, x: number, y: number) => {
    fill();
    act({ type: "move", x: x + 1, y });
    act({ type: "place", build: b, x, y, r: 0, cells: [{ x, y }] });
    const id = s.placed.at(-1)!.id;
    act({ type: "work", id, dt: 1000 });
    return id;
  };
  return { g, order, step, act, put, placed, state: () => s, part: (k: string): Placed => s.placed.find((p) => p.part?.of === id && p.part.kind === k)! };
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
    const limit = (yards: number) => growRoom(g, [{ kind: "yard", n: yards }, { kind, n: 5 * (yards + 1) }]).kinds.find((k) => k.id === kind)!;
    assert(!growRoom(g, [{ kind, n: 2 }]).next.includes(kind), "no yard: two only, the first tier");
    assert(growRoom(g, [{ kind, n: 2 }, { kind: "yard", n: 1 }, { kind: "bench", n: 1 }]).next.includes(kind), "a yard: more");
    assert(!limit(1).can);
    // decor never stands in the way of storage
    assert(growRoom(g, [{ kind: "yard", n: 3 }, { kind: "bench", n: 3 }, { kind: "fence", n: 4 }]).next.includes(kind));
  }
});

for (const [id, unit, more] of [["grow_store1", "reserve", 80], ["grow_store2", "granary", 240]] as const) {
  Deno.test(`${id}: every kind grows and does its job`, () => {
    const t = game(id, 5), kinds = t.g.kinds.map((k) => k.id);
    for (const k of ["yard", ...kinds, unit]) t.order(k);
    for (const k of kinds) assert(t.placed().grow!.done.some((d) => d.kind === k), k);
    // two of the storage kind (three in age 2: a reserve and two granaries)
    assertEquals(capacityOf(def(id), t.placed()), def(id).capacity! + more);
    assertEquals(capacityByAge(def(id), t.placed()).map((c) => c.age), id === "grow_store1" ? [1] : [1, 2]);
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

Deno.test("age 1 has no carriers; in age 2 each relay brings two, and they carry", () => {
  assertEquals(def("grow_store1").grows!.kinds.map((k) => k.id), ["yard", "reserve", "bench", "well"]);
  const t = game("grow_store2", 3);
  for (const k of ["yard", "relay"]) t.order(k);
  assertEquals(placesOf(def("relay"), t.part("relay")), 2);
  for (const k of ["bench", "lamp", "relay"]) t.order(k);
  const relay = t.part("relay");
  assertEquals([placesOf(def("relay"), relay), growCrew(t.state(), rules, t.placed().id).total], [4, 4]);
  // five people housed by a path, a woodpile, and a pine post's worth of wood to bring in
  const homes = [-18, -20, -22, -24, -26].map((x) => t.put("hut", x, -1));
  t.put("woodpile", -30, 1);
  t.act({ type: "path", tiles: Array.from({ length: 34 + Math.min(...t.placed().cells.filter((c) => c.y === 0).map((c) => c.x)) }, (_, i) => ({ x: i - 34, y: 0 })), on: true });
  const s = t.state();
  for (const home of homes) {
    const n = s.nextId++;
    s.citizens.push({ id: n, name: `n${n}`, home, job: null, depot: null, phase: "idle", x: -18, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null });
  }
  for (let i = 0; i < 40; i++) t.step();
  const at = () => t.state().citizens.filter((z) => z.job === t.part("relay").id);
  assertEquals(at().length, 4);
  // planks waiting at a workshop, for them to bring to the reserves
  const post = t.put("carpenter", -34, 1);
  t.state().placed.find((p) => p.id === post)!.store = [{ id: "plank", n: 8 }];
  let carried = false;
  for (let i = 0; i < 1200 && !carried; i++) t.step(), carried = at().some((z) => z.carry?.id === "plank");
  assert(carried, `the relay's people carry: ${JSON.stringify(at().map((z) => [z.phase, z.why]))}`);
});

Deno.test("a relay of the first depot, in a save of before, stands with nobody", () => {
  const t = game("grow_store1", 3);
  t.order("yard");
  const s = t.state(), of = t.placed();
  s.placed.push({ ...of, id: s.nextId++, build: "relay", part: { of: of.id, kind: "relay", n: 1, crew: 2 }, grow: undefined, conf: undefined });
  t.step();
  assertEquals(placesOf(def("relay"), t.part("relay")), 0);
});

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];

Deno.test("a storage is one dense body with a small forecourt, at every size", () => {
  for (const [id, kinds, least] of [["grow_store1", ["reserve"], 75], ["grow_store2", ["granary", "reserve"], 68]] as const) {
    const g = def(id).grows!;
    for (const seed of [1, 7, 23]) {
      // 14 orders, a yard for five storages
      const units = Array.from({ length: 14 }, (_, i) => i % 5 === 0 ? "yard" : i === 9 ? "bench" : i === 11 ? "well" : kinds[i % kinds.length])
        .map((kind) => g.kinds.find((k) => k.id === kind)!)
        .map((k) => ({ target: k.target, bias: "radial" as const, targetFirst: true, steps: k.steps }));
      const res = grow(normalizeConfig(structuredClone(BUILDINGS[g.config])), { config: g.config, seed, units, blocked: [], reach: g.reach });
      assert(res.ok);
      const named = (re: RegExp, cells = res.grown) => new Set(cells.filter((t) => re.test(res.names[t[2]])).map((t) => `${t[0]},${t[1]}`));
      const body = named(/^(Reserve|Granary)/), inside = new Set([...res.grown, ...res.closed].filter((t) => !/^(Fence|Prop)/.test(res.names[t[2]])).map((t) => `${t[0]},${t[1]}`));
      const one = new Set([[...body][0]]);
      for (const k of one) {
        const [x, y] = k.split(",").map(Number);
        for (const [dx, dy] of SIDES) if (body.has(`${x + dx},${y + dy}`)) one.add(`${x + dx},${y + dy}`);
      }
      assertEquals(one.size, body.size, `${id} ${seed}: one body`);
      const share = 100 * body.size / inside.size;
      assert(share >= least, `${id} ${seed}: storage covers ${share.toFixed(0)} %`);
      const gates = named(/^FenceGate$/, res.closed).size;
      assert(gates >= 1 && gates <= 2, `${id} ${seed}: ${gates} gates`);
    }
  }
});
