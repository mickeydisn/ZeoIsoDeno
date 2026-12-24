/** The squares the worker draws in a game are the land the rules see. */
import { assert, assertEquals } from "@std/assert";
import { CHUNK_SIZE } from "@iso-engine/core/const.ts";
import { plantPicture } from "@iso-engine/asset/isoLife/trees.ts";
import { LANDS } from "@iso-engine/asset/isoLife/ground.ts";
import type { GameLand } from "@iso-engine/generator/map/land.ts";
import { packGameSquare } from "@iso-game/runtime/gameLandRole.ts";
import { WATER } from "@iso-game/render/scene/landKinds.ts";
import { LAND_SIDE } from "@iso-game/render/scene/land.ts";

Deno.test("a square has the level, the colour and the plants of its tiles, taken ones included", () => {
  const land = {
    conf: { biomes: { biomes: [{ name: "Plaine" }, { name: "Plage" }] } },
    chunk: () => ({ biome: new Uint8Array(CHUNK_SIZE * CHUNK_SIZE).fill(1) }),
    wetTile: (x: number) => x > LAND_SIDE,
    lvlAt: (x: number, y: number) => x + y / 100,
    colorAt: () => [1, 2, 3],
    plantAt: (x: number, y: number, all: boolean) => all && x === LAND_SIDE + 2 && y === -1 ? { label: "tree_oak" } : null,
  } as unknown as GameLand;
  const s = packGameSquare(land, 1, -1);
  assertEquals([s.levels[0], s.colors[0]], [Math.fround(LAND_SIDE - LAND_SIDE / 100), 0x010203]);
  assertEquals([s.kinds[0], s.kinds[LAND_SIDE]], [LANDS.indexOf("sand"), WATER]);
  assertEquals(s.things, [{ key: plantPicture("tree_oak", LAND_SIDE + 2, -1, [1, 2, 3]), x: LAND_SIDE + 2, y: -1, z: LAND_SIDE + 2 - 0.01, up: 0 }]);
  assert(CHUNK_SIZE % LAND_SIDE === 0 || LAND_SIDE % CHUNK_SIZE === 0);
});

Deno.test("the red moon is drawn as earth, the land of home as before", async () => {
  const { redLand } = await import("../runtime/gameLandRole.ts");
  const land = (name: string) => ({ conf: { biomes: JSON.parse(Deno.readTextFileSync(new URL(`../../iso-config/generator-map/${name}/biomes.json`, import.meta.url))) } }) as never;
  assertEquals(["lune-rousse", "bois-vallee", "oceane"].map((n) => redLand(land(n))), [true, false, false]);
});
