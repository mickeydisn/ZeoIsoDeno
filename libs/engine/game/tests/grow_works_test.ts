/** Les ateliers de la cité (grow_craft4): growth, trades, the places of the halls, the windmill, locks, save, removal. */
import { assert, assertEquals } from "@std/assert";
import { CRAFT_KINDS } from "../../generator/building/grow/craftsKinds.ts";
import { placesOf, usualOf, wantedOf } from "../conf.ts";
import { growCost } from "../growing.ts";
import { boostOf } from "../effects.ts";
import { parse, serialize } from "../save.ts";
import { reduce } from "../state.ts";
import type { GameState, Placed, WorldView } from "../types.ts";
import { def, game, problems, rules } from "./growGame.ts";

// les bâtiments seuls d'avant les quartiers : toujours là dans les parties d'alors
for (const b of rules.builds.filter((b) => ["papermill", "sandwasher", "saltworks"].includes(b.id))) delete b.hidden;

const works = def("grow_craft4"), kinds = works.grows!.kinds, TRADES = kinds.filter((k) => k.gives?.work && k.id !== "mill4");
const partIn = (s: GameState, of: number, kind: string) => s.placed.find((p) => p.part?.of === of && p.part.kind === kind)!;
const crewed = (id: number, job: number) => ({ id, name: `n${id}`, home: null, job, depot: null, phase: "work", x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null }) as unknown as GameState["citizens"][number];

/** The works at 0,0 with these pieces grown. */
function start(...list: string[]) {
  const t = game(4), id = t.put("grow_craft4", 0, 0);
  t.finish(id);
  for (const k of list) t.order(id, k);
  return { t, id, part: (kind: string) => partIn(t.s, id, kind) };
}

Deno.test("works: every piece of the rules is one of the layout and works as the layout says", () => {
  assertEquals(problems, []);
  // and the great place of the age, where nobody works
  // the free ways are no pieces of the layout: exactly these two, on paths, with no price and nothing given
  assertEquals(kinds.filter((k) => k.way).map((k) => [k.id, k.way, k.target, k.cost, k.gives]), [["plaza4", "plaza", "path", [], undefined], ["wideway4", "wide", "path", [], undefined]]);
  assertEquals(kinds.filter((k) => !k.way).map((k) => k.target).sort(), [...Object.keys(CRAFT_KINDS), "works"].sort());
  for (const k of kinds.filter((k) => !k.way && k.id !== "works")) assertEquals(k.gives?.work?.build, CRAFT_KINDS[k.target].work, k.id);
  assertEquals([works.age, works.grows!.max, works.grows!.reach, works.grows!.first], [4, 36, 21, "hall4"]);
  // the trades of the ages before cost and wait as in their own building
  for (const k of kinds.filter((k) => CRAFT_KINDS[k.id]?.age < 4)) {
    const own = def(`grow_craft${CRAFT_KINDS[k.id].age}`).grows!.kinds.find((q) => q.id === k.id.slice(0, -1))!;
    assertEquals([k.cost, k.unlock, k.gives, k.name], [own.cost, own.unlock, own.gives, own.name], k.id);
  }
});

Deno.test("works: they start with their court and a hall, each trade grows and makes its goods", () => {
  const { t, id, part } = start();
  assertEquals(t.at(id).grow!.done, [{ kind: "hall4", n: 1 }]);
  t.at(id).level = 3;
  // room for a trade of each sort: small things between
  const more = ["hall4", "canteen4", "crane4", "thing4"], open = (k: string) => reduce(t.s, { type: "growOrder", id, units: [{ kind: k, n: 1 }] }, rules).events.every((e) => e.type !== "refused");
  for (const k of ["mill4", ...TRADES.map((k) => k.id)]) {
    while (!open(k)) t.order(id, more.find(open)!);
    t.order(id, k);
  }
  for (const k of TRADES) {
    const p = part(k.id);
    assert(p, k.id);
    if (k.gives!.work!.worked) continue; // a table: worked by its recipes
    const w = def(k.gives!.work!.build).workshop!;
    p.input = w.in.map((i) => ({ ...i })), p.store = [];
    t.s.citizens = [crewed(900, p.id)];
    for (let i = 0; i < 200 && !part(k.id).store.length; i++) t.act({ type: "tick", dt: 0.5 });
    assertEquals(part(k.id).store.map((x) => x.id), [w.out[0].id], k.id);
    assertEquals(boostOf(t.s, rules, part(k.id)), 0.5, k.id);
  }
});

Deno.test("works: a trade in them asks for no river, a single workshop still does", () => {
  const { t, id } = start(), dry = { near: () => [], water: () => false } as unknown as WorldView;
  t.fill();
  for (const build of ["papermill", "sandwasher", "saltworks"]) {
    assert(reduce(t.s, { type: "place", build, x: 3, y: -4, r: 0, cells: [{ x: 3, y: -4 }] }, rules, dry).events.some((e) => e.type === "refused" && e.reason === "need_water"), build);
  }
  for (const kind of ["paper4", "sand4", "salt4"]) assert(!reduce(t.s, { type: "growOrder", id, units: [{ kind, n: 1 }] }, rules, dry).events.some((e) => e.type === "refused"), kind);
});

Deno.test("works: a place for each unit of a trade, and one more from each hall, for one trade or another", () => {
  const { t, id, part } = start("paper4", "book4", "hall4"), of = (k: string) => part(k), d = (k: string) => def(of(k).build);
  const places = () => ["paper4", "book4"].map((k) => placesOf(d(k), of(k)));
  assertEquals(places(), [3, 3]);
  assertEquals(["paper4", "book4"].map((k) => [usualOf(d(k), of(k)), wantedOf(d(k), of(k))]), [[1, 1], [1, 1]]);
  t.act({ type: "configure", id: of("paper4").id, set: { crew: 2 } });
  assertEquals(places(), [3, 2]);
  t.act({ type: "configure", id: of("book4").id, set: { crew: 2 } });
  assertEquals([...places(), wantedOf(d("paper4"), of("paper4")), wantedOf(d("book4"), of("book4"))], [2, 2, 2, 2]);
  assert(reduce(t.s, { type: "configure", id: of("paper4").id, set: { crew: 3 } }, rules).events.some((e) => e.type === "refused"));
  // kept by a save
  const back = parse(serialize(t.s)).state!;
  assertEquals(back.placed.filter((p) => p.part).map((p) => [p.part, p.conf]), t.s.placed.filter((p) => p.part).map((p) => [p.part, p.conf]));
  assertEquals(back.placed.find((p) => p.id === id)!.grow, t.at(id).grow);
  // a hall taken down takes its place with it, a trade its part
  t.act({ type: "growRemove", id, units: [0] });
  for (let i = 0; i < 4; i++) t.step();
  assertEquals(t.at(id).grow!.done.find((x) => x.kind === "hall4")?.n, 1);
  assertEquals(places(), [2, 1]);
  assertEquals([of("paper4").conf?.crew, of("book4").conf?.crew], [2, undefined]);
  const units = t.at(id).grow!.done.flatMap((x) => Array(x.n).fill(x.kind));
  t.act({ type: "growRemove", id, units: [units.indexOf("paper4")] });
  for (let i = 0; i < 4; i++) t.step();
  assertEquals([part("paper4"), placesOf(d("book4"), of("book4"))], [undefined, 2]);
});

Deno.test("works: the mill helps its own trades wherever they stand and the workshops within 6 tiles, once", () => {
  const { t, id, part } = start("paper4", "hall4", "thing4", "book4", "mill4"), mill = part("mill4");
  const mid = (p: Placed) => ({ x: p.cells.reduce((n, c) => n + c.x, 0) / p.cells.length, y: p.cells.reduce((n, c) => n + c.y, 0) / p.cells.length }), m = mid(mill);
  part("paper4").cells = [{ x: Math.round(m.x) + 15, y: Math.round(m.y) }];
  assertEquals(boostOf(t.s, rules, part("paper4")), 0.5);
  const alone = (x: number, build = "bindery") => ({ ...part("book4"), id: 7000 + x, part: undefined, build, x, y: Math.round(m.y), cells: [{ x: Math.round(m.x) + x, y: Math.round(m.y) }] }) as Placed;
  const near = alone(5), far = alone(9);
  t.s.placed.push(near, far);
  assertEquals([boostOf(t.s, rules, near), boostOf(t.s, rules, far)], [0.5, 0]);
  t.s.placed.push(alone(4, "windmill"));
  assertEquals([boostOf(t.s, rules, near), boostOf(t.s, rules, part("paper4"))], [0.5, 0.5]);
  // taken down, it helps no more
  const units = t.at(id).grow!.done.flatMap((x) => Array(x.n).fill(x.kind));
  t.s.placed = t.s.placed.filter((p) => p.id < 7000);
  t.act({ type: "growRemove", id, units: [units.indexOf("mill4")] });
  for (let i = 0; i < 4; i++) t.step();
  assertEquals([part("mill4"), boostOf(t.s, rules, part("book4"))], [undefined, 0]);
});

Deno.test("works: the pieces wait for their research only", () => {
  const { t, id } = start("paper4", "thing4", "book4");
  t.s.unlocks = ["manufacture", "ateliers_cite"]; // the big pieces wait for their own research
  const ask = (kind: string) => reduce(t.s, { type: "growOrder", id, units: [{ kind, n: 1 }] }, rules).events.flatMap((e) => e.type === "refused" ? [e.reason] : [])[0];
  assertEquals(["sand4", "salt4", "cone4", "steel4", "mill4", "hall4", "book4", "canteen4"].map(ask), [...Array(5).fill("grow_locked"), undefined, undefined, "grow_locked"]);
  t.s.unlocks.push("moulin_vent");
  assertEquals([ask("mill4"), ask("steel4")], [undefined, "grow_locked"]);
  assertEquals(growCost(works.grows!, [{ kind: "mill4", n: 1 }], []), def("windmill").cost);
});
