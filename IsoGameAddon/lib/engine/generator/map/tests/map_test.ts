/**
 * Map generator engine: the default config makes the game's tiles (golden
 * test against IsoGame/map/factory), config checks and stable format.
 *
 *   deno test -A IsoGameAddon/lib/engine/generator/map/tests
 */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { Chunk, CHUNK_SIZE } from "../../../../../../IsoGame/map/object/chunk.ts";
import { RawTile } from "../../../../../../IsoGame/map/object/tileRaw.ts";
import { World } from "../../../../../../IsoGame/word.ts";
import {
  checkColorExpr,
  checkMapConf,
  defaultMapConf,
  formatMapFile,
  formatMapFiles,
  inline,
  parseMapFiles,
} from "../conf.ts";
import { compileCurve, compileMap, curveLevel, generateRegion, gridOf, newNoiseCache } from "../generate.ts";
import { MAP_FILES, PEAK_TYPES } from "../types.ts";

const conf = defaultMapConf();
const cm = compileMap(conf);

// ---------- golden: the game's tiles ----------

Deno.test("defaults: the game's seed and chunk size", () => {
  assertEquals(conf.world.seed, World.getInstance().seed);
  assertEquals(conf.world.chunkSize, CHUNK_SIZE);
});

Deno.test("golden: every raw and derived value equals the game's RawTile", () => {
  const region = generateRegion(conf, { x: -40, y: 25, size: 48, step: 4 }, undefined, cm);
  const ids = conf.biomes.biomes.map((b) => b.id);
  let items = 0;
  for (let r = 0; r < region.size; r++) {
    for (let c = 0; c < region.size; c++) {
      const k = r * region.size + c;
      const x = region.x + c * region.step, y = region.y + r * region.step;
      const t = new RawTile(x, y);
      const f = region.fields;
      const at = `(${x}, ${y})`;
      for (const [mine, theirs] of [
        [f.rLvl[k], t.rLvl],
        [f.rLvl2[k], t.rLvl2],
        [f.rPeak[k], t.rPeak],
        [f.rErosion[k], t.rErosion],
        [f.rFlore[k], t.rFlore],
        [f.rBuildTile[k], t.rBuildTile],
        [f.peakValue[k], t.peakValue],
        [f.genLvl[k], t.genLvl],
        [f.genLvlWater[k], t.genLvlWater],
        [f.genLvl2[k], t.genLvl2],
      ]) assertAlmostEquals(mine, theirs, 1e-4 * Math.max(1, Math.abs(theirs)), at);
      assertEquals([f.fLvl[k], f.fTemp[k], f.fHydro[k], f.fDensity[k]], [t.fLvl, t.fTemp, t.fHydro, t.fDensity], at);
      assertEquals(PEAK_TYPES[region.peakType[k]], t.peakType, at);
      assertEquals(ids[region.biome[k]], t.rawBiome.id, at);
      assertEquals([...region.rgb.slice(k * 3, k * 3 + 3)], [...t.genColor.slice(0, 3)], at);
      const key = region.item[k] < 0 ? null : conf.items.items[region.item[k]].key;
      assertEquals(key, t.genItems[0]?.key ?? null, at);
      if (key) items++;
    }
  }
  assert(items > 0, "no item in the sample: pick another place");
});

Deno.test("golden: scaled level at every level byte (pins at 64 and 196 included)", () => {
  // A wide overview: every byte 0..255 of every relief type is met.
  const region = generateRegion(conf, { x: -3000, y: -3000, size: 160, step: 37 }, undefined, cm);
  const seen = new Set<number>();
  for (let k = 0; k < region.size * region.size; k++) {
    const x = region.x + (k % region.size) * region.step, y = region.y + Math.floor(k / region.size) * region.step;
    const t = new RawTile(x, y);
    seen.add(t.fLvl);
    assertAlmostEquals(region.fields.genLvl2[k], t.genLvl2, 1e-4 * Math.max(1, Math.abs(t.genLvl2)), `(${x}, ${y}) byte ${t.fLvl}`);
  }
  assert(seen.has(64) && seen.has(196), "the pinned bytes are not in the sample: widen it");
});

Deno.test("relief curve: steps, pins, before and after the points", () => {
  const c = compileCurve([
    { byte: 10, lvl: 0, pin: false },
    { byte: 20, lvl: 10, pin: false },
    { byte: 20, lvl: 50, pin: true },
    { byte: 20, lvl: 30, pin: false },
    { byte: 30, lvl: 40, pin: false },
  ]);
  assertEquals(curveLevel(c, 0, 0), -10); // before: the first line
  assertEquals(curveLevel(c, 15, 15), 5);
  assertEquals(curveLevel(c, 19, 20), 10); // the byte picks the line, the raw level is read on it
  assertEquals(curveLevel(c, 20, 20.4), 50); // pinned
  assertEquals(curveLevel(c, 21, 25), 35); // right of the step
  assertEquals(curveLevel(c, 200, 50), 60); // after: the last line
});

Deno.test("config: the old relief file (breaks, levels, band segments) reads as the default curves", () => {
  const seg = (a: string, b: string, add = 0) => ({ from: [a, b], to: [a, b], add });
  const base = { Z_W1: seg("Z", "W1"), W1_W2: seg("W1", "W2"), P0_P1: seg("P0", "P1"), P1_P2: seg("P1", "P2"), P2_M1: seg("P2", "M1"), M1_M2: seg("M1", "M2"), M2_T: seg("M2", "T") };
  const land = (a: string, b: string, c: string, add = 0) => ({ P0_P1: seg(a, b, add), P1_P2: seg(a, b, add), P2_M1: seg(c, "M1", add) });
  const old = JSON.parse(formatMapFile("relief", conf));
  old.breaks = { Z: 0, W1: 32, W2: 64, P0: 64, P1: 96, P2: 160, M1: 196, M2: 224, T: 500 };
  old.levels = { Z: -144, W1: -32, W2: 79, P0: 80, P1: 96, P2: 128, M1: 196, M2: 324, T: 1476 };
  old.types = {
    Hill: { ...base, ...land("P0", "M1", "P0") },
    Plat: { ...base, ...land("P0", "P2", "P2") },
    Coli: base,
    Plan: { ...base, ...land("P0", "M1", "P0") },
    River: { ...base, ...land("P0", "M1", "P0", -5) },
  };
  const { conf: out, problems } = checkMapConf({ ...JSON.parse(JSON.stringify(conf)), relief: old });
  assertEquals(out.relief, conf.relief);
  assertEquals(problems, ["relief.types: band segments (breaks, levels) converted to curve points"]);
});

Deno.test("golden: smoothed levels equal the game's chunks (seams included)", () => {
  // Two chunks wide, across negative coordinates, not aligned on a chunk.
  const region = generateRegion(conf, { x: -20, y: 10, size: 40, step: 1 }, undefined, cm);
  const chunks = new Map<string, Chunk>();
  const chunk = (cx: number, cy: number) => {
    const key = `${cx},${cy}`;
    if (!chunks.has(key)) chunks.set(key, new Chunk(cx, cy));
    return chunks.get(key)!;
  };
  for (let r = 0; r < region.size; r++) {
    for (let c = 0; c < region.size; c++) {
      const x = region.x + c, y = region.y + r;
      const cx = Math.floor(x / CHUNK_SIZE), cy = Math.floor(y / CHUNK_SIZE);
      const tile = chunk(cx, cy).get(x - cx * CHUNK_SIZE, y - cy * CHUNK_SIZE);
      assertAlmostEquals(region.fields.lvl[r * region.size + c], tile.lvl, 1e-3, `(${x}, ${y})`);
    }
  }
});

Deno.test("generate: whole chunks with their border; the noise cache is reused", () => {
  assertEquals(gridOf(conf, { x: -20, y: 10, size: 40, step: 1 }), { x0: -34, y0: -2, w: 68, h: 68, step: 1 });
  assertEquals(gridOf(conf, { x: 5, y: 6, size: 10, step: 8 }), { x0: 5, y0: 6, w: 10, h: 10, step: 8 });
  const cache = newNoiseCache();
  const a = generateRegion(conf, { x: 0, y: 0, size: 32, step: 1 }, cache);
  const grid = cache.grid;
  const other = defaultMapConf();
  other.biomes.saturation = 1;
  const b = generateRegion(other, { x: 0, y: 0, size: 32, step: 1 }, cache);
  assert(cache.grid === grid, "noise computed again for a colour change");
  assertEquals(a.fields.lvl, b.fields.lvl);
  other.world.seed = "other";
  generateRegion(other, { x: 0, y: 0, size: 32, step: 1 }, cache);
  assert(cache.grid !== grid, "noise not computed again for a new seed");
});

Deno.test("generate: zoom and grain change the sampling; 1 and 0 are the game's tiles", () => {
  const zoomed = defaultMapConf();
  zoomed.world.zoom = 4;
  zoomed.world.grain = 8;
  const a = generateRegion(zoomed, { x: 0, y: 0, size: 16, step: 1 });
  // Grain 8 at zoom 4: blocks of 2 tiles share their noise (x 2 and 3 -> 12).
  assertEquals(a.fields.rLvl[2], a.fields.rLvl[3]);
  const b = generateRegion(conf, { x: 0, y: 0, size: 16, step: 1 }, undefined, cm);
  assert(a.fields.rLvl[0] !== b.fields.rLvl[0] || a.fields.rLvl[5] !== b.fields.rLvl[5]);
});

// ---------- config ----------

Deno.test("config: defaults check clean and format stably", () => {
  const files = formatMapFiles(defaultMapConf());
  const again = parseMapFiles(files);
  assertEquals(again.problems, []);
  assertEquals(formatMapFiles(again.conf), files);
  for (const k of MAP_FILES) assert(files[k].endsWith("}\n"), k);
  assert(/\n {4}\{ "b": \["-10"\], "l": \[0, 255\], "flore": \{ "mod": \d+, "eq": 0, "min": 0, "max": 255 \}, "key": "/.test(files.items));
  assert(files.relief.includes(`"River": [\n      { "byte": 0, "lvl": -144 },`) && files.relief.includes(`{ "byte": 64, "lvl": 80, "pin": true },\n      { "byte": 64, "lvl": 75 },`));
  assertEquals(inline({ a: [1, "x"], b: {} }), `{ "a": [1, "x"], "b": {} }`);
});

Deno.test("config: bad values are listed and replaced; missing files take the defaults", () => {
  const raw = JSON.parse(formatMapFile("world", conf));
  raw.waterLvl = 400;
  raw.seed = 3;
  raw.extra = true;
  const biomes = JSON.parse(formatMapFile("biomes", conf));
  biomes.biomes[0].lvlType = "Nope";
  biomes.biomes[1].rgb[0] = "alert(1)";
  biomes.matrix[2][3] = "zzz";
  const items = JSON.parse(formatMapFile("items", conf));
  items.items[0].b = ["-10", "nope"];
  const { conf: out, problems } = checkMapConf({ world: raw, noise: "x", relief: undefined, biomes, items });
  assertEquals(out.world.waterLvl, 64);
  assertEquals(out.world.seed, "mickey");
  assertEquals(out.noise, conf.noise);
  assertEquals(out.relief, conf.relief);
  assertEquals(out.biomes.biomes[0].lvlType, "Hill");
  assertEquals(out.biomes.biomes[1].rgb[0], "0");
  assertEquals(out.biomes.matrix[2][3], conf.biomes.matrix[2][3]);
  assertEquals(out.items.items[0].b, ["-10"]);
  for (const where of ["world.waterLvl", "world.seed", "world.extra", "noise:", "relief:", "biomes.biomes[0].lvlType", "biomes.biomes[1].rgb[0]", "biomes.matrix[2][3]", "items.items[0].b"]) {
    assert(problems.some((p) => p.startsWith(where)), `no problem for ${where}: ${problems.join(" | ")}`);
  }
  const partial = parseMapFiles({ world: formatMapFile("world", conf) });
  assertEquals(partial.problems.length, 4);
  assertEquals(partial.conf, conf);
});

Deno.test("config: colour expressions", () => {
  assertEquals(checkColorExpr("192 - lvl / 3"), null);
  assertEquals(checkColorExpr("(lvl - 192) * 2 + 64"), null);
  assert(checkColorExpr("Math.random()"));
  assert(checkColorExpr("lvl +"));
  assert(checkColorExpr(""));
});
