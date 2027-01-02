/** The squares the worker draws in a game are the land the rules see. */
import { assert, assertEquals } from "@std/assert";
import { CHUNK_SIZE } from "@iso-engine/core/const.ts";
import { plantPicture } from "@iso-engine/asset/isoLife/land/trees.ts";
import { LANDS } from "@iso-engine/asset/isoLife/land/ground.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { GameLand } from "@iso-engine/generator/map/land.ts";
import { landConf } from "@iso-engine/generator/map/lands/lands.ts";
import { packGameSquare } from "@iso-game/runtime/gameLandRole.ts";
import { WATER } from "@iso-engine/asset/isoLife/land/landKinds.ts";
import { LAND_SIDE } from "@iso-game/render/scene/ground/land.ts";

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

Deno.test("the worker's square is the same once it has dropped its chunks", () => {
  const folder = (dir: string): Record<string, string> =>
    Object.fromEntries([...Deno.readDirSync(new URL(`../../iso-config/${dir}/`, import.meta.url))].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(new URL(`../../iso-config/${dir}/${e.name}`, import.meta.url))]));
  const land = new GameLand(landConf(parseMapFiles(folder("generator-map/bois-vallee")).conf, "vallee495"), { models: folder("asset-voxel-env/models"), sheets: folder("asset-voxel-env/sheets") });
  const square = packGameSquare(land, 1, -1);
  land.trim(0, 0);
  assert(!land.keep(0, -1));
  assertEquals(packGameSquare(land, 1, -1), square);
});
