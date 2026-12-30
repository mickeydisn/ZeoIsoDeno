/** The high bridge: it climbs on its banks, boats pass under it, and only a low one stops them. */
import { assert, assertEquals } from "@std/assert";
import { gradeLandOf, gradeLine } from "../land/grade.ts";
import { parse, serialize } from "../saves/save.ts";
import { add, count } from "../goods/inventory.ts";
import { newGame, reduce } from "../state.ts";
import { makeLink, recheckLinks } from "../towns/towns.ts";
import type { Ctx } from "../ctx.ts";
import type { GameState, PathKind, Point, Rules, WorldView } from "../types.ts";
import { findWaterway, lowBridges } from "../water/waterway.ts";
import { checkGrade } from "./gradeCheck.ts";
import { R } from "./hameau.ts";
import { game, rules as WORLD } from "./worldFixture.ts";
import { type GradeLand, HIGH_DECK } from "../land/gradeTypes.ts";

const line = (x0: number, x1: number, y = 0): Point[] => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }));
/** A river from x = 0 to 3, its water at 0, its banks at 1. */
const wet = (x: number) => x >= 0 && x <= 3;
const river = { level: (x: number) => wet(x) ? 0 : 1, water: wet };
const landOf = (s: Partial<GameState> = {}): GradeLand => gradeLandOf({ paths: {}, placed: [], ...s } as GameState, river);

for (const kind of ["earth", "stone", "rail"] as PathKind[]) {
  Deno.test(`${kind}: the deck is level, 3 over the water, and the line starts on the ground`, () => {
    const cells = line(-9, 12), g = gradeLine(kind, cells, landOf(), { high: true });
    assertEquals(g.refused, undefined);
    checkGrade(kind, cells, landOf(), g);
    assertEquals(g.decks!.map((d) => [d.x, d.level]), [0, 1, 2, 3].map((x) => [x, HIGH_DECK]));
    assertEquals([g.levels[0], g.levels.at(-1)], [1, 1]);
    // the landings are at the level of the deck; a rail comes straight from the top of its ramp
    const landing = kind === "rail" ? HIGH_DECK - 1 : HIGH_DECK;
    assertEquals([-1, 4].map((x) => g.levels[x + 9]), [landing, landing]);
    assertEquals(g.ramps.length, kind === "rail" ? 8 : 0);
    assert(g.change.every((c) => c.to > c.from), "a bank is raised, not dug");
  });

  Deno.test(`${kind}: without room the missing tiles are told, and with them it stands`, () => {
    const short = gradeLine(kind, line(-1, 4), landOf(), { high: true });
    assertEquals([short.refused, short.change, short.room!.stuck], ["bridge_room", [], []]);
    assert(short.room!.missing.length > 0);
    assertEquals(gradeLine(kind, short.room!.line, landOf(), { high: true }).refused, undefined);
    // one tile less does not do
    assertEquals(gradeLine(kind, short.room!.line.slice(1), landOf(), { high: true }).refused, "bridge_room");
    const placed = [{ cells: [{ x: -3, y: 0 }] }] as GameState["placed"];
    assertEquals(gradeLine(kind, line(-1, 4), landOf({ placed }), { high: true }).room!.stuck, [{ x: -3, y: 0 }]);
  });
}

Deno.test("a line drawn on the water alone, or on dry land alone", () => {
  assertEquals(gradeLine("earth", line(0, 3), landOf(), { high: true }).refused, "bridge_room");
  assertEquals(gradeLine("earth", line(10, 20), landOf(), { high: true }).decks, []);
});

// ---------- played ----------

const rules: Rules = { ...R, settings: { ...R.settings, highBridge: { needs: "pont", cost: [{ id: "stone", n: 2 }] } } };
const view: WorldView = {
  water: (tiles) => tiles.filter((t) => wet(t.x)),
  navigable: (tiles) => tiles.filter((t) => wet(t.x)),
  grade: (kind, tiles, s, o) => gradeLine(kind, tiles, gradeLandOf(s, river), o),
};
function start(): GameState {
  const s = newGame(R);
  Object.assign(s, { unlocks: ["pont"], player: null, age: 2 });
  for (const id of ["wood", "stone"]) s.inventory = add(s.inventory, R.items, id, 20).inv;
  return s;
}
const has = (s: GameState, id: string) => count(s.inventory, id);
const lay = (s: GameState, tiles: Point[], high: boolean, kind: PathKind = "earth") => {
  const r = reduce(s, { type: "path", tiles, on: true, kind, high }, rules, view);
  const no = r.events.find((e) => e.type === "refused");
  return { s: r.state, no: no?.type === "refused" ? no : undefined };
};
const LINE = line(-9, 12);

Deno.test("laid, saved, read again, erased: paid once and given back", () => {
  const s0 = start(), { s, no } = lay(s0, LINE, true);
  assertEquals(no, undefined);
  assertEquals(s.decks, { "0,0": 3, "1,0": 3, "2,0": 3, "3,0": 3 });
  assertEquals([has(s, "wood"), has(s, "stone")], [has(s0, "wood") - 8, has(s0, "stone") - 8]);
  const back = parse(serialize(s)).state!;
  assertEquals([back.decks, back.bridges, back.earth], [s.decks, s.bridges, s.earth]);
  const off = reduce(s, { type: "path", tiles: LINE, on: false }, rules, view).state;
  assertEquals([off.decks, off.bridges], [{}, {}]);
  assertEquals([has(off, "wood"), has(off, "stone")], [has(s0, "wood"), has(s0, "stone")]);
});

Deno.test("a low bridge is as before; drawn over again as high, it is raised for the stone alone", () => {
  const low = lay(start(), LINE, false).s;
  assertEquals([low.decks, Object.keys(low.bridges).length], [undefined, 4]);
  const { s, no } = lay(low, LINE, true);
  assertEquals(no, undefined);
  assertEquals([s.decks!["0,0"], has(low, "wood") - has(s, "wood"), has(low, "stone") - has(s, "stone")], [3, 0, 8]);
  assertEquals(lay(s, LINE, true).no?.reason, "path_nothing");
  const rail = lay(lay({ ...start(), age: 9 }, LINE, false).s, LINE, true);
  assertEquals(rail.no, undefined);
});

Deno.test("refused in the player's words, and a game without high bridges has none", () => {
  const { no } = lay(start(), line(-1, 4), true);
  assertEquals([no?.reason, no?.text], ["bridge_room", "Il faut plus de place sur la rive pour monter au pont haut."]);
  assertEquals(lay(start(), line(8, 12), true).no?.reason, "bridge_high_water");
  const old = reduce(start(), { type: "path", tiles: LINE, on: true, high: true }, R, view);
  assertEquals(old.events[0].type, "refused");
  assertEquals(lay({ ...start(), unlocks: [] }, LINE, true).no?.reason, "bridge_high_needs");
});

Deno.test("a boat passes under a high bridge, not under a low one", () => {
  const low = lay(start(), LINE, false).s, high = lay(low, LINE, true).s, a = { x: 1, y: -15 }, b = { x: 1, y: 15 };
  // the river is 4 wide and the bridge crosses all of it
  assertEquals(findWaterway(a, b, view.navigable!, lowBridges(low), 5), null);
  assert(findWaterway(a, b, view.navigable!, lowBridges(high), 5));
});

Deno.test("a link cut by a low bridge opens again when it is raised", () => {
  const s = game(), channel: WorldView = { navigable: (tiles) => tiles.filter((t) => t.y === 0 && t.x >= 0 && t.x <= 40) };
  s.towns = [{ id: 1, name: "Port", biome: "coast", x: 40, y: 0, level: 1, stock: [], grows: [], acc: 0 }];
  s.links = [{ id: 1, a: 1, b: 0, kind: "boat", item: "salt", acc: 0 }];
  s.bridges["20,0"] = true;
  const c = { s, rules: { ...WORLD, settings: { ...WORLD.settings, highBridge: rules.settings.highBridge } }, view: channel, events: [] } as unknown as Ctx;
  recheckLinks(c);
  assertEquals(s.links[0].cut, true);
  const def = WORLD.links!.find((l) => l.water)!;
  s.unlocks.push(def.needs!);
  assertEquals(makeLink(c, { type: "link", a: 0, b: 1, kind: def.id, item: "salt" })?.code, "bridge_low");
  s.decks = { "20,0": 3 };
  recheckLinks(c);
  assertEquals(s.links[0].cut, undefined);
});
