/**
 * The tools that make a new building easier: storeys (a floor more / less on a
 * layer), the next look's name, and the check of a building at each size.
 */
import { assert, assertEquals } from "@std/assert";
import { layerStorey, layerStoreys, layoutOf, nextLookName, tilesOf, variantStorey } from "../assets/model.ts";
import { buildingHealth } from "../assets/health.ts";
import { normalizeConfig } from "../config/normalize.ts";
import type { BuildingConfig, TileAsset, TileVariant } from "../types.ts";

const fixtures = new URL("./fixtures/", import.meta.url);
const house = () => normalizeConfig(JSON.parse(Deno.readTextFileSync(new URL("townhouse_a.json", fixtures))) as BuildingConfig);
const a = (key: string, h: number, keyR = 0): TileAsset => ({ key, keyR, h });
const v = (...assets: TileAsset[]): TileVariant => ({ weight: 1, assets });
const stack = (x: TileVariant) => x.assets.map((s) => `${s.key}@${s.h ?? 0}`).sort();

Deno.test("variantStorey: a wall with its roof, a roof alone, a cube, a dome on the roofs", () => {
  const wall = v(a("Wall", 0, 1), a("Roof", 1, 3));
  const taller = variantStorey(wall, 1);
  assertEquals(stack(taller), ["Roof@2", "Wall@0", "Wall@1"]);
  assert(taller.assets.filter((s) => s.key === "Wall").every((s) => s.keyR === 1), "the copy keeps its direction");
  assertEquals(stack(variantStorey(taller, -1)), stack(wall), "-1 undoes +1");
  assertEquals(variantStorey(wall, -1), wall, "the last floor stays");

  assertEquals(stack(variantStorey(v(a("RoofIn", 1)), 1)), ["RoofIn@2"], "a roof alone moves up");
  assertEquals(stack(variantStorey(v(a("RoofIn", 2)), -1)), ["RoofIn@1"]);
  assertEquals(stack(variantStorey(v(a("Cube", 0)), 1)), ["Cube@0", "Cube@1"], "a cube is copied on top");
  assertEquals(stack(variantStorey(v(a("Cube", 3), a("Dome", 4)), 1)), ["Cube@4", "Dome@5"], "what sits on the roofs moves up");
  assertEquals(variantStorey(v(), 1), v(), "nothing drawn: unchanged");
});

Deno.test("layerStorey: every tile of the layer, the others unchanged; layerStoreys counts them", () => {
  const cfg = house();
  const before = layerStoreys(cfg, "H");
  assert(before >= 1, "the house is drawn");
  const up = layerStorey(cfg, "H", 1);
  assertEquals(layerStoreys(up, "H"), before + 1);
  for (const t of tilesOf(cfg)) {
    if (t.layer === "H") continue;
    assertEquals(tilesOf(up).find((u) => u.name === t.name)?.tile.variants, t.tile.variants, `${t.name} unchanged`);
  }
  assertEquals(layerStoreys(layerStorey(up, "H", -1), "H"), before);
});

Deno.test("nextLookName: the next free letter of the layout", () => {
  assertEquals(layoutOf("townhouse_b"), "townhouse");
  assertEquals(layoutOf("default"), "default");
  assertEquals(nextLookName("townhouse_a", ["townhouse_a", "townhouse_b"]), "townhouse_c");
  assertEquals(nextLookName("townhouse_b", ["townhouse_b"]), "townhouse_a");
  assertEquals(nextLookName("default", ["default"]), "default_a");
});

Deno.test("buildingHealth: each size placed for every seed, the missing main layer warned", () => {
  const cfg = { ...house(), sizes: [{ name: "big", grow: 80 }, { name: "tiny", grow: 1 }] };
  const res = buildingHealth(cfg, 6);
  assertEquals(res.sizes.map((s) => s.name), ["big", "tiny"]);
  const [big, tiny] = res.sizes;
  assertEquals(big.placed, 6);
  assert(big.cells.min > 0 && big.cells.min <= big.cells.median && big.cells.median <= big.cells.max);
  const main = cfg.phases.find((p) => p.kind === "grow" && p.count > 0 && p.target)!;
  const target = main.kind === "grow" ? main.target : "";
  assertEquals(big.missing[target], 0, "80 steps grow a house");
  // One step: the main layer is mostly missing, and said so.
  if (tiny.missing[target] > 0.6) assert(res.warnings.some((w) => w.startsWith("tiny:") && w.includes(`no ${target} tile`)));
});
