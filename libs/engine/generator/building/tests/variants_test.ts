import { assert, assertEquals } from "@std/assert";
import { MapStore } from "../../../map/store.ts";
import { FlatSource } from "../../../map/source.ts";
import { noSync } from "../../../map/sync.ts";
import { placeBuilding } from "../place.ts";
import { normalizeConfig } from "../config/normalize.ts";
import { formatBuildingConfig } from "../config/format.ts";
import { pickVariantIndex, variantAt } from "../assets/pick.ts";
import type { BuildingConfig, TileDef, TileVariant } from "../types.ts";

const dir = new URL("../../../../../iso-config/generator-building/", import.meta.url);
/** Old building configs kept for the tests (no longer in iso-config): house_a, manor_a, … */
const fixtures = new URL("./fixtures/", import.meta.url);
const fileOf = (name: string) => {
  const own = new URL(`${name}.json`, fixtures);
  try {
    Deno.statSync(own);
    return own;
  } catch {
    return new URL(`${name}.json`, dir);
  }
};
const read = (name: string) => JSON.parse(Deno.readTextFileSync(fileOf(name))) as BuildingConfig;
const files = [...Deno.readDirSync(dir)].filter((e) => e.isFile && e.name.endsWith(".json")).map((e) => e.name.slice(0, -5));

const v = (weight: number, key = "a"): TileVariant => ({ weight, assets: [{ key }] });
const tile = (variants: TileVariant[], pick?: "cell" | "building"): TileDef => ({
  face: [null, null, null, null],
  weight: 1,
  allowMove: true,
  isFrise: false,
  color: "#aaa",
  functions: [],
  name: "T1",
  variants,
  ...(pick ? { pick } : {}),
});

Deno.test("pickVariant: the same seed and cell give the same variant", () => {
  const def = tile([v(1), v(1), v(1)]);
  for (let x = 0; x < 20; x++) {
    assertEquals(pickVariantIndex(def, { seed: 7, x, y: 3 }), pickVariantIndex(def, { seed: 7, x, y: 3 }));
  }
  const a = Array.from({ length: 50 }, (_, x) => pickVariantIndex(def, { seed: 7, x, y: 0 }));
  const b = Array.from({ length: 50 }, (_, x) => pickVariantIndex(def, { seed: 8, x, y: 0 }));
  assert(a.join() !== b.join(), "another seed gives other rolls");
});

Deno.test("pickVariant: follows the weights (10 000 rolls within ±3 %), skips weight 0", () => {
  const def = tile([v(3), v(0), v(1)]);
  const count = [0, 0, 0];
  const N = 10_000;
  for (let i = 0; i < N; i++) count[pickVariantIndex(def, { seed: 1, x: i % 100, y: Math.floor(i / 100) })]++;
  assertEquals(count[1], 0);
  assert(Math.abs(count[0] / N - 0.75) < 0.03, `share of 3: ${count[0] / N}`);
  assert(Math.abs(count[2] / N - 0.25) < 0.03, `share of 1: ${count[2] / N}`);
});

Deno.test("pickVariant: no variant or every weight 0 -> -1", () => {
  assertEquals(pickVariantIndex(tile([]), { seed: 1, x: 0, y: 0 }), -1);
  assertEquals(pickVariantIndex(tile([v(0), v(0)]), { seed: 1, x: 0, y: 0 }), -1);
  assertEquals(variantAt([v(1)], 0.999999), 0);
});

Deno.test("pickVariant: pick 'building' gives one variant for every cell of the type", () => {
  const def = tile([v(1), v(1), v(1), v(1)], "building");
  const seen = new Set<number>();
  for (let x = 0; x < 30; x++) seen.add(pickVariantIndex(def, { seed: 5, x, y: x * 3 }));
  assertEquals(seen.size, 1);
  const bySeed = new Set(Array.from({ length: 40 }, (_, s) => pickVariantIndex(def, { seed: s, x: 0, y: 0 })));
  assert(bySeed.size > 1, "two buildings may differ");
});

/** house_a with a second wall look on each drawn tile type. */
function twoLooks(pick?: "cell" | "building"): BuildingConfig {
  const cfg = normalizeConfig(read("house_a"));
  for (const t of cfg.listFaceKey) {
    if (!t.variants.length) continue;
    t.variants.push({ weight: 1, name: "other", assets: t.variants[0].assets.map((a) => ({ ...a, key: "other" })) });
    if (pick) t.pick = pick;
  }
  return cfg;
}

Deno.test("placeBuilding: cells roll variants; pick 'building' keeps one per tile type", () => {
  const place = (cfg: BuildingConfig, variantSeed?: number) => {
    const map = new MapStore(new FlatSource(), { sync: noSync });
    const r = placeBuilding(cfg, map, 5, 5, { grow: 20, close: 100 }, { seed: 11, variantSeed });
    assert(r.ok, r.ok ? "" : r.error);
    return r;
  };
  const cell = place(twoLooks());
  const drawn = cell.cells.filter((c) => c.variant >= 0);
  assert(drawn.length > 5);
  assertEquals(new Set(drawn.map((c) => c.variant)).size, 2, "both looks are used");
  assert(cell.actions.some((a) => (a as { assetKey?: string }).assetKey?.startsWith("other_")));

  const same = place(twoLooks());
  assertEquals(same.cells, cell.cells, "same seed, same building");
  const reroll = place(twoLooks(), 999);
  assertEquals(reroll.cells.map((c) => `${c.x},${c.y},${c.tile}`), cell.cells.map((c) => `${c.x},${c.y},${c.tile}`), "same layout");
  assert(reroll.cells.some((c, i) => c.variant !== cell.cells[i].variant), "other variant rolls");

  const building = place(twoLooks("building"));
  const byTile = new Map<string, Set<number>>();
  for (const c of building.cells) byTile.set(c.tile, (byTile.get(c.tile) ?? new Set()).add(c.variant));
  for (const [name, set] of byTile) assertEquals(set.size, 1, `tile ${name}`);
});

Deno.test("building configs: unique tile names, variants on every tile, no old asset fields", () => {
  for (const name of files) {
    const cfg = read(name);
    const tiles = [...cfg.startTileOptions, ...cfg.listFaceKey];
    const names = tiles.map((t) => t.name);
    assert(names.every(Boolean), `${name}: unnamed tile`);
    assertEquals(new Set(names).size, names.length, `${name}: duplicate tile names`);
    for (const t of tiles) {
      assert(Array.isArray(t.variants), `${name}/${t.name}: no variants`);
      for (const k of ["assets", "key", "keyR", "sufix", "h"]) assert(!(k in t), `${name}/${t.name}: old field ${k}`);
    }
  }
});

Deno.test("formatBuildingConfig: every file is already in its stable format", () => {
  for (const name of files) {
    const text = Deno.readTextFileSync(new URL(`${name}.json`, dir));
    assertEquals(formatBuildingConfig(JSON.parse(text)), text, name);
  }
});
