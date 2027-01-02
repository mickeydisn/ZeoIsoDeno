/**
 * City Config Editor tests: config format, server checks, model, simulator.
 *
 *   deno test -A apps/generator-city/tests
 */
import { assert, assertEquals, assertNotEquals } from "@std/assert";
import { checkCityConf, defaultCityConf, formatCityConf } from "@iso-engine/generator/city/conf.ts";
import { CITY_SECTIONS } from "@iso-engine/generator/city/fields.ts";
import { DEFAULT_CITY_PARAM } from "@iso-engine/generator/city/params.ts";
import { CONFIG_DIR, readBuildingTypes } from "../configFiles.ts";
import {
  clampTerrain,
  hexToRgb,
  isDefault,
  isDirty,
  loadConfText,
  parseBuildingTypes,
  prepareConfig,
  resetSection,
  rgbToHex,
  setField,
  uniqueName,
  unknownBuildTypes,
} from "@iso-engine/generator/city/model.ts";
import { FileHistories } from "../../../libs/web/history.ts";
import { PathFactory } from "@iso-engine/generator/city/sim/path.ts";
import {
  regionArrays,
  runOnStore,
  runSimulation,
  type SimInput,
} from "@iso-engine/generator/city/sim/run.ts";
import { DEFAULT_TERRAIN } from "@iso-engine/generator/city/sim/terrain.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { BoundedSource, TEST_TERRAIN, TEST_WATER_LVL, TestSource } from "@iso-engine/map/source.ts";
import { GeneratorSource } from "@iso-engine/generator/map/source.ts";
import type { Tile } from "@iso-engine/map/tile.ts";
import { createRng as rng } from "@iso-engine/core/rng.ts";
import { defaultMapConf } from "@iso-engine/generator/map/conf.ts";
import { FrameCache } from "../web/ui/render.ts";

// ---------- config format ----------

Deno.test("default config: the game's defaults, no problems, stable text", () => {
  const conf = defaultCityConf();
  assertEquals(conf.count, DEFAULT_CITY_PARAM.count);
  assertEquals(conf.mainRoad, DEFAULT_CITY_PARAM.mainRoad);
  // 256 in the game's defaults is clamped to a real colour.
  assertEquals(conf.mainBuilding.color, [255, 255, 255]);
  const text = formatCityConf(conf);
  const again = checkCityConf(JSON.parse(text));
  assertEquals(again.problems, []);
  assertEquals(formatCityConf(again.conf), text);
});

Deno.test("format: fixed key order, colours on one line, one type per line", () => {
  const text = formatCityConf(defaultCityConf());
  assert(text.includes(`"color": [64, 64, 64]`));
  assert(
    text.includes(
      `"buildList": [\n      "shed_a",\n      "homestead_a",`,
    ),
  );
  const keys = [...text.matchAll(/^ {2}"(\w+)":/gm)].map((m) => m[1]);
  assertEquals(keys, [
    "version",
    "description",
    "count",
    ...CITY_SECTIONS.map((s) => s.key),
  ]);
  assert(text.endsWith("}\n"));
});

Deno.test("check: bad, missing and unknown values are listed and replaced", () => {
  const raw = JSON.parse(formatCityConf(defaultCityConf()));
  raw.count = 2.5;
  raw.mainRoad.length = -3;
  delete raw.crossingRoad.extend;
  raw.mainBuilding.buildList = [];
  raw.connectRoad.color = [1, 2];
  raw.extra = 1;
  raw.mainRoad.foo = true;
  const { conf, problems } = checkCityConf(raw);
  assertEquals(conf.count, DEFAULT_CITY_PARAM.count);
  assertEquals(conf.mainRoad.length, DEFAULT_CITY_PARAM.mainRoad.length);
  assertEquals(
    conf.crossingRoad.extend,
    DEFAULT_CITY_PARAM.crossingRoad.extend,
  );
  assertEquals(
    conf.mainBuilding.buildList,
    DEFAULT_CITY_PARAM.mainBuilding.buildList,
  );
  for (
    const where of [
      "count",
      "mainRoad.length",
      "crossingRoad.extend",
      "mainBuilding.buildList",
      "connectRoad.color",
      "extra",
      "mainRoad.foo",
    ]
  ) {
    assert(
      problems.some((p) => p.startsWith(where + ":")),
      `no problem for ${where}: ${problems.join(" | ")}`,
    );
  }
  assertEquals(checkCityConf("nope").problems[0], "not a JSON object");
});

Deno.test("server: prepareConfig refuses anything checkCityConf would fix", () => {
  const ok = prepareConfig(formatCityConf(defaultCityConf()));
  assert("text" in ok);
  assert("error" in prepareConfig("{"));
  const bad = JSON.parse(formatCityConf(defaultCityConf()));
  bad.mainRoad.alphaStep = 0;
  const res = prepareConfig(JSON.stringify(bad));
  assert("error" in res && res.error.includes("mainRoad.alphaStep"));
});

Deno.test("real iso-config/generator-city/*.json files read without problems", async () => {
  let n = 0;
  for await (const e of Deno.readDir(CONFIG_DIR)) {
    if (!e.isFile || !e.name.endsWith(".json")) continue;
    const text = await Deno.readTextFile(`${CONFIG_DIR}/${e.name}`);
    const { conf, problems } = checkCityConf(JSON.parse(text));
    assertEquals(problems, [], e.name);
    assertEquals(
      formatCityConf(conf),
      text,
      `${e.name} is not in the stable format`,
    );
    n++;
  }
  assert(n >= 1, "no config in iso-config/generator-city/");
});

Deno.test("server: the game's building types are the game configs of iso-config/building-config", async () => {
  const types = await readBuildingTypes();
  const ids = types.map((t) => t.id);
  assert(ids.includes("tunnel_hub_a") && ids.includes("shed_a"), ids.join(","));
  assert(!ids.includes("default"), "editor samples are not game buildings");
  assertEquals(
    parseBuildingTypes({
      x: `{"name":"X","game":true}`,
      y: `{"name":"Y"}`,
      z: "not json",
    }),
    [{ id: "x", name: "X" }],
  );
});

// ---------- model ----------

Deno.test("model: edits copy, defaults, dirty check", () => {
  const conf = defaultCityConf();
  const path = { section: "mainRoad" as const, key: "length" };
  const next = setField(conf, path, 30);
  assertEquals(conf.mainRoad.length, 18);
  assertEquals(next.mainRoad.length, 30);
  assert(isDefault(conf, path) && !isDefault(next, path));
  assertEquals(resetSection(next, "mainRoad").mainRoad.length, 18);
  assert(isDefault(next, { section: null, key: "count" }));

  const loaded = loadConfText(formatCityConf(conf));
  assert(!isDirty(loaded));
  loaded.conf = next;
  assert(isDirty(loaded));
  assertEquals(loadConfText("{oops").problems.length, 1);
});

Deno.test("model: names, colours, building types, terrain clamp", () => {
  assertEquals(uniqueName("city", ["default"]), "city");
  assertEquals(uniqueName("city", ["city", "city-2"]), "city-3");
  assertEquals(uniqueName("my city!", []), "my-city-");
  assertEquals(rgbToHex([64, 255, 0]), "#40ff00");
  assertEquals(hexToRgb("#40ff00"), [64, 255, 0]);
  assertEquals(hexToRgb("blue"), null);
  const list = defaultCityConf().mainBuilding.buildList;
  assertEquals(unknownBuildTypes(defaultCityConf(), list.slice(1)), [list[0]]);
  assertEquals(unknownBuildTypes(defaultCityConf(), []), []);
  const t = clampTerrain({ size: 9999, x: 3.7, map: "../x" }, DEFAULT_TERRAIN);
  assertEquals([t.size, t.x, t.y, t.map], [
    2000,
    4,
    DEFAULT_TERRAIN.y,
    "default",
  ]);
  assertEquals(
    clampTerrain({ map: "islands" }, DEFAULT_TERRAIN).map,
    "islands",
  );
});

// ---------- simulator ----------

/** The game's PathFactory.createPath as written (sorted array, includes). */
function originalPath(
  world: MapStore,
  a: Tile,
  b: Tile,
  axeCount: number,
): Tile[] | null {
  const valid = (t: Tile) => !t.building && !t.isBlock && t.isLoaded;
  const score = (t1: Tile, t2: Tile) =>
    PathFactory.tilesMoveCount(t1, t2) - (t1.building ? 100 : 0);
  const all: Tile[] = [a];
  let open = [{ score: score(a, b), tile: a }];
  const parent: Record<string, Tile> = {};
  let i = 0;
  while (open.length && i++ < 2000 && !all.includes(b)) {
    open.sort((x, y) => x.score - y.score);
    const best = open.shift()!.tile;
    const nears = axeCount === 4 ? best.nearTiles : best.nearSquareTiles;
    for (
      const n of nears.filter((n) =>
        PathFactory.canMove(best, n) && !all.includes(n) && valid(n)
      )
    ) {
      all.push(n);
      parent[`${n.x}_${n.y}`] = best;
      open.push({ score: score(n, b), tile: n });
    }
    open = [...open];
  }
  if (!all.includes(b)) return null;
  const list: Tile[] = [];
  let cur: Tile | undefined = b;
  i = 0;
  while (cur && i++ < 500) {
    list.push(cur);
    cur = parent[`${cur.x}_${cur.y}`];
  }
  void world;
  return list.reverse();
}

Deno.test("sim: the heap pathfinder finds the game's exact paths", () => {
  const source = new TestSource({
    ...TEST_TERRAIN,
    size: 80,
    seed: 7,
    rocks: 0.08,
    relief: 30,
  });
  const world = new MapStore(source);
  source.blockTiles(world);
  const random = rng(11);
  let found = 0;
  for (let k = 0; k < 60; k++) {
    const a = world.getTile(
      Math.floor(random() * 80),
      Math.floor(random() * 80),
    );
    const b = world.getTile(
      Math.floor(random() * 80),
      Math.floor(random() * 80),
    );
    for (const axe of [4, 8]) {
      const pf = new PathFactory(world);
      pf.axeCount = axe;
      const mine = pf.createPath(a, b);
      const theirs = originalPath(world, a, b, axe);
      assertEquals(
        mine?.map((t) => `${t.x},${t.y}`),
        theirs?.map((t) => `${t.x},${t.y}`),
        `${a.x},${a.y} -> ${b.x},${b.y} axe ${axe}`,
      );
      if (mine) found++;
    }
  }
  assert(found > 20, `only ${found} paths found: test map too blocked`);
});

const MAP = defaultMapConf();
const input = (dx = 0): SimInput => ({
  conf: defaultCityConf(),
  map: MAP,
  terrain: { ...DEFAULT_TERRAIN, x: DEFAULT_TERRAIN.x + dx },
  start: null,
});

Deno.test("sim: the preview map is the shared map's terrain (the game's tiles)", () => {
  const p = { ...DEFAULT_TERRAIN, size: 64 };
  const gen = new GeneratorSource();
  gen.setConf(MAP);
  const store = new MapStore(new BoundedSource(gen, p.x, p.y, p.size));
  const t = regionArrays(store, p.x, p.y, p.size, MAP.world.waterLvl);
  // The same cells the game's chunks are made of.
  const CH = 32;
  for (const [i, j] of [[0, 0], [17, 5], [63, 63], [40, 9]]) {
    const x = p.x + i, y = p.y + j;
    const cx = Math.floor(x / CH), cy = Math.floor(y / CH);
    const cell = gen.chunk(cx, cy)[(x - cx * CH) * CH + (y - cy * CH)];
    const k = j * p.size + i;
    assertEquals(t.lvl[k], Math.fround(cell.lvl));
    assertEquals([...t.rgb.slice(k * 3, k * 3 + 3)], [
      ...cell.genColor.slice(0, 3),
    ]);
    assertEquals(t.water[k], cell.fLvl < MAP.world.waterLvl ? 1 : 0);
  }
  assertEquals(t.block.filter((b) => b).length, 0);
});

Deno.test("sim: same input, same city; the default config grows roads and buildings", () => {
  const a = runSimulation(input(0));
  const b = runSimulation(input(0));
  assertEquals(
    a.steps.map((s) => [s.kind, s.from, s.to]),
    b.steps.map((s) => [s.kind, s.from, s.to]),
  );
  assertEquals({ ...a.stats, ms: 0 }, { ...b.stats, ms: 0 });
  assert(a.stats.roads > 5, `roads: ${a.stats.roads}`);
  assert(a.stats.buildings > 5, `buildings: ${a.stats.buildings}`);
  assertEquals(
    a.steps.filter((s) =>
      s.loop >= 0 && s.section !== "mainBuilding" && s.kind !== "connect"
    ).length,
    a.input.conf.count,
  );
  assertNotEquals(
    JSON.stringify(runSimulation(input(-260)).steps.map((s) => s.to)),
    JSON.stringify(a.steps.map((s) => s.to)),
  );
});

Deno.test("sim: on negative world tiles, step ends are local, like the paths", () => {
  const r = runSimulation(input(-260));
  const near = (a: number[], x: number, y: number) =>
    Math.hypot(a[0] - x, a[1] - y) <= 4;
  let checked = 0;
  for (const s of r.steps) {
    if (s.kind === "none" || !s.path) continue;
    const p = s.path, n = p.length;
    const ends = (near(s.from, p[0], p[1]) && near(s.to, p[n - 2], p[n - 1])) ||
      (near(s.to, p[0], p[1]) && near(s.from, p[n - 2], p[n - 1]));
    assert(ends, `step ends ${s.from} -> ${s.to}, path ${p[0]},${p[1]} -> ${p[n - 2]},${p[n - 1]}`);
    checked++;
  }
  assert(checked > 5, `steps checked: ${checked}`);
});

Deno.test("sim: no road step -> only the start node; a blocked start moves to a free tile", () => {
  const conf = defaultCityConf();
  conf.count = 0;
  conf.mainBuilding.count = 0;
  const source = new TestSource({ ...TEST_TERRAIN, size: 60, water: 0.3 });
  const store = new MapStore(source);
  source.blockTiles(store);
  const blocked = source.block.indexOf(1);
  assert(blocked >= 0, "test map has no blocked tile");
  const want = { x: blocked % 60, y: Math.floor(blocked / 60) };
  const r = runOnStore(
    {
      ...input(),
      conf,
      start: want,
      terrain: { ...DEFAULT_TERRAIN, x: 0, y: 0, size: 60 },
    },
    store,
    TEST_WATER_LVL,
    1,
  );
  assertEquals(r.steps.length, 0);
  assertEquals(r.nodes.length, 1);
  assertEquals(r.terrain.block[r.start.y * r.terrain.size + r.start.x], 0);
  assertNotEquals(r.start, want);
});

Deno.test("replay: a frame is the same going forward or back", () => {
  const r = runSimulation(input(130));
  const k = Math.floor(r.steps.length / 2);
  const fresh = new FrameCache(r).at(k);
  const cache = new FrameCache(r);
  cache.at(r.steps.length);
  const back = cache.at(k);
  assertEquals(back.color, fresh.color);
  assertEquals(back.lvl, fresh.lvl);
  assertEquals(back.build, fresh.build);
  // The last frame has every road tile and building tile of the stats.
  const end = new FrameCache(r).at(r.steps.length);
  assertEquals(end.color.filter((c) => c !== -1).length, r.stats.roadTiles);
  assertEquals(end.build.filter((b) => b !== 0).length, r.stats.buildTiles);
});

Deno.test("undo: the step before goes back into the open config", () => {
  const file = loadConfText(formatCityConf(defaultCityConf()));
  const histories = new FileHistories<typeof file.conf>();
  histories.of("c", file.conf);
  file.conf = { ...file.conf, description: "changed" };
  histories.commit("c", file.conf);
  assert(histories.stepInto("c", file, "undo"));
  assert(!isDirty(file));
  assert(histories.stepInto("c", file, "redo"));
  assertEquals(file.conf.description, "changed");
});
