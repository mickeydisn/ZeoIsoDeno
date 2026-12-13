/**
 * Composing configs: rename a layer, import layers of a preset file.
 *
 *   deno test --allow-read IsoGameAddon/generator-building/tests/
 */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { createDefaultConfig } from "../web/config/defaultConfig.ts";
import { normalizeConfig } from "../web/config/normalize.ts";
import { checkGraph } from "../web/config/graphCheck.ts";
import { allLabels, layerOf, orderedLayers, tileLayer } from "../web/config/model.ts";
import {
  applyImport,
  type ImportOptions,
  importableLayers,
  planImport,
  renameLayer,
  suggestPrefix,
} from "../web/config/compose.ts";
import { generateLayout } from "../web/generator/generator.ts";
import type { BuildingConfig } from "../web/types.ts";

const CONF = new URL("../../../IsoConf/buildings/", import.meta.url);
const file = (name: string): BuildingConfig =>
  normalizeConfig(JSON.parse(Deno.readTextFileSync(new URL(`${name}.json`, CONF))));
const builtIn = (): BuildingConfig => normalizeConfig(createDefaultConfig());
const errors = (cfg: BuildingConfig) => checkGraph(normalizeConfig(cfg)).filter((i) => i.level === "error");
const opts = (o: Partial<ImportOptions>): ImportOptions => ({ layers: [], prefix: "", attach: {}, phases: false, ...o });
const has = (cfg: BuildingConfig, a: string, b: string) =>
  cfg.faceLinks.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

Deno.test("preset files: each one passes the graph check and generates", () => {
  for (const name of ["preset-house", "preset-fence", "preset-corridor", "preset-ground"]) {
    const cfg = file(name);
    assertEquals(errors(cfg), [], name);
    const r = generateLayout(cfg, { seed: 1, blocked: new Set(), start: { x: 0, y: 0 }, startTile: null });
    assert(r.ok, name);
    assertEquals(r.totals.unresolved, 0, name);
  }
});

Deno.test("rename: every label, tile, color and phase target follows", () => {
  const cfg = builtIn();
  assertEquals(renameLayer(cfg, "CL", "Lab"), null);
  assert(!orderedLayers(cfg).includes("CL"));
  assert(allLabels(cfg).every((l) => layerOf(l) !== "CL"));
  assert(has(cfg, "FP_in", "Lab_out") && has(cfg, "Lab_in", "Lab_in"));
  assertEquals(cfg.listFaceKey.filter((t) => tileLayer(t) === "Lab").length, 5);
  assertEquals(cfg.edgeFactor["Lab_outD"], 1);
  assert(cfg.layerColor["Lab"] && !cfg.layerColor["CL"]);
  assertEquals(cfg.phases[0].kind === "grow" && cfg.phases[0].target, "Lab");
  assertEquals(errors(cfg), []);
});

Deno.test("rename: X, a taken name or a name with _ is refused", () => {
  const cfg = builtIn();
  assert(renameLayer(cfg, "X", "Y"));
  assert(renameLayer(cfg, "CL", "FP"));
  assert(renameLayer(cfg, "CL", "C_L"));
  assert(renameLayer(cfg, "CL", "X"));
});

Deno.test("import: a free name needs no prefix; X is merged, not duplicated", () => {
  const cfg = builtIn();
  const house = file("preset-house");
  assertEquals(suggestPrefix(cfg, importableLayers(house)), "");
  const xTiles = cfg.listFaceKey.filter((t) => tileLayer(t) === "X").length;
  const r = applyImport(cfg, house, opts({ layers: ["H"] }));
  assert(!("error" in r), JSON.stringify(r));
  assertEquals(r.layers, ["H"]);
  assertEquals(cfg.listFaceKey.filter((t) => tileLayer(t) === "X").length, xTiles);
  assertEquals(cfg.faceLinks.filter(([a, b]) => a === "X" && b === "X").length, 1);
  assert(has(cfg, "X", "H_out") && has(cfg, "H_l", "H_r"));
  assertEquals(errors(cfg), []);
});

Deno.test("import: a clash is reported, the prefix fixes it", () => {
  const cfg = builtIn();
  const fence = file("preset-fence");
  const plan = planImport(cfg, fence, opts({ layers: ["F"] }));
  assertEquals(plan.clashes, ["F"]);
  assert(plan.error);
  assert("error" in applyImport(cfg, fence, opts({ layers: ["F"] })));

  const prefix = suggestPrefix(cfg, ["F"]);
  assertEquals(prefix, "A");
  const r = applyImport(cfg, fence, opts({ layers: ["F"], prefix }));
  assert(!("error" in r));
  assert(orderedLayers(cfg).includes("AF") && orderedLayers(cfg).includes("F"));
  assert(has(cfg, "AF_l", "AF_r") && has(cfg, "AF_in", "AF_in"));
});

Deno.test("import: attach re-links X links of the preset to an edge of the current config", () => {
  const cfg = builtIn();
  const r = applyImport(cfg, file("preset-house"), opts({ layers: ["H"], attach: { H_out: "CL_in", H_outD: "CL_in" } }));
  assert(!("error" in r));
  assert(has(cfg, "CL_in", "H_out") && has(cfg, "CL_in", "H_outD"));
  assert(!has(cfg, "X", "H_out"));
  assertEquals(errors(cfg), []);
});

Deno.test("import: a config into itself, prefixed, keeps its inner links and drops nothing", () => {
  const cfg = builtIn();
  const source = builtIn();
  const layers = importableLayers(source);
  const plan = planImport(cfg, source, opts({ layers, prefix: "B", phases: true }));
  assertEquals(plan.error, null);
  assertEquals(plan.dropped, []);
  assertEquals(plan.attachPoints, ["F_out"]);
  const before = cfg.phases.length;
  applyImport(cfg, source, opts({ layers, prefix: "B", phases: true }));
  for (const l of layers) assert(orderedLayers(cfg).includes("B" + l), l);
  assert(has(cfg, "BF_in", "BFP_out") && has(cfg, "BFP_in", "BCL_outD") && has(cfg, "X", "BF_out"));
  // Grow phases (CL, X targets): only CL is an imported layer; added before the close phase.
  assertEquals(cfg.phases.length, before + 1);
  const close = cfg.phases.findIndex((p) => p.kind === "close");
  const added = cfg.phases[close - 1];
  assertEquals(added.kind === "grow" ? added.target : "", "BCL");
  assertEquals(errors(cfg), []);
});

Deno.test("import: links to a layer left out are dropped, tiles using it are skipped", () => {
  const cfg = builtIn();
  const source = builtIn();
  const plan = planImport(cfg, source, opts({ layers: ["FP"], prefix: "B" }));
  assert(plan.dropped.some(([a, b]) => a === "F_in" && b === "FP_out"));
  assert(plan.dropped.some(([a, b]) => a === "FP_in" && b === "CL_out"));
  assertEquals(plan.skippedTiles, []);
  assertEquals(plan.tiles.length, 3);
});

Deno.test("import: the plan counts only new links, as the import adds them", () => {
  const cfg = builtIn();
  const fence = file("preset-fence");
  const o = opts({ layers: ["F"], prefix: "B", attach: { F_out: "F_in", F_outD: "F_in" } });
  const plan = planImport(cfg, fence, o);
  const r = applyImport(cfg, fence, o);
  assert(!("error" in r));
  assertEquals(r.links, plan.links.length);
  assert(has(cfg, "F_in", "BF_out") && has(cfg, "F_in", "BF_outD") && !has(cfg, "X", "BF_out"));
});
