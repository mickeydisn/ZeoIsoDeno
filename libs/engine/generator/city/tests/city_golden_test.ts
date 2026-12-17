/**
 * Golden test: the city algorithm on a fixed test terrain ends with the same
 * levels, colours and frise tiles. Safety net for moving the map (STORY_001).
 *
 * If you change the city on purpose, record the file again:
 *   RECORD=1 deno test -A libs/engine/generator/city/tests
 */
import { assertAlmostEquals, assertEquals } from "@std/assert";
import { SimCity } from "../sim/city.ts";
import { SimWorld } from "../sim/world.ts";
import { makeTestTerrain, TEST_TERRAIN } from "../sim/terrain.ts";
import { cityParamOf, defaultCityConf } from "../conf.ts";

const SIZE = 80;
const FILE = new URL("./city_golden.json", import.meta.url);

interface Golden {
  steps: number;
  nodes: number;
  lvl: number[];
  color: number[];
  frise: number[];
}

function run(): Golden {
  const world = new SimWorld(makeTestTerrain({ ...TEST_TERRAIN, size: SIZE }));
  const half = SIZE / 2;
  const r = new SimCity(world, half, half, cityParamOf(defaultCityConf())).run();
  return {
    steps: r.steps.length,
    nodes: r.nodes.length,
    lvl: Array.from(world.lvl),
    color: Array.from(world.color),
    frise: Array.from(world.frise),
  };
}

Deno.test("city golden: levels, colours and frise of the default city on the test terrain", () => {
  const now = run();
  if (Deno.env.get("RECORD")) {
    Deno.writeTextFileSync(FILE, JSON.stringify(now));
    return;
  }
  const g: Golden = JSON.parse(Deno.readTextFileSync(FILE));
  assertEquals(now.steps, g.steps);
  assertEquals(now.nodes, g.nodes);
  assertEquals(now.color, g.color);
  assertEquals(now.frise, g.frise);
  assertEquals(now.lvl.length, g.lvl.length);
  for (let i = 0; i < g.lvl.length; i++) assertAlmostEquals(now.lvl[i], g.lvl[i], 1e-6, `lvl[${i}]`);
});
