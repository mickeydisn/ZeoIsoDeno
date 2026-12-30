/**
 * The city with the game's real buildings: its ids exist, a golden city, enough buildings on
 * several seeds, the districts, and the plan drawn on a map without running the city again.
 *
 * If you change the city or the buildings on purpose, record the golden file again:
 *   RECORD=1 deno test -A libs/engine/generator/city/tests/city_buildings_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { applyCityPlan, type BuildingOf, type CityPlan, planCity } from "../plan.ts";
import { checkCityConf, cityParamOf, defaultCityConf, formatCityConf } from "../conf.ts";
import { type CityPathParam, DEFAULT_CITY_PARAM } from "../params.ts";
import { nearestFree, regionArrays } from "../sim/run.ts";
import { districtAt } from "../sim/districts.ts";
import { MapStore } from "../../../map/store.ts";
import { MapActions } from "../../../map/actions/mapActions.ts";
import { TEST_TERRAIN, TEST_WATER_LVL, TestSource } from "../../../map/source.ts";
import { buildingSizes } from "../../building/assets/model.ts";
import { BUILDINGS, readConf } from "../../building/tests/buildings.ts";

const SIZE = 160;
const FILE = new URL("./city_buildings_golden.json", import.meta.url);
/** Fewer buildings than this in a city of the default config is a broken generator. */
const MIN_BUILDINGS = 10;

const buildingOf: BuildingOf = (type, roll) => {
  const config = BUILDINGS[type];
  if (!config?.game) return undefined;
  const sizes = buildingSizes(config);
  return { config, grow: sizes[Math.min(sizes.length - 1, Math.floor(roll * sizes.length))].grow, close: 500 };
};

const CITY_FILES = readConf("generator-city");
const confOf = (name: string) => checkCityConf(CITY_FILES[name]).conf;
/** A config of iso-config/ with fewer buildings: the tests need a town, not a whole capital. */
const small = (name: string) => ({ ...cityParamOf(confOf(name)), count: 30, mainBuilding: { ...confOf(name).mainBuilding, count: 30 } });

/** The city planned from the free tile nearest the centre of `map`. */
function plan(map: MapStore, param: CityPathParam): CityPlan & { start: { x: number; y: number } } {
  const start = nearestFree(regionArrays(map, 0, 0, SIZE, TEST_WATER_LVL), SIZE / 2, SIZE / 2);
  return { ...planCity(map, start.x, start.y, param, buildingOf), start };
}

function testMap(seed: number): MapStore {
  const source = new TestSource({ ...TEST_TERRAIN, size: SIZE, seed });
  const store = new MapStore(source);
  source.blockTiles(store);
  return store;
}

const buildings = (plan: CityPlan) => plan.run.steps.filter((s) => s.kind === "building" && s.building!.tiles > 0);

/** What the city left on the map: level, colour, road and building of every tile. */
function snapshot(map: MapStore): string[] {
  const out: string[] = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const t = map.getTile(x, y);
      out.push(`${t.lvl} ${t.color.join()} ${t.isFrise ? 1 : 0} ${t.building ? 1 : 0} ${t.items.length}`);
    }
  }
  return out;
}

Deno.test("every building id of the city configs is a building of the game", () => {
  const lists: [string, string[]][] = [["DEFAULT_CITY_PARAM", DEFAULT_CITY_PARAM.mainBuilding.buildList]];
  for (const name of Object.keys(CITY_FILES)) {
    const conf = confOf(name);
    lists.push([name, conf.mainBuilding.buildList]);
    for (const d of conf.districts ?? []) lists.push([`${name}/${d.name}`, d.buildList]);
  }
  for (const [where, list] of lists) {
    // A camp (age 1) builds its huts itself: they need not be buildings the player can place.
    const camp = !!CITY_FILES[where] && !!confOf(where).camp;
    for (const id of list) assert(camp ? BUILDINGS[id] : BUILDINGS[id]?.game, `${where}: "${id}" is no building of the game`);
  }
});

Deno.test("city golden: the default city with the real buildings", () => {
  const now = buildings(plan(testMap(1), cityParamOf(defaultCityConf()))).map((s) => `${s.building!.type} ${s.to.join()} ${s.building!.tiles}`);
  if (Deno.env.get("RECORD")) {
    Deno.writeTextFileSync(FILE, JSON.stringify(now, null, 1) + "\n");
    return;
  }
  assertEquals(now, JSON.parse(Deno.readTextFileSync(FILE)));
});

Deno.test(`a generated city has at least ${MIN_BUILDINGS} buildings, on several seeds`, () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const n = buildings(plan(testMap(seed), small("default"))).length;
    assert(n >= MIN_BUILDINGS, `seed ${seed}: ${n} buildings`);
  }
});

Deno.test("plan: the map is only read, and drawing the plan gives the same city each time", () => {
  const map = testMap(2);
  const before = snapshot(map);
  const made = plan(map, small("default"));
  assertEquals(snapshot(map), before);
  applyCityPlan(map, new MapActions(map), made);
  const other = testMap(2);
  applyCityPlan(other, new MapActions(other), made);
  assertEquals(snapshot(map), snapshot(other));
  const marked = snapshot(map).filter((t) => t.split(" ")[3] === "1").length;
  assert(marked > 0 && marked <= buildings(made).reduce((n, s) => n + s.building!.tiles, 0), `${marked} tiles`);
});

Deno.test("districts: each building comes from the list of its slice of the city", () => {
  assertEquals([[1, 0], [0, 1], [-1, 0], [0, -1]].map(([x, y]) => districtAt(4, 0, 0, x, y)), [0, 1, 2, 3]);
  const conf = confOf("quartiers");
  assertEquals(formatCityConf(checkCityConf(JSON.parse(formatCityConf(conf))).conf), formatCityConf(conf));
  const made = plan(testMap(1), small("quartiers"));
  const used = new Set<number>();
  for (const s of buildings(made)) {
    const i = districtAt(conf.districts!.length, made.start.x, made.start.y, s.to[0], s.to[1]);
    assert(conf.districts![i].buildList.includes(s.building!.type), `${s.building!.type} in ${conf.districts![i].name}`);
    used.add(i);
  }
  assert(used.size >= 2, "one district only");
});

Deno.test("districts: a bad district is dropped and listed", () => {
  const { conf, problems } = checkCityConf({ ...defaultCityConf(), districts: [{ name: "x", buildList: [] }] });
  assertEquals(conf.districts, undefined);
  assert(problems.some((p) => p.startsWith("districts:")));
});

Deno.test("plan: each building is asked once, drawing the plan asks for nothing", () => {
  let calls = 0;
  const counted: BuildingOf = (type, roll) => (calls++, buildingOf(type, roll));
  const map = testMap(1);
  const start = nearestFree(regionArrays(map, 0, 0, SIZE, TEST_WATER_LVL), SIZE / 2, SIZE / 2);
  const made = planCity(map, start.x, start.y, DEFAULT_CITY_PARAM, counted);
  const asked = calls;
  assert(asked > 0 && made.ops.some((op) => "building" in op));
  applyCityPlan(map, new MapActions(map), made);
  assertEquals(calls, asked);
});
