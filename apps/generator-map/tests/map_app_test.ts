/**
 * Map Generator tests: the real config folders, the server's checks, the
 * model's edits and the painting of every layer.
 *
 *   deno test -A apps/generator-map/tests
 */
import { assert, assertEquals } from "@std/assert";
import { CONFIG_DIR, readMapConfigs } from "../configFiles.ts";
import {
  defaultMapConf,
  formatMapFile,
  formatMapFiles,
  parseMapFiles,
} from "@iso-engine/generator/map/conf.ts";
import { generateRegion } from "@iso-engine/generator/map/generate.ts";
import {
  ALL_LAYERS,
  MAP_STEPS,
  STEP_LAYER,
} from "@iso-engine/generator/map/viewer/layers.ts";
import {
  dirtyFiles,
  getIn,
  isDefaultAt,
  loadMap,
  MAP_TEMPLATE,
  parseNumber,
  prepareMapFiles,
  resetAt,
  setIn,
  uniqueName,
} from "@iso-engine/generator/map/viewer/model.ts";
import { DEFAULT_FILTERS, MAP_FILES } from "../web/types.ts";
import { formatNum } from "../web/ui/fields.ts";
import { FileHistories } from "../../../libs/web/history.ts";
import { paintLayer } from "@iso-engine/generator/map/viewer/paint.ts";
import {
  DIRS,
  groupItems,
  newItemGroup,
  setGroupField,
} from "../web/ui/itemGroups.ts";

Deno.test("real iso-config/generator-map/*/ folders read without problems, in the stable format", async () => {
  const configs = await readMapConfigs();
  assert(MAP_TEMPLATE in configs, "no default/ folder");
  for (const [name, files] of Object.entries(configs)) {
    const { conf, problems } = parseMapFiles(files);
    assertEquals(problems, [], name);
    for (const k of MAP_FILES) {
      assertEquals(
        formatMapFile(k, conf),
        files[k],
        `${name}/${k}.json is not in the stable format`,
      );
    }
  }
  // default/ holds the game's values.
  assertEquals(
    parseMapFiles(configs[MAP_TEMPLATE]).conf.noise,
    defaultMapConf().noise,
  );
  assert(CONFIG_DIR.endsWith("iso-config/generator-map"));
});

Deno.test("server: prepareMapFiles writes only complete, valid configs", () => {
  const files = formatMapFiles(defaultMapConf());
  const ok = prepareMapFiles(JSON.stringify({ files }));
  assert("files" in ok);
  assertEquals(ok.files, files);
  assert("error" in prepareMapFiles("{"));
  assert(
    "error" in
      prepareMapFiles(
        JSON.stringify({ files: { ...files, items: undefined } }),
      ),
  );
  const world = JSON.parse(files.world);
  world.waterLvl = 999;
  const bad = prepareMapFiles(
    JSON.stringify({ files: { ...files, world: JSON.stringify(world) } }),
  );
  assert(
    "error" in bad && bad.error.includes("world.waterLvl"),
    JSON.stringify(bad),
  );
});

Deno.test("model: path edits, defaults, dirty files", () => {
  const conf = defaultMapConf();
  const path = ["noise", "layers", "lvl", "octaves", 0, "a"];
  const next = setIn(conf, path, 40);
  assertEquals(getIn(conf, path), 32);
  assertEquals(getIn(next, path), 40);
  assert(
    isDefaultAt(conf, path) && !isDefaultAt(next, path) &&
      !isDefaultAt(next, ["noise"]),
  );
  assertEquals(getIn(resetAt(next, path), path), 32);
  // A biome the game does not have: no default, reset keeps it.
  const added = setIn(conf, ["biomes", "biomes", conf.biomes.biomes.length], {
    id: "x",
    name: "x",
    lvlType: "Coli",
    rgb: ["0", "0", "0"],
  });
  assertEquals(
    resetAt(added, ["biomes", "biomes", conf.biomes.biomes.length]),
    added,
  );

  const loaded = loadMap(formatMapFiles(conf));
  assertEquals(dirtyFiles(loaded), []);
  loaded.conf = next;
  assertEquals(dirtyFiles(loaded), ["noise"]);
  assertEquals(uniqueName("map", ["map", "map-2"]), "map-3");
});

Deno.test("numbers: fractions typed and shown like the game's code", () => {
  assertEquals(parseNumber("1/140"), 1 / 140);
  assertEquals(parseNumber(" 2 / 3 "), 2 / 3);
  assertEquals(parseNumber("-0.5"), -0.5);
  assertEquals(parseNumber("1e-3"), 0.001);
  assertEquals(parseNumber("1/"), null);
  assertEquals(parseNumber("abc"), null);
  assertEquals(formatNum(1 / 140, true), "1/140");
  assertEquals(formatNum(2 / 3, true), "1/1.5");
  assertEquals(parseNumber(formatNum(1 / 47.5, true)), 1 / 47.5);
  assertEquals(formatNum(0.55, true), "0.55");
  assertEquals(formatNum(0.1), "0.1");
  assertEquals(formatNum(32), "32");
});

Deno.test("layers: every step has layers, every file a first layer; every layer paints", () => {
  assertEquals(MAP_STEPS.filter((s) => s.file).map((s) => s.file), [
    "noise",
    "relief",
    "biomes",
    "items",
  ]);
  for (const k of MAP_FILES) {
    assert(ALL_LAYERS.some((l) => l.key === STEP_LAYER[k]), k);
  }
  const conf = defaultMapConf();
  const region = generateRegion(conf, { x: -64, y: -64, size: 64, step: 2 });
  for (const layer of ALL_LAYERS) {
    const px = new Uint8ClampedArray(64 * 64 * 4);
    paintLayer(region, conf, layer, DEFAULT_FILTERS, px);
    let alpha = 0;
    const colours = new Set<number>();
    for (let i = 0; i < px.length; i += 4) {
      alpha += px[i + 3] === 255 ? 1 : 0;
      colours.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
    }
    assertEquals(alpha, 64 * 64, layer.key);
    assert(colours.size > 1, `${layer.key}: one colour only`);
  }
});

Deno.test("items tab: the default items group into 4-direction rows, edited together", () => {
  const items = defaultMapConf().items.items;
  const biomes = [...new Set(items.flatMap((it) => it.b))];
  let rows = 0, entries = 0;
  for (const b of biomes) {
    for (const g of groupItems(items, b)) {
      rows++;
      entries += g.size;
      assertEquals(
        g.size,
        4,
        `${b}: ${items[g.start].key} is not a 4-direction group`,
      );
      assert(
        !g.asset.includes("#") && !/_(NE|SE|SW|NW)$/.test(g.asset),
        g.asset,
      );
    }
  }
  assertEquals(entries, items.length);
  assertEquals(rows * 4, items.length);

  const g = groupItems(items, "-10")[0];
  let next = setGroupField(items, g, "asset", "rockHuge");
  next = setGroupField(next, g, "eq", 3);
  next = setGroupField(next, g, "mod", 64);
  next = setGroupField(next, g, "filter", "H10");
  for (let d = 0; d < 4; d++) {
    const it = next[g.start + d];
    assertEquals(it.key, `rockHuge${DIRS[d]}#H10`);
    assertEquals(it.cFilter, "H10");
    assertEquals([it.flore.mod, it.flore.eq], [256, 12 + d]);
  }
  assertEquals(next.length, items.length);
  assertEquals(groupItems(next, "-10")[0].asset, "rockHuge");

  const added = [...items, ...newItemGroup("-10")];
  const last = groupItems(added, "-10").at(-1)!;
  assertEquals([last.size, last.asset, last.start], [
    4,
    "new_item",
    items.length,
  ]);
});

Deno.test("undo: the step before goes back into the open config", () => {
  const map = loadMap(formatMapFiles(defaultMapConf()));
  const histories = new FileHistories<typeof map.conf>();
  histories.of("m", map.conf);
  map.conf = setIn(map.conf, ["world", "seed"], "other");
  histories.commit("m", map.conf);
  assert(histories.stepInto("m", map, "undo"));
  assertEquals(dirtyFiles(map), []);
  assert(histories.stepInto("m", map, "redo"));
  assertEquals(map.conf.world.seed, "other");
});
