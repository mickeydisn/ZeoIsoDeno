/** Collisions, keyboard axes, the day clock, tap to inspect, the minimap. */
import { GAME2_OPTIONS } from "@iso-game/protocol/gameOptions.ts";
import { assert, assertEquals } from "@std/assert";
import { collide, isSolidTile } from "../handlers/game/handler/collision.ts";
import { settle, tickUpdateKeyboard } from "../handlers/game/handler/tickUpdateKeyboard.ts";
import { GameState } from "../runtime/state/gameState.ts";
import { advanceClock, DAY_SETTINGS } from "../features/clock/dayClock.ts";
import { buildingAt, citizenAt } from "../features/inspect/inspect.ts";
import { inspectFeature } from "../features/inspect/index.ts";
import { sampleMinimap } from "../features/minimap/minimap.ts";

const mark = (type: string) => ({ toJsonInfo: () => ({ isFaceConfiguredType: type }) });

Deno.test("solid: a building or a citizen, not a path or plain ground", () => {
  assert(isSolidTile({ building: mark("grow") }));
  assert(isSolidTile({ entities: [{}] }));
  assert(!isSolidTile({ building: mark("Path_compat") }));
  assert(!isSolidTile({ entities: [] }));
  assert(!isSolidTile(undefined));
});

Deno.test("collide: stops, slides along a wall, and lets a stuck player out", () => {
  // the sprite stands one tile before the position (see playerClimb.ts): a wall on the sprite column x = 0
  const wall = (x: number, _y: number) => x === 0;
  const from = { xf: 0, yf: 0 };
  assertEquals(collide(from, 0.6, 0, 1, wall), null);
  assertEquals(collide(from, 0.6, 0.6, 1, wall), { xf: 0, yf: 0.6 });
  assertEquals(collide({ xf: 1, yf: 0 }, 1.25, 0, 1, wall), { xf: 1.25, yf: 0 });
});

Deno.test("keyboard: the axis no key pushes slides back to the tile centre", () => {
  assertEquals(settle(2.1, 0.25), 2);
  assertEquals(settle(2.4, 0.25), 2.15);
  const state = new GameState();
  state.playerState.setCenter(0, 0);
  state.playerState.yf = 0.4;
  tickUpdateKeyboard(state, { up: true }, () => 0);
  assertEquals(state.playerState.xf, 0.25);
  assert(Math.abs(state.playerState.yf - 0.15) < 1e-9);
});

Deno.test("keyboard: a solid tile blocks the player", () => {
  const state = new GameState();
  state.playerState.setCenter(0, 0);
  for (let i = 0; i < 20; i++) tickUpdateKeyboard(state, { up: true }, () => 0, (x) => x >= 0);
  assert(Math.round(state.playerState.xf) <= 0, `${state.playerState.xf}`);
});

Deno.test("clock: one newDay per day, a long pause does not jump", () => {
  const days: number[] = [];
  const emit = (_name: string, payload: unknown) => days.push((payload as { day: number }).day);
  const state = { clockTime: 0, clockHour: 0 };
  advanceClock(state, 3600, emit as never);
  assertEquals(state.clockTime, 1);
  state.clockTime = DAY_SETTINGS.dayMinutes * 60 * (1 - DAY_SETTINGS.startHour / 24) - 0.5;
  advanceClock(state, 1, emit as never);
  advanceClock(state, 1, emit as never);
  assertEquals(days, [1]);
});

Deno.test("inspect: a citizen next to the tap, a building and its size", () => {
  const data = { x: 0, y: 0, config: "house" };
  const tiles = new Map<string, unknown>([
    ["0,0", { building: { building: data } }],
    ["1,0", { building: { building: data } }],
    ["2,0", { building: { building: { ...data } } }],
    ["5,5", { entities: [{ name: "Zar", activity: "resting" }] }],
  ]);
  const at = (x: number, y: number) => tiles.get(`${x},${y}`) as never;
  assertEquals(buildingAt(at, 0, 0), { kind: "building", config: "house", tiles: 2, x: 0, y: 0 });
  assertEquals(buildingAt(at, 9, 9), null);
  assertEquals(citizenAt(at, 4, 5), { kind: "citizen", name: "Zar", activity: "resting", x: 5, y: 5 });
});

Deno.test("minimap: colours, buildings, citizens, the player in the middle", () => {
  const map = sampleMinimap((x, y) => ({ color: [x + 10, 0, 0], building: x === 1 && y === 0 ? {} : undefined, entities: x === 0 && y === 1 ? [1] : [] }), 0, 0, 1, 1);
  assertEquals(map.size, 3);
  assertEquals(map.cells[4], 10 << 16); // the player's tile
  assertEquals(map.cells[5], 0x9a6a45);
  assertEquals(map.citizens, [1]); // north of the player
});

Deno.test("a tap on a box opens it, even with a citizen on the tile beside", () => {
  const box = { name: "b" };
  const tiles: Record<string, unknown> = { "4,5": { itemsBox: box }, "5,5": { entities: [{ name: "Zar" }] } };
  const sent: string[] = [];
  const ctx = {
    tools: { activeKey: () => null },
    services: { options: GAME2_OPTIONS, map: { getTileNoGen: (x: number, y: number) => tiles[`${x},${y}`] } },
    emit: (name: string) => sent.push(name),
  };
  inspectFeature.beforeClick!({ x: 4, y: 5 }, ctx as unknown as Parameters<NonNullable<typeof inspectFeature.beforeClick>>[1]);
  assertEquals(sent, ["itemsBoxOverlayOpen"]);
});
