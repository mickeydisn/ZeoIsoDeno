/** The storage places (grow_store1, grow_store2): real rules, real generator. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { FAMILIES } from "../../generator/building/grow/quarters/quarters.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { placesOf } from "../conf.ts";
import { growMissing } from "../growing/pay.ts";
import type { GrowAnswer, GrowAsk, GrowCell } from "../growing/types.ts";
import { capacityByAge, capacityOf } from "../sites/levels.ts";
import { isLit } from "../day/light.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState, Placed, WorldView } from "../types.ts";
import { oldHut } from "./helpers.ts";
import { roomOf, wayTo } from "./growGame.ts";
import { roomContext } from "../quarters/room.ts";
import { growRoom } from "../growing/room.ts";
import { kindAllowed } from "../rules/ageBands.ts";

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
  /** `order`, with what the rules ask before ordered first. */
  const bring = (kind: string) => {
    for (let i = 0; i < 12; i++) {
      const next = wayTo(s, rules, placed(), kind) ?? kind;
      order(next);
      if (next === kind) return;
    }
  };
  const put = (b: string, x: number, y: number) => {
    fill();
    act({ type: "move", x: x + 1, y });
    act({ type: "place", build: b, x, y, r: 0, cells: [{ x, y }] });
    const id = s.placed.at(-1)!.id;
    act({ type: "work", id, dt: 1000 });
    return id;
  };
  return { g, order, bring, room: () => roomOf(s, rules, placed()), step, act, put, placed, state: () => s, part: (k: string): Placed => s.placed.find((p) => p.part?.of === id && p.part.kind === k)! };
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

Deno.test("the storage places are those of the start, and more for each yard; decor takes none", () => {
  for (const [id, kind] of [["grow_store1", "reserve"], ["grow_store2", "granary"]]) {
    const g = def(id).grows!, level = g.levels![0], yard = g.kinds.find((k) => k.id === "yard")!.places!, at = roomContext({ ...newGame(rules), age: 2 }, rules)!;
    const room = (done: { kind: string; n: number }[]) => growRoom(g, done, [], ["grenier", "lampes"], g.sizes![0], at);
    const full = [{ kind, n: level.start }];
    assert(!room(full).next.includes(kind), `${id}: no yard, its own places only`);
    assert(room(full).next.includes("bench"), "decor and seats stand with no place");
    assert(room([...full, { kind: "yard", n: 1 }]).next.includes(kind), `${id}: a yard, more`);
    assert(!room([{ kind, n: level.start + yard }, { kind: "yard", n: 1 }]).next.includes(kind), `${id}: the yard's places taken`);
  }
});

for (const [id, unit] of [["grow_store1", "reserve"], ["grow_store2", "granary"]] as const) {
  Deno.test(`${id}: every kind grows and does its job`, () => {
    const t = game(id, 5), kinds = t.g.kinds.filter((k) => !k.free && kindAllowed(rules, def(id), k)).map((k) => k.id);
    for (const k of ["yard", ...kinds, unit]) t.bring(k);
    for (const k of kinds) assert(t.placed().grow!.done.some((d) => d.kind === k), k);
    // the places of the start and those of each unit
    const more = t.placed().grow!.done.reduce((n, d) => n + d.n * (t.g.kinds.find((k) => k.id === d.kind)!.gives?.capacity ?? 0), 0);
    assert(more > 0);
    assertEquals(capacityOf(def(id), t.placed()), def(id).capacity! + more);
    // every place is told in the list of the window, whether by age or by the things a block takes
    assertEquals(capacityByAge(def(id), t.placed()).reduce((n, c) => n + c.places, 0), capacityOf(def(id), t.placed()));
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
        const room = t.room();
        // storage while there is a place, then a yard for more, then the rest in turn
        const k = [unit, "yard"].find((k) => room.next.includes(k)) ?? room.next[i % room.next.length];
        t.order(k);
      }
      assertEquals(count(), max, `seed ${seed}: ${JSON.stringify(t.placed().grow!.done)}`);
    }
  });
}

Deno.test("age 1 has no carriers; in age 2 the relay of a store brings two, and they carry", () => {
  rules.builds.find((b) => b.id === "carpenter")!.hidden = undefined; // a lone carpenter, as in older games
  const t = game("grow_store2", 3);
  for (const k of ["yard", "relay"]) t.order(k);
  const hands = placesOf(def("relay"), t.part("relay"));
  assert(hands > 0);
  // a relay takes one of the places the size and the courts give, like any block of work
  const places = t.room().quarter!.places;
  assertEquals(t.room().kinds.find((k) => k.id === "relay")!.can, places.used < places.max);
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
  assertEquals(at().length, hands);
  // planks waiting at a workshop, for them to bring to the reserves
  const post = t.put("carpenter", -34, 1);
  t.state().placed.find((p) => p.id === post)!.store = [{ id: "plank", n: 8 }];
  let carried = false;
  for (let i = 0; i < 1200 && !carried; i++) t.step(), carried = at().some((z) => z.carry?.id === "plank");
  assert(carried, `the relay's people carry: ${JSON.stringify(at().map((z) => [z.phase, z.why]))}`);
});

Deno.test("the first depot has carriers of its own: they bring the things of age 1", () => {
  const t = game("grow_store1", 3);
  t.order("yard");
  const s = t.state(), of = t.placed();
  s.placed.push({ ...of, id: s.nextId++, build: "relay", part: { of: of.id, kind: "relay", n: 1 }, grow: undefined, conf: undefined });
  t.step();
  assertEquals(placesOf(def("relay"), t.part("relay")), 2);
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
const TILES: Record<string, Readonly<Record<string, { w: number; d: number; how?: string }>>> = { grow_store1: FAMILIES.store1.own, grow_store2: FAMILIES.store2.own };

/** Every unit stands whole, nothing on another, and each is walked to from the gate. */
function sound(id: string, res: Answer, list: readonly string[], what: string) {
  const g = def(id).grows!, name = (c: GrowCell) => res.names[c[2]], cell = (c: GrowCell) => `${c[0]},${c[1]}`;
  const stands = res.grown.filter((c) => name(c) !== "HouseStart");
  assertEquals(new Set(res.grown.map(cell)).size, res.grown.length, `${what}: no overlap`);
  assert(res.grown.every(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) <= g.reach), `${what}: inside the reach`);
  // each unit is its own block: so many tiles of its name, and as many blocks as units
  for (const k of new Set(list)) {
    const kind = TILES[id][g.kinds.find((q) => q.id === k)!.target], target = g.kinds.find((q) => q.id === k)!.target;
    const own = stands.filter((c) => new RegExp(`^${target}(Lone\\d|[ABC]|Head|Tail|Line|Door|Bend|Notch)`, "i").test(name(c))), units = list.filter((u) => u === k).length;
    const per = g.kinds.find((q) => q.id === k)!.group ?? 1;
    if (per > 1) assert(own.length >= units && own.length <= units * per, `${what}: ${own.length} ${k} for ${units} units`);
    // a store two tiles wide lengthens its house by one row or two
    else if (kind.how === "slim") assert(own.length >= units * 2 && own.length <= units * 4, `${what}: ${own.length} tiles for ${units} ${k}`);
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
  const storage = id === "grow_store1" ? ["reserve"] : ["granary", "reserve", "stock"];
  const things = id === "grow_store1" ? ["bench", "well"] : ["relay", "bench", "lamp", "well"];
  for (let i = 0; out.length < n; i++) {
    const next = growRoom(g, out.map((kind) => ({ kind, n: 1 })), [], ["grenier", "lampes", "piece_well", "piece_well_flower"]).next;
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

Deno.test("a storage stays sound up to its full size, every order finding room", () => {
  for (const id of ["grow_store1", "grow_store2"]) {
    const g = def(id).grows!, list = orders(id, g.max);
    for (const seed of [1, 7, 23]) raise(id, list, seed, (res, i) => sound(id, res, list.slice(0, i + 1), `${id} ${seed} order ${i}`));
  }
});
