/**
 * Golden test: the map generator of libs/engine, with its default config,
 * makes the same tiles as the game (iso-engine/map/factory). It lives in the
 * game because it reads the game's RawTile, Chunk and World: libs/ must not
 * import the game.
 *
 *   deno test -A iso-engine/map/tests
 */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { Chunk, CHUNK_SIZE } from "../object/chunk.ts";
import { RawTile } from "../object/tileRaw.ts";
import { World } from "../../word.ts";
import { defaultMapConf } from "@engine/generator/map/conf.ts";
import { compileMap, generateRegion } from "@engine/generator/map/generate.ts";
import { PEAK_TYPES } from "@engine/generator/map/types.ts";

const conf = defaultMapConf();
const cm = compileMap(conf);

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
