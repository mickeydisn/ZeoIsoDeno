/** Les ateliers de la cité (grow_craft4): growth, trades, the places of the halls, the windmill, locks, save, removal. */
import { assert, assertEquals } from "@std/assert";
import { FAMILIES } from "../../generator/building/grow/quarters/quarters.ts";
import { placesOf, usualOf, wantedOf } from "../conf.ts";
import { growCost } from "../growing/lookup.ts";
import { boostOf } from "../research/effects.ts";
import { partBonus } from "../quarters/bonus.ts";
import { parse, serialize } from "../saves/save.ts";
import { reduce } from "../state.ts";
import type { GameState, Placed, WorldView } from "../types.ts";
import { def, game, problems, rules } from "./growGame.ts";

// les bâtiments seuls d'avant les quartiers : toujours là dans les parties d'alors
for (const b of rules.builds.filter((b) => ["papermill", "sandwasher", "saltworks"].includes(b.id))) delete b.hidden;

const works = def("grow_craft4"), kinds = works.grows!.kinds.filter((k) => !k.free), TRADES = kinds.filter((k) => k.gives?.work && k.id !== "mill4");
const partIn = (s: GameState, of: number, kind: string) => s.placed.find((p) => p.part?.of === of && p.part.kind === kind)!;
const crewed = (id: number, job: number) => ({ id, name: `n${id}`, home: null, job, depot: null, phase: "work", x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null }) as unknown as GameState["citizens"][number];

// every trade in one quarter, to see each work: the branches and trades of a quarter have their own tests
works.grows!.levels = works.grows!.levels!.map(({ start }) => ({ start }));
rules.settings.quarters!.neighbours.craft = undefined;
/** The speed the blocks of its quarter give a part (0.3: 30 %). */
const helped = (s: GameState, p: Placed) => partBonus(s, rules, p, "speed");

/** The works at 0,0 with these pieces grown. */
function start(...list: string[]) {
  const t = game(4), id = t.put("grow_craft4", 0, 0);
  t.finish(id);
  for (const k of list) t.bring(id, k);
  return { t, id, part: (kind: string) => partIn(t.s, id, kind) };
}

Deno.test("works: every piece of the rules is one of the layout and works as the layout says", () => {
  assertEquals(problems, []);
  // and the great place of the age, where nobody works
  // the free ways are no pieces of the layout: exactly these two, on paths, with no price and nothing given
  assertEquals(kinds.filter((k) => k.way).map((k) => [k.id, k.way, k.target, k.cost, k.gives]), [["plaza4", "plaza", "path", [], undefined], ["wideway4", "wide", "path", [], undefined]]);
  assertEquals(kinds.filter((k) => !k.way && k.id !== "works" && !FAMILIES.craft4.own[k.target]).map((k) => k.id), []);
  // a block without a role is a trade; a court, a rest or a decor works for nobody
  for (const k of kinds.filter((k) => !k.way && !k.role)) assertEquals(k.gives?.work?.build, FAMILIES.craft4.own[k.target].work, k.id);
  assertEquals([works.age, works.grows!.max, works.grows!.reach, works.grows!.first], [4, 36, 21, "hall4"]);
  // the trades of the ages before wait and work as in their own building (the price is the quarter's own)
  for (const k of kinds.filter((k) => !k.role && FAMILIES.craft4.own[k.id]?.age < 4)) {
    const own = def(`grow_craft${FAMILIES.craft4.own[k.id].age}`).grows!.kinds.find((q) => q.id === k.id.slice(0, -1))!;
    assertEquals([k.unlock, k.gives, k.name], [own.unlock, own.gives, own.name], k.id);
  }
});

Deno.test("works: they start with their court and a hall, each trade grows and makes its goods", () => {
  const { t, id, part } = start();
  assertEquals(t.at(id).grow!.done, [{ kind: "hall4", n: 1 }]);
  t.at(id).level = 3;
  for (const k of ["mill4", ...TRADES.map((k) => k.id)]) t.bring(id, k);
  for (const k of TRADES) {
    const p = part(k.id);
    assert(p, k.id);
    if (k.gives!.work!.worked) continue; // a table: worked by its recipes
    const w = def(k.gives!.work!.build).workshop!;
    p.input = w.in.map((i) => ({ ...i })), p.store = [];
    t.s.citizens = [crewed(900, p.id)];
    for (let i = 0; i < 200 && !part(k.id).store.length; i++) t.act({ type: "tick", dt: 0.5 });
    assertEquals(part(k.id).store.map((x) => x.id), [w.out[0].id], k.id);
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

Deno.test("works: a place for each unit of a trade, kept by a save, gone with the unit", () => {
  const { t, id, part } = start("paper4", "paper4", "book4"), of = (k: string) => part(k), d = (k: string) => def(of(k).build);
  const places = () => ["paper4", "book4"].map((k) => placesOf(d(k), of(k)));
  assertEquals(places(), [2, 1]);
  assertEquals(["paper4", "book4"].map((k) => [usualOf(d(k), of(k)), wantedOf(d(k), of(k))]), [[2, 2], [1, 1]]);
  t.act({ type: "configure", id: of("paper4").id, set: { crew: 1 } });
  assert(reduce(t.s, { type: "configure", id: of("book4").id, set: { crew: 2 } }, rules).events.some((e) => e.type === "refused"));
  // kept by a save
  const back = parse(serialize(t.s)).state!;
  assertEquals(back.placed.filter((p) => p.part).map((p) => [p.part, p.conf]), t.s.placed.filter((p) => p.part).map((p) => [p.part, p.conf]));
  assertEquals(back.placed.find((p) => p.id === id)!.grow, t.at(id).grow);
  // a trade taken down closes its part
  const units = t.at(id).grow!.done.flatMap((x) => Array(x.n).fill(x.kind));
  t.act({ type: "growRemove", id, units: [units.indexOf("book4")] });
  for (let i = 0; i < 4; i++) t.step();
  assertEquals([part("book4"), placesOf(d("paper4"), of("paper4")), of("paper4").conf?.crew], [undefined, 2, 1]);
});

Deno.test("works: the mill is a bonus of its quarter, for its branches only; a windmill of before still helps around it", () => {
  const { t, id, part } = start("paper4", "carpenter2", "mill4");
  assertEquals([helped(t.s, part("paper4")), helped(t.s, part("carpenter2"))], [0.3, 0.3]);
  const mid = (p: Placed) => ({ x: p.cells.reduce((n, c) => n + c.x, 0) / p.cells.length, y: p.cells.reduce((n, c) => n + c.y, 0) / p.cells.length }), m = mid(part("mill4"));
  const alone = (x: number, build = "bindery") => ({ ...part("paper4"), id: 7000 + x, part: undefined, build, x, y: Math.round(m.y), cells: [{ x: Math.round(m.x) + x, y: Math.round(m.y) }] }) as Placed;
  const near = alone(5), far = alone(9);
  t.s.placed.push(near, far);
  assertEquals([boostOf(t.s, rules, near), boostOf(t.s, rules, far)], [0, 0]);
  t.s.placed.push(alone(4, "windmill"));
  assertEquals(boostOf(t.s, rules, near), 0.5);
  // taken down, it helps no more
  t.s.placed = t.s.placed.filter((p) => p.id < 7000);
  const units = t.at(id).grow!.done.flatMap((x) => Array(x.n).fill(x.kind));
  t.act({ type: "growRemove", id, units: [units.indexOf("mill4")] });
  for (let i = 0; i < 4; i++) t.step();
  assertEquals([part("mill4"), helped(t.s, part("paper4"))], [undefined, 0]);
});

Deno.test("works: the pieces wait for their research only", () => {
  const { t, id } = start("paper4", "thing4", "book4");
  t.s.unlocks = ["manufacture", "ateliers_cite"]; // the big pieces wait for their own research
  const ask = (kind: string) => reduce(t.s, { type: "growOrder", id, units: [{ kind, n: 1 }] }, rules).events.flatMap((e) => e.type === "refused" ? [e.reason] : [])[0];
  assertEquals(["sand4", "salt4", "cone4", "steel4", "mill4", "hall4", "book4", "canteen4"].map(ask), [...Array(5).fill("grow_locked"), undefined, undefined, "grow_locked"]);
  t.s.unlocks.push("moulin_vent");
  assertEquals([ask("mill4"), ask("steel4")], [undefined, "grow_locked"]);
  assertEquals(growCost(works.grows!, [{ kind: "mill4", n: 1 }], []), works.grows!.kinds.find((k) => k.id === "mill4")!.cost);
});
