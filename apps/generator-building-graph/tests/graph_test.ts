/** The config graph on the real configs: what a building reads, down to the pictures. */
import { createDefaultConfig } from "@iso-engine/generator/building/config/defaultConfig.ts";
import { GraphHistory } from "../web/undo.ts";
import { assert, assertEquals } from "@std/assert";
import { CONFIG_DOMAIN_IDS } from "@iso-engine/registry/domains.ts";
import type { GraphEntry } from "@iso-engine/config/relations.ts";
import { configGraph } from "@iso-engine/registry/configGraph.ts";
import { FILES, readConf } from "@iso-engine/generator/building/tests/buildings.ts";

const entries = (domain: typeof CONFIG_DOMAIN_IDS[number], files: Record<string, unknown>): GraphEntry[] =>
  Object.entries(files).map(([name, value]) => ({ domain, name, value }));
const assets = entries("asset-manager", readConf("asset-manager"));
const all = [
  ...assets,
  ...entries("generator-building-graph", FILES.graphs),
  ...entries("asset-building-kit", FILES.kits),
  ...entries("asset-voxel-building-kit", FILES.kits3d),
  ...entries("building-config", FILES.buildings),
];

Deno.test("config graph: cottage_a reads its graph and its kits; the picture sheets of a kit reach the buildings", () => {
  const g = configGraph(all);
  const reads = g.reads.get("building-config/cottage_a")!;
  for (const k of ["generator-building-graph/cottage", "asset-building-kit/3d-house_timber-timber", "asset-voxel-building-kit/house_timber"] as const) assert(reads.has(k), k);
  const [sheet] = [...g.reads.get("asset-building-kit/3d-house_timber-timber")!];
  assert(g.downstream(sheet).includes("building-config/cottage_a"), sheet);
  assertEquals([...g.reads.get("generator-building-graph/cottage") ?? []], []);
});

Deno.test("config graph: a kit with a label found nowhere reads every asset config", () => {
  const value = { pieces: { wall: { variants: [{ weight: 1, assets: [{ key: "nope" }] }] } } };
  const g = configGraph([...assets, { domain: "asset-building-kit", name: "k", value }]);
  assertEquals(g.reads.get("asset-building-kit/k")!.size, assets.length);
});

Deno.test("undo: the config of the open file, started again for another file", () => {
  const history = new GraphHistory(), cfg = createDefaultConfig();
  history.track("a", cfg);
  history.track("a", { ...cfg, phases: [] });
  assertEquals(history.step("undo"), cfg);
  history.track("b", cfg);
  assertEquals(history.canUndo, false);
});
