/**
 * The mayor (../cityMayor) on a small new game with the real rules and a real land: off, on orders, alone.
 *
 *   deno test -A --no-check libs/engine/game/tests/city_mayor_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { quarterBuilds, quartersOf } from "../cityMayor/hall.ts";
import { mayorView } from "../cityMayor/say.ts";
import { choose } from "../cityMayor/plan/decide.ts";
import { cityNow, keepFree } from "../cityMayor/plan/ground.ts";
import { opensOn, openOf } from "../people/courts.ts";
import { levelsOf } from "../growing/growing.ts";
import { parse, serialize } from "../saves/save.ts";
import { reduce } from "../state.ts";
import type { GameState, Placed } from "../types.ts";
import { mayorGame, rules } from "./cityMayor.ts";

const CITY = rules.settings.mayor!.playerOrders.city as number;
const laid = (s: GameState) => Object.keys(s.paths);
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** The tiles of path one can walk to from the totem. */
function joined(s: GameState): Set<string> {
  const seen = new Set<string>(), list = s.placed.find((p) => p.build === "totem")!.cells.map((c) => [c.x, c.y]);
  for (const [x, y] of list) for (const [dx, dy] of SIDES) {
    const k = `${x + dx},${y + dy}`;
    if (s.paths[k] && !seen.has(k)) seen.add(k), list.push([x + dx, y + dy]);
  }
  return seen;
}
const quarters = (s: GameState) => quartersOf(s, rules);
/** Does one walk from the streets of the totem into this quarter? */
function linked(g: ReturnType<typeof mayorGame>, p: Placed, roads = joined(g.s)): boolean {
  const land = g.land.gradeLand(g.s), level = (x: number, y: number) => land.level(x, y), ways = openOf(p, g.s, () => level), own = levelsOf(p);
  return [...ways ?? []].some((k) => {
    const [x, y] = k.split(",").map(Number);
    return SIDES.some(([dx, dy]) => roads.has(`${x + dx},${y + dy}`) && opensOn(level(x + dx, y + dy), own.get(k) ?? p.grow!.level));
  });
}

Deno.test("off: nothing of him in the state nor the save; stopped, he changes nothing", () => {
  const g = mayorGame();
  g.pass(20);
  assert(!("mayor" in g.s) && !("mayor" in JSON.parse(serialize(g.s))) && !("mayor" in parse(serialize(g.s)).state!));
  g.act({ type: "mayor", mode: "auto" });
  g.pass(60, () => !!g.s.roadWorks);
  g.act({ type: "mayor", mode: "off" });
  const { mayor, paths, placed } = structuredClone(g.s);
  assertEquals([g.s.roadWorks, mayor!.job, mayor!.orders], [undefined, undefined, []]);
  g.pass(60);
  assertEquals([g.s.mayor, g.s.paths, g.s.placed.length], [mayor, paths, placed.length]);
});

Deno.test("on orders: only what is open is offered, he waits for the order, and the quarter is joined to the totem for nothing", () => {
  const g = mayorGame();
  g.act({ type: "mayor", mode: "orders" });
  g.pass(40);
  assertEquals([laid(g.s).length, g.s.mayor!.phase], [0, "idle"]);
  const offered = mayorView(g.s, rules)!.quarters.map((q) => q.build);
  assertEquals(offered, quarterBuilds(g.s, rules).map((b) => b.id));
  const shut = rules.builds.find((b) => b.grows && !offered.includes(b.id))!;
  assert(offered.length && g.act({ type: "mayor", order: { do: "quarter", build: shut.id } }), "a quarter not open is refused");
  const bag = structuredClone(g.s.inventory);
  assertEquals(g.act({ type: "mayor", order: { do: "quarter", build: "grow_home1" } }), "");
  g.pass(700, () => !g.s.mayor!.orders.length && g.s.mayor!.phase === "idle");
  const [home, ...others] = quarters(g.s), roads = joined(g.s);
  assertEquals([home?.build, others.length, g.s.mayor!.orders], ["grow_home1", 0, []]);
  assert(home.built && home.grow!.grown.length > 0);
  assert(linked(g, home), "one walks in from the street");
  assertEquals([roads.size, g.s.inventory], [laid(g.s).length, bag]);
  // one more street, then he waits again
  const n = laid(g.s).length;
  g.act({ type: "mayor", order: { do: "extend" } });
  g.pass(700, () => !g.s.mayor!.orders.length && g.s.mayor!.phase === "idle");
  assert(laid(g.s).length > n + 100 && quarters(g.s).length === 1);
  // given for nothing, nothing comes back
  g.act({ type: "dismantle", id: home.id });
  assertEquals(g.s.inventory, bag);
});

Deno.test("alone: he goes on to the size of the city, or until no plot is left, and says so; saved in the middle, he goes on; no tick changes the state it was given", () => {
  const g = mayorGame();
  g.act({ type: "mayor", mode: "auto" });
  g.pass(400, () => g.s.mayor!.phase === "road" && !!g.s.roadWorks && quarters(g.s).length === 1);
  const before = structuredClone(g.s.mayor);
  g.s = parse(serialize(g.s)).state!;
  assertEquals(JSON.parse(JSON.stringify(g.s.mayor)), JSON.parse(JSON.stringify(before)));
  for (let i = 0; i < 40; i++) {
    const s = g.s, copy = structuredClone(s);
    reduce(s, { type: "tick", dt: 1 }, rules, g.land.view);
    assertEquals(s, copy);
    g.pass(1);
  }
  // (he walks the whole way now: a city takes him about 3400 s)
  g.pass(6000, () => !!g.s.mayor!.rest && g.s.mayor!.phase === "idle");
  const count = quarters(g.s).length, { rest } = g.s.mayor!;
  assert(count === CITY ? rest === "size" : count < CITY && rest === "room", `${count} quarters, ${rest}`);
  assertEquals(mayorView(g.s, rules)!.line, rest === "size" ? "La ville a atteint sa taille." : "Il ne trouve plus de place pour agrandir la ville.");
  // short of the size: the plan has nothing left, whatever was refused
  if (rest === "room") assertEquals(choose(cityNow({ ...g.s, mayor: { ...g.s.mayor!, rest: undefined } }, rules, g.land.view)!), []);
  assertEquals([joined(g.s).size, quarters(g.s).filter((p) => !linked(g, p)).length], [laid(g.s).length, 0]);
  g.pass(100);
  assertEquals(quarters(g.s).length, count);
  // nothing on the water nor on a seam
  const spots = [...laid(g.s).filter((k) => !g.s.bridges[k]), ...quarters(g.s).flatMap((p) => p.cells.map((c) => `${c.x},${c.y}`))].map((k) => k.split(",").map(Number));
  assertEquals(spots.filter(([x, y]) => g.land.wetTile(x, y) || g.land.view.amount!(x, y) !== undefined), []);
});

Deno.test("the big pylon turns the new streets, and the path of the player stays", () => {
  const toward = (dx: number, dy: number) => {
    const g = mayorGame(), { x, y } = g.spot, stub = Array.from({ length: 7 }, (_, i) => `${x + 2},${y + 7 + i}`);
    g.s = { ...g.s, paths: Object.fromEntries(stub.map((k) => [k, "earth" as const])) };
    g.act({ type: "mayor", mode: "orders" });
    g.act({ type: "mayor", pull: { x: x + dx, y: y + dy } });
    g.act({ type: "mayor", order: { do: "extend" } });
    g.pass(500, () => !g.s.mayor!.orders.length);
    for (const k of stub) assertEquals(g.s.paths[k], "earth");
    g.act({ type: "mayor", pull: null });
    assertEquals(g.s.mayor!.pull, undefined);
    const near = (px: number, py: number) => Math.min(...laid(g.s).map((k) => k.split(",").map(Number)).map(([a, b]) => Math.hypot(a - x - px, b - y - py)));
    return { west: near(-70, 0), south: near(0, 70) };
  };
  const west = toward(-70, 0), south = toward(0, 70);
  assert(west.west < south.west - 5 && south.south < west.south - 5, JSON.stringify([west, south]));
});

Deno.test("no path touches the totem: the streets are those that pass near it", () => {
  const g = mayorGame();
  g.act({ type: "mayor", mode: "orders" });
  g.act({ type: "mayor", order: { do: "extend" } });
  g.pass(700, () => !g.s.mayor!.orders.length && g.s.mayor!.phase === "idle");
  const { x, y } = g.spot, near = (a: number, b: number) => a >= x - 3 && a <= x + 7 && b >= y - 3 && b <= y + 7;
  const paths = Object.fromEntries(Object.entries(g.s.paths).filter(([k]) => !near(...k.split(",").map(Number) as [number, number])));
  const ask = cityNow({ ...g.s, paths, mayor: { ...g.s.mayor!, orders: [{ do: "extend" }] } }, rules, g.land.view)!;
  // nor is the place round the totem to be made again
  keepFree(ask.land, near);
  const { seek } = ask.tune.playerPlan, sections = (reach: number) => choose({ ...ask, tune: { ...ask.tune, playerPlan: { ...ask.tune.playerPlan, seek: reach } } });
  assertEquals([sections(0).length, sections(seek).length > 0], [0, true]);
});
