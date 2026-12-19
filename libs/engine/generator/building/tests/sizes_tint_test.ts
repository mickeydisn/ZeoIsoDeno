/**
 * The config's sizes (grow steps shared by the grow phases) and layer colours
 * (a sufix over every asset of a layer): placement, the two editors' saves, normalize.
 */
import { assert, assertEquals } from "@std/assert";
import { combineSufix } from "../../../asset/sufix.ts";
import { layerTintOf, placeBuilding, tintedAssets, withSteps } from "../place.ts";
import { applyDrawings, buildingSizes, keepDrawings, setLayerTint, setSizes, sizeOf } from "../assets/model.ts";
import { normalizeConfig } from "../config/normalize.ts";
import { MapStore } from "../../../map/store.ts";
import { FlatSource } from "../../../map/source.ts";
import { noSync } from "../../../map/sync.ts";
import type { BuildingConfig, GrowPhase } from "../types.ts";

const fixtures = new URL("./fixtures/", import.meta.url);
const house = () => normalizeConfig(JSON.parse(Deno.readTextFileSync(new URL("house_a.json", fixtures))) as BuildingConfig);
const grows = (cfg: BuildingConfig) => cfg.phases.filter((p): p is GrowPhase => p.kind === "grow").map((p) => p.count);

Deno.test("withSteps: the grow phases share the steps in their ratio, a 0 phase stays 0", () => {
  const cfg = house();
  cfg.phases = [
    { kind: "grow", count: 40, target: "H", bias: "radial", targetFirst: true },
    { kind: "grow", count: 0, target: "CL", bias: "contain", targetFirst: true },
    { kind: "grow", count: 20, target: "FP", bias: "radial", targetFirst: false },
    { kind: "close", maxSteps: 300, select: "nearestToNull" },
  ];
  assertEquals(grows(withSteps(cfg, 90)), [60, 0, 30]);
  assertEquals(grows(withSteps(cfg, 31)), [21, 0, 10]);
  assertEquals(grows(withSteps(cfg, 31)).reduce((a, b) => a + b), 31);
  // close: kept unless given.
  assertEquals((withSteps(cfg, 10).phases[3] as { maxSteps: number }).maxSteps, 300);
  assertEquals((withSteps(cfg, 10, 50).phases[3] as { maxSteps: number }).maxSteps, 50);
  // The config itself is not changed.
  assertEquals(grows(cfg), [40, 0, 20]);
  // Every phase at 0: the first takes them all.
  cfg.phases = cfg.phases.map((p) => (p.kind === "grow" ? { ...p, count: 0 } : p));
  assertEquals(grows(withSteps(cfg, 12)), [12, 0, 0]);
});

Deno.test("sizes: the config's, else one from the phases; set, clean, pick by name", () => {
  const cfg = house();
  const total = grows(cfg).reduce((a, b) => a + b);
  assertEquals(buildingSizes(cfg), [{ name: "default", grow: total }]);
  const sized = setSizes(cfg, [{ name: " small ", grow: 10.4 }, { name: "", grow: 0 }]);
  assertEquals(sized.sizes, [{ name: "small", grow: 10 }, { name: "size", grow: 1 }]);
  assertEquals(sizeOf(sized, "size").grow, 1);
  assertEquals(sizeOf(sized, "nope").name, "small");
  assertEquals(sizeOf(setSizes(cfg, [{ name: "s", grow: 3 }, { name: "m", grow: total }]), "nope").name, "m");
  assert(!("sizes" in setSizes(sized, [])));
  // normalize drops what it cannot read.
  const raw = { ...house(), sizes: [{ name: "a", grow: 5 }, { name: "b", grow: -1 }, null], layerTint: { H: " #H10 ", F: "", X: 3 } } as unknown as BuildingConfig;
  const n = normalizeConfig(raw);
  assertEquals(n.sizes, [{ name: "a", grow: 5 }]);
  assertEquals(n.layerTint, { H: "#H10" });
});

Deno.test("combineSufix: hues add, the rest multiply, empty sides pass through", () => {
  assertEquals(combineSufix("", "#H10_S100_C100_B100"), "#H10_S100_C100_B100");
  assertEquals(combineSufix("#H10_S50_C100_B100", ""), "#H10_S50_C100_B100");
  assertEquals(combineSufix("#H350_S50_C80_B100", "#H20_S200_C50_B110"), "#H10_S100_C40_B110");
  // The game reads S0 as 100.
  assertEquals(combineSufix("#H0_S0_C100_B100", "#H30_S100_C100_B100"), "#H30_S100_C100_B100");
  // Cancelling out: no change at all.
  assertEquals(combineSufix("#H180_S100_C100_B100", "#H180_S100_C100_B100"), "");
});

Deno.test("layer colours: tinted assets, and what placeBuilding draws", () => {
  const cfg = house();
  const layer = cfg.listFaceKey.find((t) => t.variants.some((v) => v.assets.length))!.layer!;
  const tinted = setLayerTint(cfg, layer, "#H90_S100_C100_B100");
  assertEquals(tinted.layerTint, { [layer]: "#H90_S100_C100_B100" });
  assert(!("layerTint" in setLayerTint(tinted, layer, "")));
  assertEquals(tintedAssets([{ key: "a" }, { key: "b", sufix: "#H10_S100_C100_B100" }], "#H90_S100_C100_B100"), [
    { key: "a", sufix: "#H90_S100_C100_B100" },
    { key: "b", sufix: "#H100_S100_C100_B100" },
  ]);
  assertEquals(layerTintOf(tinted, { layer } as never), "#H90_S100_C100_B100");

  const keys = (c: BuildingConfig) => {
    const r = placeBuilding(c, new MapStore(new FlatSource(), { sync: noSync }), 0, 0, null, { seed: 3 });
    assert(r.ok);
    return r.actions.flatMap((a) => ((a as { func: string }).func === "itemAddKey" ? [String((a as { assetKey: string }).assetKey)] : []));
  };
  // Every layer coloured: whatever the seed places carries it.
  const all = [...new Set(cfg.listFaceKey.map((t) => t.layer!))].reduce((c, l) => setLayerTint(c, l, "#H90_S100_C100_B100"), cfg);
  const plain = keys(cfg), coloured = keys(all);
  assertEquals(plain.length, coloured.length);
  assert(coloured.length > 0 && coloured.every((k) => /#H\d+/.test(k)), "every asset carries its layer's colour");
  assert(coloured.some((k) => k.includes("#H90")));
});

Deno.test("saves: the asset editor writes sizes and layer colours, the layout editor keeps them", () => {
  const stored = house();
  const edited = setLayerTint(setSizes(stored, [{ name: "big", grow: 99 }]), "H", "#H5_S100_C100_B100");
  // Asset editor save: phases and faces stay the stored ones, sizes and colours are the page's.
  const page = { ...edited, phases: [] };
  const saved = applyDrawings(stored, page);
  assertEquals(saved.sizes, [{ name: "big", grow: 99 }]);
  assertEquals(saved.layerTint, { H: "#H5_S100_C100_B100" });
  assertEquals(saved.phases, stored.phases);
  // Removed on the page: removed in the file.
  assert(!("sizes" in applyDrawings(saved, setSizes(saved, []))));
  // Layout editor save: whatever it sends, the stored sizes and colours stay.
  const layout = keepDrawings({ ...stored, sizes: [{ name: "x", grow: 1 }] }, saved);
  assertEquals(layout.sizes, [{ name: "big", grow: 99 }]);
  assertEquals(layout.layerTint, { H: "#H5_S100_C100_B100" });
});
