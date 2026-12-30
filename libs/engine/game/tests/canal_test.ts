/** The canals: dug from water, crossed by bridges made alone, given back when filled, kept in a save. */
import { assert, assertEquals } from "@std/assert";
import { type CanalLand, planCanal, planFill } from "../water/canal.ts";
import type { Ctx } from "../ctx.ts";
import { gradeLandOf, gradeLine } from "../land/grade.ts";
import { add, count } from "../goods/inventory.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import { recheckLinks } from "../towns/towns.ts";
import type { Action, GameState, PathKind, Point, Rules, WorldView } from "../types.ts";
import { findWaterway, lowBridges } from "../water/waterway.ts";
import { R } from "./hameau.ts";
import { game, rules as WORLD } from "./worldFixture.ts";
import { HIGH_DECK } from "../land/gradeTypes.ts";

const row = (x0: number, x1: number, y = 0): Point[] => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }));
const col = (y0: number, y1: number, x = 0): Point[] => Array.from({ length: y1 - y0 + 1 }, (_, i) => ({ x, y: y0 + i }));
/** Two rivers, west of x = 0 and east of x = 20, their water at 0; the land between climbs to 3, a town at y = 30, a rock at (5, 5). */
const wet = (x: number) => x < 0 || x > 20;
const hill = (x: number) => wet(x) ? 0 : 1 + Math.min(2, Math.floor(Math.min(x, 20 - x) / 3));
const river = { level: hill, water: wet };
const landOf = (s: Pick<GameState, "paths" | "placed">): CanalLand => ({ ...gradeLandOf(s, river), town: (_x, y) => y >= 30, rock: (x, y) => x === 5 && y === 5 });

const rules: Rules = {
  ...R,
  settings: { ...R.settings, highBridge: { needs: "pont", cost: [{ id: "stone", n: 1 }] }, canal: { age: 3, wideAge: 6, cost: [{ id: "stone", n: 1 }], deep: [{ id: "stone", n: 1 }] } },
};
/** As a page answers: the water is that of the last state shown. */
function pageOf(shown: () => GameState): WorldView {
  const water = (tiles: Point[]) => tiles.filter((t) => wet(t.x) || shown().canals?.[`${t.x},${t.y}`] !== undefined);
  return {
    water,
    navigable: water,
    grade: (kind, tiles, s, o) => gradeLine(kind, tiles, gradeLandOf(s, river), o),
    canal: (tiles, s, on) => on ? planCanal(tiles, s, landOf(s)) : planFill(tiles, s, landOf),
  };
}
function start(age = 3): GameState {
  const s = newGame(R);
  Object.assign(s, { unlocks: ["pont"], player: null, age });
  s.inventory = { ...s.inventory, size: 60 };
  for (const id of ["wood", "stone", "iron_ingot"]) s.inventory = add(s.inventory, R.items, id, 200).inv;
  return s;
}
function play(s: GameState, a: Action) {
  const r = reduce(s, a, rules, pageOf(() => s)), no = r.events.find((e) => e.type === "refused");
  return { s: r.state, events: r.events, no: no?.type === "refused" ? no : undefined };
}
const dig = (s: GameState, tiles: Point[], high = false) => play(s, { type: "canal", tiles, on: true, high });
const fill = (s: GameState, tiles: Point[]) => play(s, { type: "canal", tiles, on: false });
const lay = (s: GameState, tiles: Point[], kind: PathKind = "earth") => {
  const r = play(s, { type: "path", tiles, on: true, kind });
  assertEquals(r.no, undefined);
  return r.s;
};
const has = (s: GameState, id: string) => count(s.inventory, id);
const LINE = row(0, 20);

Deno.test("a canal joins two rivers: at the level of the water, its banks by steps of one, a boat goes through", () => {
  const s0 = start(), { s, no, events } = dig(s0, LINE);
  assertEquals(no, undefined);
  assertEquals(Object.values(s.canals!), LINE.map(() => 0));
  assert(events.some((e) => e.type === "canalChanged" && e.on && e.n === 21));
  const land = landOf(s);
  for (const { x } of LINE) for (let y = 1; y < 6; y++) assert(Math.abs(land.level(x, y) - land.level(x, y - 1)) <= 1, `a wall at ${x},${y}`);
  // 21 tiles, and each level below the first: 2 x (3 x 0 + 3 x 1) + 9 x 2
  assertEquals(has(s0, "stone") - has(s, "stone"), 21 + LINE.reduce((n, t) => n + hill(t.x) - 1, 0));
  const nav = pageOf(() => s).navigable!;
  assert(findWaterway({ x: -5, y: 0 }, { x: 25, y: 0 }, nav, new Set(), 3));
  assertEquals(findWaterway({ x: -5, y: 0 }, { x: 25, y: 0 }, pageOf(() => s0).navigable!, new Set(), 3), null);
});

Deno.test("saved and read again; an old save has none; filled, the ground is that of before", () => {
  const { s } = dig(start(), LINE), back = parse(serialize(s)).state!;
  assertEquals([back.canals, back.banks, back.earth], [s.canals, s.banks, s.earth]);
  assertEquals(parse(serialize(start())).state!.canals, undefined);
  const off = fill(back, LINE);
  assertEquals(off.no, undefined);
  assertEquals([off.s.canals, off.s.banks, off.s.earth], [{}, {}, {}]);
  // half a canal filled: the ground meets the half that stays by steps of one
  const half = fill(s, row(10, 20)).s, land = landOf(half);
  assertEquals(Object.keys(half.canals!).length, 10);
  assertEquals([10, 11, 12].map((x) => land.level(x, 0)), [1, 2, 3]);
  for (let x = 10; x < 20; x++) for (let y = -5; y < 5; y++) assert(Math.abs(land.level(x, y) - land.level(x, y + 1)) <= 1);
  assertEquals(fill(half, row(0, 9)).s.earth, {});
});

Deno.test("a path crossed becomes a bridge by itself, and a path again when the canal is filled", () => {
  const s0 = lay(start(), col(-8, 8, 10)), { s, no } = dig(s0, LINE);
  assertEquals(no, undefined);
  assertEquals([s.bridges, s.decks], [{ "10,0": true }, { "10,0": 3 }]); // the ground was 3 over the water: boats pass
  assertEquals(landOf(s).level(10, 1), 3);
  const off = fill(s, LINE).s;
  assertEquals([off.bridges, off.decks, landOf(off).level(10, 0)], [{}, {}, 3]);
  // near the river the ground is low, and so is the bridge
  const low = dig(lay(start(), col(-8, 8, 1)), LINE).s;
  assertEquals([low.bridges, low.decks], [{ "1,0": true }, undefined]);
  assertEquals(landOf(fill(low, LINE).s).level(1, 0), 1);
});

for (const kind of ["earth", "rail"] as PathKind[]) {
  Deno.test(`${kind}: with a high bridge asked, the line crossed is raised and boats pass`, () => {
    const { s, no } = dig(lay(start(9), col(-14, 14, 1), kind), LINE, true);
    assertEquals(no, undefined);
    assert(s.decks!["1,0"] >= HIGH_DECK);
    assertEquals(lowBridges(s).size, 0);
    // no room to climb: the whole gesture is refused
    const short = dig(lay(start(9), col(-2, 2, 1), kind), LINE, true);
    assertEquals([short.no?.reason, short.s.canals], ["bridge_room", undefined]);
  });
}

Deno.test("refused, in the player's words, and nothing changes", () => {
  const s = start(), why = (tiles: Point[], from = s) => dig(from, tiles).no?.reason;
  assertEquals(why(row(3, 9)), "canal_dry");
  assertEquals(why([...row(0, 3), ...row(6, 8)]), "canal_apart");
  assertEquals(why(row(-4, -2)), "canal_nothing");
  assertEquals(why(row(0, 6, 5)), "canal_rock");
  assertEquals(why(row(0, 6, 30)), "canal_town");
  assertEquals(why([...row(0, 4), ...row(0, 4, 1)]), "canal_wide");
  assertEquals(why([...row(0, 4), ...row(0, 4, 1)], start(6)), undefined);
  assertEquals(why(LINE, start(2)), "canal_age");
  assertEquals(dig(start(2), LINE).no?.text, "On creuse des canaux à partir de l'âge 3.");
  // along a path instead of across it
  assertEquals(why(LINE, lay(s, row(4, 12))), "canal_line");
  assertEquals(why(LINE, { ...s, placed: [{ id: 1, build: "campfire", x: 6, y: 0, r: 0, cells: [{ x: 6, y: 0 }], built: true, progress: 1, stage: 0, store: [], input: [], worker: null, supply: null }] }), "canal_built");
  assertEquals(why(LINE, { ...s, inventory: { ...s.inventory, slots: [] } }), "not_enough");
  assertEquals(why(LINE, { ...lay(s, col(-8, 8, 10)), unlocks: [] }), "need_bridge");
  assertEquals(fill(s, LINE).no?.reason, "canal_nothing");
  // a game that has no canals (the 3D, the first Iso game)
  assertEquals(reduce(s, { type: "canal", tiles: LINE, on: true }, R, pageOf(() => s)).events[0].type, "refused");
});

Deno.test("the plan: uphill beyond the cut, down a slope, two waters apart", () => {
  const s = { paths: {}, placed: [] } as unknown as GameState;
  const on = (level: (x: number) => number) => planCanal(LINE, s, { ...gradeLandOf(s, { level, water: wet }), town: () => false, rock: () => false }).refused;
  assertEquals(on((x) => wet(x) ? 0 : x === 10 ? 7 : 3), "canal_deep");
  assertEquals(on((x) => wet(x) ? 0 : x === 10 ? -3 : 1), "canal_low");
  assertEquals(on((x) => x > 20 ? 4 : wet(x) ? 0 : 3), "canal_fall");
});

Deno.test("a boat link opens with the canal, and is cut when it is filled", () => {
  const s = game(), view: WorldView = { navigable: (tiles) => tiles.filter((t) => t.y === 0 && t.x >= 0 && t.x <= 40 && t.x !== 20) };
  s.towns = [{ id: 1, name: "Port", biome: "coast", x: 40, y: 0, level: 1, stock: [], grows: [], acc: 0 }];
  s.links = [{ id: 1, a: 1, b: 0, kind: "boat", item: "salt", acc: 0, cut: true }];
  s.canals = { "20,0": 0 };
  // the page still shows the land without the canal: the rules know better
  const c = { s, rules: WORLD, view, events: [] } as unknown as Ctx;
  recheckLinks(c);
  assertEquals(s.links[0].cut, undefined);
  s.canals = {};
  const shown: WorldView = { navigable: (tiles) => tiles.filter((t) => t.y === 0 && t.x >= 0 && t.x <= 40) };
  recheckLinks({ ...c, view: shown }, new Set(["20,0"]));
  assertEquals(s.links[0].cut, true);
});

Deno.test("filled, a path crossed leaves no ground of the map written in the save", () => {
  const s0 = lay(lay(start(6), col(-8, 8, 10)), col(-8, 8, 11)), off = fill(dig(s0, LINE).s, LINE).s;
  assertEquals([off.earth, off.banks, off.canals, off.bridges], [{}, {}, {}, {}]);
});
