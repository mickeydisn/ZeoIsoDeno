/**
 * Golden test: the game's tiles, made through the adapter (@iso-engine/map/source.ts)
 * from @iso-engine/generator/map with its default config, equal the values the
 * game's own generator made before Phase 9 (golden_tiles.json, dumped from the
 * old tile generators).
 *
 * If you change the defaults on purpose, dump the fixture again.
 *
 *   deno test -A iso-game/map/tests
 */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { Chunk } from "@iso-engine/map/chunk.ts";
import { CHUNK_SIZE } from "@iso-engine/core/const.ts";
import { Tile } from "@iso-engine/map/tile.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { GeneratorSource } from "@iso-engine/generator/map/source.ts";
import { World } from "../../world/world.ts";
import { defaultMapConf } from "@iso-engine/generator/map/conf.ts";

type Row = [
  number,
  number, // x y
  number,
  number,
  number,
  number,
  number,
  number, // rLvl rLvl2 rPeak rErosion rFlore rBuildTile
  number,
  number,
  number,
  number, // peakValue genLvl genLvlWater genLvl2
  number,
  number,
  number,
  number, // fLvl fTemp fHydro fDensity
  string,
  string,
  string, // peakType biome id, name
  number,
  number,
  number,
  number, // genColor
  string | null, // item key
];
const golden: {
  seed: string;
  near: Row[];
  wide: Row[];
  chunks: Record<string, number[]>;
} = JSON.parse(
  Deno.readTextFileSync(new URL("./golden_tiles.json", import.meta.url)),
);

const gen = new GeneratorSource();
const fm = new MapStore(gen);
const rawTile = (x: number, y: number) => gen.cellAt(x, y);

const close = (a: number, b: number, at: string) =>
  assertAlmostEquals(a, b, 1e-9 * Math.max(1, Math.abs(b)), at);

function checkRow(r: Row) {
  const [
    x,
    y,
    rLvl,
    rLvl2,
    rPeak,
    rErosion,
    rFlore,
    rBuildTile,
    peakValue,
    genLvl,
    genLvlWater,
    genLvl2,
    fLvl,
    fTemp,
    fHydro,
    fDensity,
    peakType,
    biomeId,
    biomeName,
    cr,
    cg,
    cb,
    ca,
    item,
  ] = r;
  const t = rawTile(x, y);
  const at = `(${x}, ${y})`;
  for (
    const [mine, theirs] of [
      [t.rLvl, rLvl],
      [t.rLvl2, rLvl2],
      [t.rPeak, rPeak],
      [t.rErosion, rErosion],
      [t.rFlore, rFlore],
      [t.rBuildTile, rBuildTile],
      [t.peakValue, peakValue],
      [t.genLvl, genLvl],
      [t.genLvlWater, genLvlWater],
      [t.genLvl2, genLvl2],
    ]
  ) close(mine, theirs, at);
  assertEquals([t.fLvl, t.fTemp, t.fHydro, t.fDensity], [
    fLvl,
    fTemp,
    fHydro,
    fDensity,
  ], at);
  assertEquals([t.peakType, t.biome.id, t.biome.name], [
    peakType,
    biomeId,
    biomeName,
  ], at);
  assertEquals([...t.genColor], [cr, cg, cb, ca], at);
  assertEquals(t.genItems[0]?.key ?? null, item, at);
  return fLvl;
}

Deno.test("defaults: the game's seed and chunk size", () => {
  const conf = defaultMapConf();
  assertEquals(conf.world.seed, golden.seed);
  assertEquals(conf.world.seed, new World().seed);
  assertEquals(conf.world.chunkSize, CHUNK_SIZE);
  assertEquals(gen.conf.world.chunkSize, CHUNK_SIZE);
});

Deno.test("golden: every raw and derived value of a tile equals the game's", () => {
  let items = 0;
  for (const r of golden.near) {
    checkRow(r);
    if (r[23]) items++;
  }
  assert(items > 0, "no item in the sample");
});

Deno.test("golden: scaled level at every level byte (pins at 64 and 196 included)", () => {
  const seen = new Set<number>();
  for (const r of golden.wide) seen.add(checkRow(r));
  assert(
    seen.has(64) && seen.has(196),
    "the pinned bytes are not in the fixture",
  );
});

Deno.test("golden: smoothed levels equal the game's chunks (negative chunks included)", () => {
  for (const [key, lvls] of Object.entries(golden.chunks)) {
    const [cx, cy] = key.split(",").map(Number);
    const chunk = new Chunk(fm, cx, cy);
    for (let i = 0; i < CHUNK_SIZE; i++) {
      for (let j = 0; j < CHUNK_SIZE; j++) {
        close(
          chunk.get(i, j).lvl,
          lvls[i * CHUNK_SIZE + j],
          `chunk ${key} (${i}, ${j})`,
        );
      }
    }
  }
});

Deno.test("a chunk tile is the same tile as one made alone, but for the smoothed level", () => {
  const chunk = new Chunk(fm, -1, 1);
  const t = chunk.get(5, 7);
  const alone = new Tile(fm, t.x, t.y, -1, 1, gen.cellAt(t.x, t.y));
  assertEquals([t.x, t.y], [-32 + 5, 32 + 7]);
  assertEquals(t.genLvl2, alone.genLvl2);
  assertEquals([...t.genColor], [...alone.genColor]);
  assertEquals(t.rawBiome, alone.rawBiome);
  assertEquals(alone.lvl, alone.genLvl2);
});

Deno.test("another map config reaches the tiles", () => {
  const before = rawTile(100, 100);
  const conf = defaultMapConf();
  conf.world.waterLvl = 255; // everything below is sea
  conf.world.seed = "other";
  try {
    gen.setConf(conf);
    const after = rawTile(100, 100);
    assert(after.rLvl !== before.rLvl, "the seed did not change the noise");
    assertEquals(
      after.biome.id,
      conf.biomes.biomes[
        conf.biomes.biomes.findIndex((b) => b.id === conf.biomes.special.ocean)
      ].id,
    );
  } finally {
    gen.setConf(defaultMapConf());
  }
});
