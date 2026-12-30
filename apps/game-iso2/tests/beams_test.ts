/** The lamps of a train: they go and turn with their sprite, in the world and in a turned view; the front one is white, the last one red. */
import { assert, assertAlmostEquals, assertEquals } from "jsr:@std/assert@1";
import { beamLights } from "@iso-game/render/scene/light/beams.ts";
import { turnedThing } from "@iso-game/render/scene/camera/turned.ts";
import type { SceneSprite } from "@iso-game/protocol/scene.ts";
import { carPose } from "../web/js/play/network/monoTrains.ts";
import type { MonoTile, MonoTrain } from "@iso-engine/game/mono/types.ts";

const beam = { yaw: 0, turn: Math.PI / 2, ahead: 0.5, up: 1, r: 8, spread: 0.2, color: "#ffffff" };
const car: SceneSprite = { kind: "sprite", id: "a", label: "car", x: 2, y: 3, w: 1, h: 1, dir: "NE", lift: 3, beam, move: { x: 4, y: 3, ms: 100 } };

Deno.test("a beam goes and turns with its sprite, then stays", () => {
  const at = (now: number) => beamLights([{ s: car, since: 0 }], now, () => 10)[0];
  assertAlmostEquals(at(0).x, 3);
  assertEquals([at(0).z, at(0).moves, at(100).moves], [14, true, false]);
  const half = at(50);
  assertAlmostEquals(half.beam!.dx, Math.SQRT1_2);
  assertAlmostEquals(half.x, 3.5 + 0.5 * Math.SQRT1_2);
  assertAlmostEquals(at(500).beam!.dy, 1);
});

Deno.test("in a turned view the beam still leaves by the nose", () => {
  for (const [turn, dx, dy] of [[1, 0, 1], [2, -1, 0], [3, 0, -1]]) {
    const s = turnedThing(turn, { ...car, move: undefined }) as SceneSprite, { beam: way } = beamLights([{ s, since: 0 }], 0, () => 0)[0];
    assertAlmostEquals(way!.dx, dx, 1e-9);
    assertAlmostEquals(way!.dy, dy, 1e-9);
  }
});

Deno.test("the front engine lights the way, the last one shows red behind, the wagons nothing", () => {
  const track: Record<string, MonoTile> = {};
  for (let x = 0; x < 10; x++) track[`${x},0`] = { h: 3, links: 5 };
  const t = { id: 1, wagons: 2, tiles: Object.keys(track), at: 8 } as unknown as MonoTrain;
  const [front, , wagon, last] = [0, 1, 2, 3].map((i) => carPose(track, t, i, 0, 8).beam);
  assert(front && last && !wagon);
  assertAlmostEquals(Math.cos(front.yaw), 1);
  assertAlmostEquals(Math.cos(last.yaw), -1);
  assert(front.r > last.r && last.color === "#ff5048");
  assertEquals(carPose(track, t, 0, 1, 8).beam, undefined);
});
