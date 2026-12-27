/** The storage places (grow_store1, grow_store2): real rules, real generator. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { STORES1_KINDS, STORES2_KINDS } from "../../generator/building/grow/stores12Kinds.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { placesOf } from "../conf.ts";
import { growMissing, growRoom } from "../growing.ts";
import type { GrowAnswer, GrowAsk, GrowCell } from "../growTypes.ts";
import { capacityByAge, capacityOf } from "../levels.ts";
import { isLit } from "../light.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState, Placed, WorldView } from "../types.ts";
import { oldHut } from "./helpers.ts";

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

Deno.test("the storage rules hold: capacities are whole stacks of 60", () => {
  assertEquals(problems.filter((p) => p.includes("store")), []);
  for (const id of ["grow_store1", "grow_store2", "grow_stone", "grow_store4"]) {
    const b = def(id);
    assertEquals([b.role, b.capacity! % 60, ...b.grows!.kinds.map((k) => (k.gives?.capacity ?? 0) % 60)].filter((v) => v !== 0), ["depot"]);
  }
  const house = rules.unlocks.find((u) => u.id === "charpente")!;
  assert(![...house.needs ?? [], ...house.group ?? []].includes("grenier"));
});

Deno.test("the storage units cannot go past what the yards allow", () => {
  for (const [id, kind] of [["grow_store1", "reserve"], ["grow_store2", "granary"]]) {
    const g = def(id).grows!, known = ["grenier", "lampes", "piece_loft", "piece_well", "piece_well_flower"];
    const limit = (yards: number) => growRoom(g, [{ kind: "yard", n: yards }, { kind, n: 5 * (yards + 1) }], [], known).kinds.find((k) => k.id === kind)!;
    assert(!growRoom(g, [{ kind, n: 2 }], [], known).next.includes(kind), "no yard: two only, the first tier");
    assert(growRoom(g, [{ kind, n: 2 }, { kind: "yard", n: 1 }, { kind: "bench", n: 1 }], [], known).next.includes(kind), "a yard: more");
    assert(!limit(1).can);
    // decor never stands in the way of storage
    assert(growRoom(g, [{ kind: "yard", n: 3 }, { kind: "bench", n: 3 }, { kind: "fence", n: 4 }], [], known).next.includes(kind));
  }
});

for (const [id, unit, more] of [["grow_store1", "reserve", 240], ["grow_store2", "granary", 1380]] as const) {
  Deno.test(`${id}: every kind grows and does its job`, () => {
    const t = game(id, 5), kinds = t.g.kinds.map((k) => k.id);
    // the tall granary comes with the second tier, after three storages
    for (const k of ["yard", ...kinds.filter((k) => k !== "loft"), unit, ...kinds.filter((k) => k === "loft")]) t.order(k);
    for (const k of kinds) assert(t.placed().grow!.done.some((d) => d.kind === k), k);
    // two of the storage kind (five in age 2: stacks, a reserve, two granaries and a tall one)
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
  assertEquals(def("grow_store1").grows!.kinds.filter((k) => !k.way).map((k) => k.id), ["yard", "reserve", "bench", "well"]);
  rules.builds.find((b) => b.id === "carpenter")!.hidden = undefined; // a lone carpenter, as in older games
  const t = game("grow_store2", 3);
  for (const k of ["yard", "relay"]) t.order(k);
  assertEquals(placesOf(def("relay"), t.part("relay")), 2);
  for (const k of ["bench", "lamp", "relay"]) t.order(k);
  const relay = t.part("relay");
  assertEquals(placesOf(def("relay"), relay), 4);
  // five people housed by a path, a woodpile, and a pine post's worth of wood to bring in
  const homes = [-18, -20, -22, -24, -26].map((x) => oldHut(t.state(), x, -1));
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
  s.placed.push({ ...of, id: s.nextId++, build: "relay", part: { of: of.id, kind: "relay", n: 1 }, grow: undefined, conf: undefined });
  t.step();
  assertEquals(placesOf(def("relay"), t.part("relay")), 0);
});

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const around = (k: string) => {
  const [x, y] = k.split(",").map(Number);
  return SIDES.map(([dx, dy]) => `${x + dx},${y + dy}`);
};

/** The cells of `all` joined to `start`, side by side. */
function joined(all: ReadonlySet<string>, start: string): Set<string> {
  const out = new Set([start]);
  for (const k of out) for (const n of around(k)) if (all.has(n)) out.add(n);
  return out;
}

type Answer = Extract<GrowAnswer, { ok: true }>;
const TILES: Record<string, Readonly<Record<string, { w: number; d: number }>>> = { grow_store1: STORES1_KINDS, grow_store2: STORES2_KINDS };

/** Every unit stands whole, nothing on another, and each is walked to from the gate. */
function sound(id: string, res: Answer, list: readonly string[], what: string) {
  const g = def(id).grows!, name = (c: GrowCell) => res.names[c[2]], cell = (c: GrowCell) => `${c[0]},${c[1]}`;
  const stands = res.grown.filter((c) => name(c) !== "HouseStart");
  assertEquals(new Set(res.grown.map(cell)).size, res.grown.length, `${what}: no overlap`);
  assert(res.grown.every(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) <= g.reach), `${what}: inside the reach`);
  // each unit is its own block: so many tiles of its name, and as many blocks as units
  for (const k of new Set(list)) {
    const kind = TILES[id][g.kinds.find((q) => q.id === k)!.target], target = g.kinds.find((q) => q.id === k)!.target;
    const own = stands.filter((c) => new RegExp(`^${target}(Lone\\d|[ABC])`, "i").test(name(c))), units = list.filter((u) => u === k).length;
    const per = g.kinds.find((q) => q.id === k)!.group ?? 1;
    if (per > 1) assert(own.length >= units && own.length <= units * per, `${what}: ${own.length} ${k} for ${units} units`);
    else assertEquals(own.length, units * kind.w * kind.d, `${what}: no ${k} lost`);
  }
  const solid = new Set(stands.filter((c) => !/^(Patio|Ground|Core)/.test(name(c))).map(cell));
  const open = new Set([...res.grown, ...res.closed].map(cell).filter((k) => !solid.has(k)));
  const walked = joined(open, "0,0");
  // every block, by its first tile: somebody comes to one of its tiles
  for (const c of stands.filter((c) => /(Lone0|[ABC])$/.test(name(c)) && !/^(Patio|Core)/.test(name(c)))) {
    const [a, b] = [name(c).replace(/0$/, ""), /Lone0$/.test(name(c)) ? 4 : 1];
    const block = b === 1 ? [cell(c)] : [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => {
      for (let q = 0; q < c[3]; q++) [x, y] = [-y, x];
      return `${c[0] + x},${c[1] + y}`;
    });
    assert(block.some((k) => around(k).some((n) => walked.has(n))), `${what}: ${a} at ${cell(c)} is shut in`);
  }
}

Deno.test("a storage is a set of small stores apart: each whole, walked to, and what stands never moves", () => {
  for (const [id, kinds] of [["grow_store1", ["reserve"]], ["grow_store2", ["granary", "reserve"]]] as const) {
    const g = def(id).grows!, config = normalizeConfig(structuredClone(BUILDINGS[g.config]));
    for (const seed of [1, 7, 23]) {
      // 14 orders, a yard for five storages; in age 2 a relay too
      const list = Array.from({ length: 14 }, (_, i) => i % 5 === 0 ? "yard" : i === 9 ? "bench" : i === 11 ? "well" : i === 3 && id === "grow_store2" ? "relay" : kinds[i % kinds.length]);
      const units = list.map((kind) => g.kinds.find((k) => k.id === kind)!).map((k) => ({ target: k.target, bias: "radial" as const, targetFirst: true, steps: k.steps, group: k.group }));
      const ask = { config: g.config, seed, blocked: [], reach: g.reach };
      let one = grow(config, { ...ask, units: [] });
      for (const unit of units) {
        assert(one.ok);
        const before: Answer = one;
        one = grow(config, { ...ask, units: [unit], from: { names: before.names, grown: before.grown, closed: before.closed, done: [] } });
        assert(one.ok);
        assertEquals(one.grown.slice(0, before.grown.length), before.grown, "what stands never moves");
      }
      assert(one.ok);
      sound(id, one, list, `${id} ${seed}`);
    }
  }
});

/** Orders of `n` things the rules allow, mostly storage: a yard when the storage asks, one thing in five. */
function orders(id: string, n: number): string[] {
  const g = def(id).grows!, out: string[] = [];
  const storage = id === "grow_store1" ? ["reserve"] : ["granary", "reserve", "stock", "loft"];
  const things = id === "grow_store1" ? ["bench", "well"] : ["relay", "bench", "lamp", "well"];
  for (let i = 0; out.length < n; i++) {
    const next = growRoom(g, out.map((kind) => ({ kind, n: 1 })), [], ["grenier", "lampes", "piece_loft", "piece_well", "piece_well_flower"]).next;
    const turn = (list: string[]) => list.map((_, j) => list[(i + j) % list.length]).find((k) => next.includes(k));
    out.push((i % 5 === 3 ? turn(things) : undefined) ?? turn(storage) ?? (next.includes("yard") ? "yard" : turn(things) ?? next[0]));
  }
  return out;
}

/** Grows the orders one at a time. */
function raise(id: string, list: string[], seed: number, each: (res: Extract<GrowAnswer, { ok: true }>, i: number) => void) {
  const g = def(id).grows!, config = normalizeConfig(structuredClone(BUILDINGS[g.config]));
  const start = grow(config, { config: g.config, seed, blocked: [], reach: g.reach, units: [] });
  assert(start.ok);
  let res: Extract<GrowAnswer, { ok: true }> = start;
  list.forEach((kind, i) => {
    const k = g.kinds.find((k) => k.id === kind)!;
    const next = grow(config, {
      config: g.config, seed, blocked: [], reach: g.reach,
      units: [{ target: k.target, bias: "radial", targetFirst: true, steps: k.steps, group: k.group }],
      from: { names: res.names, grown: res.grown, closed: res.closed, done: [] },
    });
    assert(next.ok, `${id} ${seed}: order ${i} (${kind})`);
    res = next;
    each(res, i);
  });
}

Deno.test("the tall granary comes with the second tier, and a few only", () => {
  const g = def("grow_store2").grows!;
  assertEquals(g.tiers!.map((t) => t.most.loft), [0, 1, 3, 5]);
  assert(!growRoom(g, [{ kind: "granary", n: 2 }], [], ["grenier", "piece_loft"]).next.includes("loft"), "not before three storages");
  assert(growRoom(g, [{ kind: "granary", n: 2 }, { kind: "reserve", n: 1 }], [], ["grenier", "piece_loft"]).next.includes("loft"));
  const full = orders("grow_store2", g.max);
  assertEquals(full.filter((k) => k === "loft").length, 5);
});

Deno.test("a tall granary holds 480 more, for the goods of age 2", () => {
  const t = game("grow_store2", 5);
  for (const k of ["yard", "granary", "stock", "reserve"]) t.order(k);
  const before = capacityByAge(def("grow_store2"), t.placed());
  t.order("loft");
  const after = capacityByAge(def("grow_store2"), t.placed());
  assertEquals(after.map((c) => c.age), [1, 2]);
  assertEquals(capacityOf(def("grow_store2"), t.placed()), def("grow_store2").capacity! + 120 + 180 + 300 + 480);
  assertEquals(after[1].places, before[1].places + 480);
  assertEquals(after[0], before[0]);
});

Deno.test("a storage stays sound up to its full size, every order finding room", () => {
  for (const id of ["grow_store1", "grow_store2"]) {
    const g = def(id).grows!, list = orders(id, g.max);
    for (const seed of [1, 7, 23]) raise(id, list, seed, (res, i) => sound(id, res, list.slice(0, i + 1), `${id} ${seed} order ${i}`));
  }
});
