import { assert, assertEquals } from "@std/assert";
import type { BuildingConfig } from "../../../libs/engine/generator/building/types.ts";
import type { LayoutTile } from "../../../libs/engine/generator/building/villageLayout.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { Growings } from "../web/js/play/growings.ts";
import { LONGEST, SHORTEST, waveAt, waveSeconds } from "../web/js/play/wave.ts";
import { addUnit, dropUnit, moveUnit } from "../web/js/ui/dialogs/growDialog.ts";

const cfg = { id: "c", startTileOptions: [{ name: "a", face: [], variants: [{ assets: [{ key: "house_x" }] }] }], listFaceKey: [], layers: {} } as unknown as BuildingConfig;
const state = (n: number) => ({
  paths: {},
  placed: [{ id: 1, build: "g", x: 0, y: 0, grow: { names: ["a"], grown: Array.from({ length: n }, (_, i) => [i, 0, 0, 0, 0]), closed: [[0, 1, 0, 0, 0]], done: [] } }],
}) as unknown as GameState;

Deno.test("a growth is shown as a wave over the building, which stays whole", async () => {
  const g = new Growings(() => "c", () => Promise.resolve(new Map([["c", cfg]])));
  const shown = () => g.things()?.[0].things.length;
  g.update(state(1), 0);
  await Promise.resolve();
  await Promise.resolve();
  g.update(state(1), 0.1);
  assertEquals(shown(), 2); // as it is, at once
  g.update(state(4), 0.1);
  assertEquals(shown(), 0); // drawn by the sprites of the wave
  assert(g.sprites().length >= 2);
  assert(g.solids(0.5, 0.5).length > 0); // the walls do not wait
  for (let i = 0; i < 20; i++) g.update(state(4), 0.5);
  assertEquals(shown(), 5);
  assertEquals(g.sprites(), []);
});

Deno.test("the wave lasts a few seconds; new tiles drop, a yard has its earth first", () => {
  const tile = (x: number, key: string): [string, LayoutTile] => [`${x},0`, { x, y: 0, solid: null, items: [{ key, up: 0, ox: 0, oy: 0 }] }];
  const wave = { from: new Map([tile(0, "a"), tile(1, "wall")]), to: new Map([tile(0, "a"), tile(1, "room"), tile(2, "wall")]), added: [{ x: 1, y: 0 }] };
  const keys = (at: number) => waveAt(wave, at)!.map((w) => w.tile.items[0].key);
  assertEquals(waveSeconds(wave), SHORTEST);
  const start = waveAt(wave, 0)!;
  assertEquals(keys(0), ["a", "room"]);
  assert(start[1].lift > 0 && start[1].dark);
  assertEquals(keys(SHORTEST - 0.01), ["a", "room", "wall"]);
  assertEquals(waveAt(wave, SHORTEST), null);
  const yard = { from: new Map(), to: new Map([tile(0, "3d-yard_crates")]), added: [{ x: 0, y: 0 }] };
  assertEquals(waveAt(yard, 0)![0].alpha, 0);
  assertEquals(waveAt(yard, 2)![0].alpha, 1);
  const long = { ...wave, added: Array.from({ length: 80 }, (_, i) => ({ x: i, y: 0 })), to: new Map(Array.from({ length: 80 }, (_, i) => tile(i, "room"))) };
  assertEquals(waveSeconds(long), LONGEST);
});

Deno.test("each ring closes the building round the tiles grown so far", () => {
  const tile = (x: number, key: string): [string, LayoutTile] => [`${x},0`, { x, y: 0, solid: null, items: [{ key, up: 0, ox: 0, oy: 0 }] }];
  const wave = {
    from: new Map([tile(0, "a"), tile(1, "wall")]),
    to: new Map([tile(0, "a"), tile(1, "room"), tile(2, "corner"), tile(3, "room"), tile(4, "wall")]),
    added: [{ x: 1, y: 0 }, { x: 3, y: 0 }],
    after: [new Map([tile(0, "a"), tile(1, "room"), tile(2, "wall")])],
  };
  const at = (s: number) => Object.fromEntries(waveAt(wave, s)!.map((w) => [w.tile.x, w.tile.items[0].key]));
  // the first ring: closed round one new tile, not the final outline
  assertEquals(at(1.2), { 0: "a", 1: "room", 2: "wall", 3: "room" });
  assertEquals(at(SHORTEST - 0.01), { 0: "a", 1: "room", 2: "corner", 3: "room", 4: "wall" });
});

Deno.test("the order keeps the player's order", () => {
  const u = addUnit(addUnit(addUnit([], "a"), "a"), "b");
  assertEquals(u, [{ kind: "a", n: 2 }, { kind: "b", n: 1 }]);
  assertEquals(moveUnit(u, 1, -1), [{ kind: "b", n: 1 }, { kind: "a", n: 2 }]);
  assertEquals(dropUnit(u, 1), [{ kind: "a", n: 2 }]);
});
