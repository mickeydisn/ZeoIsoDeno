import { assert, assertEquals } from "@std/assert";
import { compileMap, generateRegion } from "@iso-engine/generator/map/generate.ts";
import { defaultMapConf } from "@iso-engine/generator/map/conf/defaults.ts";
import { cellsOf, overlay, resample } from "../cells.ts";
import { camp, pass } from "../../../libs/engine/game/tests/helpers.ts";
import { parseWorlds, serializeWorlds } from "@iso-engine/game/worldSave.ts";
import { readActors, writeActors } from "../actorSave.ts";

Deno.test("characters saved come back on their tiles; a bad save is empty", () => {
  const places = [{ x: 3.4, z: -7.6 }, { x: 0, z: 12 }];
  assertEquals(readActors(writeActors(places)), [{ x: 3, z: -8 }, { x: 0, z: 12 }]);
  assertEquals(readActors("{oops"), []);
  assertEquals(readActors(null), []);
  assertEquals(readActors('[[1,"a"],[2,3]]'), [{ x: 2, z: 3 }]);
});

Deno.test("a chunk of the 2D generator becomes scene data: same tiles, coarser, and laid back", () => {
  const conf = defaultMapConf(), cm = compileMap(conf);
  const region = generateRegion(conf, { x: 0, y: 0, size: 32, step: 1 }, undefined, cm);
  const exact = cellsOf(region);
  assertEquals([exact.size, exact.lvl.length, exact.rgb.length], [32, 1024, 3072]);
  const coarse = resample(exact, 0, 0, 16, 2);
  assertEquals(coarse.lvl[17], exact.lvl[2 * 32 + 2]);
  assertEquals(coarse.item[17], exact.item[2 * 32 + 2]);
  const flat = resample(exact, 0, 0, 32, 1);
  flat.lvl.fill(-99);
  assert(overlay(flat, exact));
  assertEquals(flat.lvl, exact.lvl);
});

Deno.test("a world saved is read back the same: the camp, its people and their places", () => {
  const earth = pass(camp().state, 60).state;
  const back = parseWorlds(serializeWorlds({ earth }));
  assertEquals(back.problems, []);
  assertEquals(back.worlds.earth, earth);
});

Deno.test("the 3D reaches the 2D game by one door: the walker", async () => {
  const dir = new URL("../", import.meta.url);
  const found: string[] = [];
  const walk = async (folder: URL) => {
    for await (const e of Deno.readDir(folder)) {
      if (e.isDirectory && e.name !== "tests") await walk(new URL(`${e.name}/`, folder));
      else if (!e.isDirectory && e.name.endsWith(".ts")) {
        const text = await Deno.readTextFile(new URL(e.name, folder));
        for (const m of text.matchAll(/(?:from\s+|import\()\s*"(@iso-game\/[^"]+)"/g)) found.push(m[1]);
      }
    }
  };
  await walk(dir);
  const outside = found.filter((s) => !s.startsWith("@iso-game/3d/")).sort();
  assertEquals(outside, ["@iso-game/core/walker.ts", "@iso-game/world/entity/walker.ts"]);
});
