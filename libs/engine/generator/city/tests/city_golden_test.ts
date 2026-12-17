/**
 * Golden test: the city algorithm on a fixed test terrain ends with the same
 * levels, colours and frise tiles. Safety net for moving the map (STORY_001).
 *
 * If you change the city on purpose, record the file again:
 *   RECORD=1 deno test -A @iso-engine/generator/city/tests
 */
import { assertAlmostEquals, assertEquals } from "@std/assert";
import { SimCity } from "../sim/city.ts";
import { MapCityWorld, previewBuildings } from "../mapWorld.ts";
import { packRgb } from "../sim/world.ts";
import { MapStore } from "../../../map/store.ts";
import { MapActions } from "../../../map/actions/mapActions.ts";
import { TEST_TERRAIN, TestSource } from "../../../map/source.ts";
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

// Levels: the fixture was recorded with float32 levels; the shared map keeps float64 (1e-4 tolerance).
function run(): Golden {
  const source = new TestSource({ ...TEST_TERRAIN, size: SIZE });
  const store = new MapStore(source);
  source.blockTiles(store);
  const world = new MapCityWorld(
    store,
    new MapActions(store),
    previewBuildings(14, 0),
  );
  const half = SIZE / 2;
  const r = new SimCity(world, half, half, cityParamOf(defaultCityConf()))
    .run();
  const lvl: number[] = [], color: number[] = [], frise: number[] = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const t = store.getTile(x, y);
      lvl.push(Math.fround(t.lvl));
      // -1 = the tile kept its ground colour.
      const c = packRgb(t.color);
      color.push(c === packRgb(t.genColor) ? -1 : c);
      frise.push(t.isFrise ? 1 : 0);
    }
  }
  return { steps: r.steps.length, nodes: r.nodes.length, lvl, color, frise };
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
  for (let i = 0; i < g.lvl.length; i++) {
    assertAlmostEquals(now.lvl[i], g.lvl[i], 1e-4, `lvl[${i}]`);
  }
});
