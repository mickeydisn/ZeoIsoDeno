/** The great viaduct: its deck is a piece of the rails, the water goes on under its middle arch. */
import { assert, assertEquals } from "@std/assert";
import { type CanalLand, planCanal, planFill } from "../canal.ts";
import { gradeLandOf, gradeLine } from "../grade.ts";
import { add } from "../inventory.ts";
import { progressOf } from "../objectives.ts";
import { gradePlot } from "../plot.ts";
import { parse, serialize } from "../save.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState, Placed, Point, Rules, WorldView } from "../types.ts";
import { crosses, meetsViaduct, spanned, standing, viaductState } from "../viaduct.ts";
import { findWaterway, lowBridges } from "../waterway.ts";
import { R } from "./hameau.ts";

const row = (x0: number, x1: number, y = 32): Point[] => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }));
const col = (y0: number, y1: number, x = 32): Point[] => Array.from({ length: y1 - y0 + 1 }, (_, i) => ({ x, y: y0 + i }));
/** Flat land at 2, a lake on each side, y < 20 and y > 44, its water at 1. The viaduct stands on (30..34, 30..34), its deck along x. */
const wet = (y: number) => y < 20 || y > 44;
const ground = { level: (_x: number, y: number) => wet(y) ? 1 : 2, water: (_x: number, y: number) => wet(y) };
const landOf = (s: Pick<GameState, "paths" | "placed">): CanalLand => ({ ...gradeLandOf(s, ground), town: () => false, rock: () => false });
const rules: Rules = {
  ...R,
  settings: { ...R.settings, townTransport: true, bridgeMax: 40, pathKinds: { ...R.settings.pathKinds, rail: { ...R.settings.pathKinds.rail!, item: undefined } }, viaduct: { build: "viaduct", deck: 6 }, highBridge: { cost: [{ id: "stone", n: 1 }] }, canal: { age: 3, wideAge: 6, cost: [{ id: "stone", n: 1 }], deep: [] } },
};
function pageOf(shown: () => GameState): WorldView {
  const water = (tiles: Point[]) => tiles.filter((t) => wet(t.y) || shown().canals?.[`${t.x},${t.y}`] !== undefined);
  return {
    water,
    navigable: water,
    grade: (kind, tiles, s, o) => gradeLine(kind, tiles, gradeLandOf(s, ground), o),
    plot: (cells, s, r) => gradePlot(cells, gradeLandOf(s, ground), { r }),
    canal: (tiles, s, on) => on ? planCanal(tiles, s, landOf(s)) : planFill(tiles, s, landOf),
  };
}
function start(of: Rules = rules): GameState {
  const s = newGame(R);
  Object.assign(s, { unlocks: ["pont"], player: null, age: 7 });
  s.inventory = { ...s.inventory, size: 90 };
  for (const id of ["wood", "stone"]) s.inventory = add(s.inventory, R.items, id, 900).inv;
  const cells = col(30, 34, 0).flatMap(({ y }) => row(30, 34, y));
  s.placed.push({ id: s.nextId++, build: "viaduct", x: 30, y: 30, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null } as Placed);
  return play(s, { type: "tick", dt: 0.1 }, of).s;
}
function play(s: GameState, a: Action, of = rules) {
  const r = reduce(s, a, of, pageOf(() => s)), no = r.events.find((e) => e.type === "refused");
  return { s: r.state, no: no?.type === "refused" ? no : undefined };
}
const rails = (s: GameState, tiles: Point[], high = false) => play(s, { type: "path", tiles, on: true, kind: "rail", high });
const WEST = row(12, 29), EAST = row(35, 52), DECK = row(30, 34).map((t) => `${t.x},${t.y}`);

Deno.test("a finished viaduct is a rail bridge 6 levels over its plot; a game without it is not changed", () => {
  const s = start();
  assertEquals(DECK.map((k) => `${s.paths[k]} ${s.bridges[k]} ${s.decks?.[k]}`), DECK.map(() => "rail true 8"));
  const { viaduct: _, ...settings } = rules.settings, without = start({ ...rules, settings });
  assertEquals([without.paths, without.decks], [{}, undefined]);
});

Deno.test("rails come up to both ends on an earth bank, and the line is one", () => {
  let { s, no } = rails(start(), WEST);
  assertEquals(no, undefined);
  assertEquals([s.earth!["29,32"], s.earth!["12,32"], s.decks!["29,32"]], [7, undefined, undefined]);
  assertEquals(Object.keys(s.ramps!).length, 12);
  ({ s, no } = rails(s, [...EAST].reverse()));
  assertEquals(no, undefined);
  assertEquals(viaductState(s, s.placed[0]).joined, [true, true]);
  // every tile of the way is joined to the next
  assert(row(12, 52).every((t) => s.paths[`${t.x},${t.y}`] === "rail"));
  // a save keeps it
  const back = parse(serialize(s));
  assertEquals([back.state?.decks, back.state?.paths], [s.decks, s.paths]);
});

Deno.test("drawn as a high bridge, the line stays on arches as far as it can", () => {
  const { s, no } = rails(start(), row(4, 29), true);
  assertEquals(no, undefined);
  const arches = Object.keys(s.decks!).filter((k) => !DECK.includes(k));
  assertEquals(arches.sort(), row(17, 29).map((t) => `${t.x},${t.y}`).sort());
  assert(arches.every((k) => s.decks![k] === 8 && s.bridges[k]));
  // and one more stroke goes on from there on the other side of the viaduct, through it
  const all = rails(start(), row(4, 60), true);
  assertEquals(all.no, undefined);
  assertEquals(viaductState(all.s, all.s.placed[0]).joined, [true, true]);
});

Deno.test("without room to climb it is refused in French, with the tiles that miss; so is one tile alone", () => {
  for (const tiles of [row(24, 29), row(29, 29)]) {
    const s = start(), { no } = rails(s, tiles), g = gradeLine("rail", tiles, gradeLandOf(s, ground));
    assertEquals([no?.reason, g.refused], ["viaduct_room", "viaduct_room"]);
    assert(/viaduc/.test(no!.text));
    assertEquals(g.room!.missing.map((t) => t.x).sort((a, b) => a - b).at(-1), tiles[0].x - 1);
    assertEquals(g.room!.missing.length + tiles.length, 13);
  }
});

Deno.test("rails that lay at one end before are not moved: that end stays shut until they go", () => {
  const s = start();
  for (const k of DECK) delete s.paths[k], delete s.bridges[k];
  delete s.decks;
  s.paths["29,32"] = "rail";
  const t = play(s, { type: "tick", dt: 0.1 }).s;
  assertEquals([t.paths["30,32"], t.paths["31,32"], viaductState(t, t.placed[0]).low], [undefined, "rail", [true, false]]);
  const off = play(t, { type: "path", tiles: [{ x: 29, y: 32 }], on: false }).s;
  assertEquals(play(off, { type: "tick", dt: 0.1 }).s.decks!["30,32"], 8);
});

Deno.test("water that comes to both sides goes on under the middle arch, and boats with it", () => {
  let s = play(start(), { type: "canal", tiles: col(20, 29), on: true }).s;
  s = play(s, { type: "tick", dt: 0.1 }).s;
  assertEquals(viaductState(s, s.placed[0]).water, false);
  s = play(s, { type: "canal", tiles: col(35, 44).reverse(), on: true }).s;
  s = play(s, { type: "tick", dt: 0.1 }).s;
  assertEquals(col(30, 34).map((t) => s.canals![`${t.x},${t.y}`]), [1, 1, 1, 1, 1]);
  const water = pageOf(() => s).water!;
  assert(findWaterway({ x: 32, y: 18 }, { x: 32, y: 46 }, water, lowBridges(s)));
  // filled on both sides, the grass is back under it
  s = play(s, { type: "canal", tiles: col(20, 44), on: false }).s;
  assert(s.canals!["32,32"] !== undefined);
  s = play(s, { type: "tick", dt: 0.1 }).s;
  s = play(s, { type: "tick", dt: 0.1 }).s;
  assertEquals(s.canals!["32,32"], undefined);
});

Deno.test("a canal is drawn through the middle arch in one stroke, not through the others", () => {
  const { s, no } = play(start(), { type: "canal", tiles: col(20, 44), on: true });
  assertEquals(no, undefined);
  assertEquals([s.canals!["32,32"], s.decks!["32,32"], s.bridges["32,32"]], [1, 8, true]);
  assertEquals(play(start(), { type: "canal", tiles: col(20, 44, 31), on: true }).no?.reason, "canal_arch");
});

Deno.test("its deck is not erased by hand; it goes when the viaduct is taken back", () => {
  const s = start();
  assertEquals(play(s, { type: "path", tiles: row(30, 34), on: false }).no?.reason, "path_nothing");
});

Deno.test("a train whose way goes over it runs faster, and asks nothing where the rule is not there", () => {
  let s = rails(start(), WEST).s;
  s = rails(s, [...EAST].reverse()).s;
  const way = row(12, 52).map((t) => `${t.x},${t.y}`);
  s.rail = { stations: [], trains: [{ id: 1, wagons: 0, cargo: [], tiles: way, at: 8, clear: 40, speed: 2, coal: 50, stops: [], stop: 0, waiting: false, waited: 0, gas: 1 } as never] };
  assertEquals([crosses(s, s.rail!.trains[0]), crosses(s, s.rail!.trains[0], true)], [true, false]);
  const top = (trains?: number) => {
    let g = s, most = 0;
    const of = { ...rules, settings: { ...rules.settings, viaduct: { build: "viaduct", deck: 6, trains } } };
    for (let i = 0; i < 40; i++) g = play(g, { type: "tick", dt: 0.1 }, of).s, most = Math.max(most, g.rail!.trains[0].speed);
    return most;
  };
  const plain = top(), swift = top(0.25);
  assert(Math.abs(swift / plain - 1.25) < 0.01, `${plain} ${swift}`);
  const on = { ...s, rail: { ...s.rail!, trains: [{ ...s.rail!.trains[0], at: 20 }] } };
  assertEquals(progressOf({ type: "viaductTrain", age: 9 }, on, rules), { have: 1, need: 1 });
  assertEquals(progressOf({ type: "viaductTrain", age: 9 }, s, rules).have, 0);
  assertEquals(progressOf({ type: "viaductTrain", age: 9 }, { ...s, age: 9 }, rules).have, 1);
  assertEquals(progressOf({ type: "viaductTrain", age: 9, past: "later" }, { ...s, done: ["later"] }, rules).have, 1);
});

Deno.test("it is placed over a river with a foot on a bank; nothing else is, and boats pass", () => {
  // the lake shore is at y 45: the plot (30..34, 42..46) stands on three rows of land
  const base = newGame(R), view = { ...pageOf(() => base) };
  const cells = (y: number) => col(y, y + 4, 0).flatMap((c) => row(30, 34, c.y));
  assertEquals([standing(rules, "viaduct", cells(42), view).length, standing(rules, "hut", cells(42), view).length], [15, 25]);
  assertEquals(standing(rules, "viaduct", cells(46), view).length, 25); // all on the water: refused like any other
  const over = spanned(rules, "viaduct", cells(42), base, view)!;
  assertEquals([Object.keys(over).length, over["30,45"]], [10, 1]);
  assertEquals(gradePlot(cells(42), gradeLandOf(base, ground), { r: 1 }).level, 2);
  const s = start(), p = { ...s.placed[0], r: 1, cells: cells(42), over }, t = play({ ...s, placed: [p], paths: {}, bridges: {}, decks: undefined }, { type: "tick", dt: 0.1 }).s;
  assertEquals(col(42, 46).map((c) => t.decks?.[`${c.x},${c.y}`]), [8, 8, 8, 8, 8]);
});

Deno.test("a line comes to a viaduct by its ends only, straight", () => {
  const s = start();
  assertEquals([meetsViaduct(s, WEST), meetsViaduct(s, [WEST.at(-1)!]), meetsViaduct(s, col(0, 60, WEST.at(-1)!.x))], [true, false, false]);
});

Deno.test("no earth is heaped on the side of the way up that the player sees: the arches stay in sight", () => {
  for (const high of [false, true]) {
    const { s, no } = rails(start(), WEST, high);
    assertEquals(no, undefined);
    const raised = (near: boolean) => Object.entries(s.earth ?? {}).filter(([k, v]) => {
      const [x, y] = k.split(",").map(Number);
      return x >= 12 && x <= 29 && (near ? y < 32 : y > 32) && v > 2;
    }).length;
    assertEquals(raised(true), 0);
    assert(raised(false) > 0);
  }
});
