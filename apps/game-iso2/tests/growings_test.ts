import { assert, assertEquals } from "@std/assert";
import type { BuildingConfig } from "../../../libs/engine/generator/building/types.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { Growings } from "../../../iso-game/page/growings.ts";
import type { MarkGrowth, SceneMark, SceneSprite } from "../../../iso-game/protocol/scene.ts";
import { addUnit, dropUnit } from "../web/js/ui/dialogs/growOrder.ts";

const cfg = { id: "c", startTileOptions: [{ name: "a", face: [], variants: [{ assets: [{ key: "house_x" }] }] }, { name: "b", face: [], variants: [{ assets: [{ key: "house_y" }] }] }], listFaceKey: [], layers: {} } as unknown as BuildingConfig;
const state = (n: number, cuts = 0, at = 0) => ({
  paths: {},
  placed: [{ id: 1, build: "g", x: 0, y: 0, cells: [], grow: { seed: 1, cuts, names: ["a", "b"], grown: Array.from({ length: n }, (_, i) => [i + at, 0, i === 1 ? 1 : 0, 0, 0]), closed: [[0, 1, 0, 0, 0]], done: [] } }],
}) as unknown as GameState;
async function shownFirst(n: number) {
  const g = new Growings(() => "c", () => Promise.resolve(new Map([["c", cfg]])));
  g.update(state(n), 0);
  await Promise.resolve();
  await Promise.resolve();
  g.update(state(n), 0.1);
  return g;
}
const scene = (g: Growings) => g.sprites()[0] as SceneMark & MarkGrowth;
const run = (g: Growings, s: GameState, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.1) g.update(s, 0.1);
};

Deno.test("a step is played by the drawing: what does not change stays, the walls do not wait, then all is as it is", async () => {
  const g = await shownFirst(1), shown = () => g.things()?.[0].things.length, heard: number[] = [];
  g.onScene = (_, beats) => heard.push(beats.length);
  assertEquals([shown(), g.sprites()], [2, []]); // as it is, at once
  g.update(state(4), 0.1);
  assertEquals([shown(), g.sprites().length, scene(g).shape, scene(g).from.length, scene(g).to.length, heard], [2, 1, "growth", 2, 5, [5]]);
  assert(g.solids(3.5, 0.5).length > 0);
  const mark = scene(g);
  g.update(state(4), 0.1);
  assert(scene(g) === mark, "sent once");
  run(g, state(4), 2);
  assertEquals([shown(), g.sprites()], [5, []]);
});

Deno.test("a quarter on a slope: the way tiles that climb have a lighter picture of their own, the others keep theirs", async () => {
  const ways = { ...cfg, startTileOptions: [{ name: "a", face: [], layer: "path", variants: [{ assets: [{ key: "home4_way_NE" }] }] }] } as unknown as BuildingConfig;
  const g = new Growings(() => "c", () => Promise.resolve(new Map([["c", ways]])));
  const p = { id: 1, build: "g", x: 5, y: 5, cells: [0, 1, 2].map((i) => ({ x: 5 + i, y: 5 })), grow: { seed: 1, level: 2, cuts: 0, names: ["a"], grown: [0, 1, 2].map((i) => [i, 0, 0, 0, 0]), closed: [], relief: [0, 0, 1], done: [] } };
  const s = { paths: {}, placed: [p] } as unknown as GameState;
  g.update(s, 0);
  await Promise.resolve();
  await Promise.resolve();
  g.update(s, 0.1);
  const things = g.things()![0].things;
  assertEquals(things.map((t) => [t.x, t.key.includes("#"), !!t.floor]), [[5, false, true], [6, true, true], [7, false, true]]);
});

Deno.test("steps that follow each other wait for the scene of now, then play as one", async () => {
  const g = await shownFirst(1);
  g.update(state(2), 0.1);
  const first = scene(g);
  g.update(state(3), 0.1);
  g.update(state(5), 0.1);
  assert(scene(g) === first);
  run(g, state(5), 1.2);
  assertEquals([scene(g).from.length, scene(g).to.length], [3, 6]);
  run(g, state(5), 1.3);
  assertEquals(g.sprites(), []);
});

Deno.test("units taken out play too, even when as many tiles are there as before", async () => {
  const g = await shownFirst(4);
  g.update(state(4, 1, 1), 0.1);
  assertEquals([scene(g).from.length, scene(g).to.length], [5, 5]);
  run(g, state(4, 1, 1), 2);
  g.things();
  g.update(state(2, 2), 0.1);
  assert(scene(g).to.length < scene(g).from.length);
});

Deno.test("lit tiles are tinted sprites in the place of their pictures", async () => {
  const g = await shownFirst(3);
  g.things();
  g.lit(1, new Map([["0,0", "#ff3020"]]));
  assertEquals(g.things()![0].things.length, 3);
  assertEquals(g.sprites().map((s) => (s as SceneSprite).tint), ["#ff3020"]);
  g.lit(1, null);
  assertEquals([g.things()![0].things.length, g.sprites()], [4, []]);
});

Deno.test("the order keeps the player's order", () => {
  const u = addUnit(addUnit(addUnit([], "a"), "a"), "b");
  assertEquals(u, [{ kind: "a", n: 2 }, { kind: "b", n: 1 }]);
  assertEquals(dropUnit(u, 1), [{ kind: "a", n: 2 }]);
});

Deno.test("the sails of a grown windmill turn over it; they are still when less movement is asked", async () => {
  const sail = "3d-craft4_sails_wall_1_3", mill = { ...cfg, startTileOptions: [{ name: "a", face: [], variants: [{ assets: [{ key: "mill" }, { key: sail, h: 3 }] }] }] } as unknown as BuildingConfig;
  for (const calm of [false, true]) {
    const g = new Growings(() => "c", () => Promise.resolve(new Map([["c", mill]]))), s = state(1);
    s.placed[0].grow!.closed = [];
    g.calm = () => calm;
    g.update(s, 0);
    await Promise.resolve();
    await Promise.resolve();
    g.update(s, 0.1);
    const keys = g.things()![0].things.map((t) => (t as { key: string }).key), over = g.sprites() as SceneSprite[];
    assertEquals(keys.some((k) => k.startsWith(sail)), calm);
    assertEquals([over.length, over.every((o) => o.cycle!.length === 4 && o.fps! > 0)], [calm ? 0 : 4, true]);
    assertEquals(g.sprites()[0], over[0], "the same ones, sent once");
  }
});

Deno.test("the town ground is told once, taken away with its quarter, and painted again on a new land", async () => {
  const paved = { ...cfg, startTileOptions: [{ name: "a", face: [], layer: "FP", variants: [{ assets: [{ key: "3d-home4_ground_0_NE" }] }] }] } as unknown as BuildingConfig;
  const g = new Growings(() => "c", () => Promise.resolve(new Map([["c", paved]])));
  // as the scene asks, at each frame
  const town = () => (g.things(), g.town());
  const s = { paths: {}, placed: [{ id: 1, build: "g", x: 5, y: 5, cells: [], grow: { seed: 1, names: ["a"], grown: [[0, 0, 0, 0, 0], [1, 0, 0, 0, 0], [0, 1, 0, 0, 0], [1, 1, 0, 0, 0]], closed: [], done: [] } }] } as unknown as GameState;
  g.update(s, 0);
  await Promise.resolve();
  await Promise.resolve();
  g.update(s, 0.1);
  const first = town();
  assertEquals([first?.length, first?.every((t) => t.color)], [4, true]);
  g.update(s, 0.1);
  assertEquals(town(), undefined);
  // the same land without its game: the land shows again
  g.clear();
  assertEquals(town()?.map((t) => t.color), [null, null, null, null]);
  g.update(s, 0.1);
  assertEquals(town()?.length, 4);
  // another land, not painted yet, and the same quarter on it
  g.clear(true);
  g.update(s, 0.1);
  assertEquals(town(), first);
});
