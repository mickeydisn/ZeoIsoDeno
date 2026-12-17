/**
 * Composing configs: rename a layer, import layers of another config.
 *
 *   deno test @iso-engine/generator/building/tests/
 */
import { assert, assertEquals } from "@std/assert";
import { createDefaultConfig } from "../config/defaultConfig.ts";
import { normalizeConfig } from "../config/normalize.ts";
import { checkGraph } from "../config/graphCheck.ts";
import {
  allLabels,
  layerOf,
  orderedLayers,
  tileLayer,
} from "../config/model.ts";
import {
  applyImport,
  importableLayers,
  type ImportOptions,
  planImport,
  renameLayer,
} from "../config/compose.ts";
import type { BuildingConfig } from "../types.ts";

const builtIn = (): BuildingConfig => normalizeConfig(createDefaultConfig());
const errors = (cfg: BuildingConfig) =>
  checkGraph(normalizeConfig(cfg)).filter((i) => i.level === "error");
const opts = (o: Partial<ImportOptions>): ImportOptions => ({
  layers: [],
  prefix: "",
  attach: {},
  phases: false,
  ...o,
});
const has = (cfg: BuildingConfig, a: string, b: string) =>
  cfg.faceLinks.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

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

Deno.test("import: a config into itself, prefixed, keeps its inner links and drops nothing", () => {
  const cfg = builtIn();
  const source = builtIn();
  const layers = importableLayers(source);
  const plan = planImport(
    cfg,
    source,
    opts({ layers, prefix: "B", phases: true }),
  );
  assertEquals(plan.error, null);
  assertEquals(plan.dropped, []);
  assertEquals(plan.attachPoints, ["F_out"]);
  const before = cfg.phases.length;
  applyImport(cfg, source, opts({ layers, prefix: "B", phases: true }));
  for (const l of layers) assert(orderedLayers(cfg).includes("B" + l), l);
  assert(
    has(cfg, "BF_in", "BFP_out") && has(cfg, "BFP_in", "BCL_outD") &&
      has(cfg, "X", "BF_out"),
  );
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
