import { assert, assertEquals } from "@std/assert";
import { configKey } from "../../config/relations.ts";
import { configGraph } from "../configGraph.ts";

Deno.test("relations: a building reads its graph and its kits; a 3D kit its env models, and the composer its sheet", () => {
  const g = configGraph([
    { domain: "asset-voxel-model", name: "wheat", value: {} },
    { domain: "asset-voxel-building-kit", name: "yard", value: { params: { items: "barrel,env:wheat" }, in2d: ["own"] } },
    { domain: "asset-voxel-building-kit", name: "other", value: {} },
    { domain: "asset-building-kit", name: "crates", value: { pieces: {} } },
    { domain: "generator-building-graph", name: "g", value: {} },
    { domain: "building-config", name: "shed_a", value: { graph: "g", layers: { "0": { kit: "crates", kit3d: { kit: "yard" } } } } },
    { domain: "asset-composer", name: "voxel-kit", value: { folder: "img", input_path: "asset-gen/voxel-kit", output_path: "asset-opti/voxel-kit", groups: [] } },
  ]);
  const shed = configKey("building-config", "shed_a"), yard = configKey("asset-voxel-building-kit", "yard");
  assertEquals(g.upstream(shed).sort(), ["asset-building-kit/crates", "asset-voxel-building-kit/yard", "asset-voxel-model/wheat", "generator-building-graph/g"]);
  assert(g.impact(configKey("generator-building-graph", "g")).includes(shed));
  assertEquals(g.downstream(yard).sort(), ["asset-composer/voxel-kit", "building-config/shed_a"]);
});

Deno.test("config graph: a voxel sheet reads the models its rows cite, and only those", () => {
  const g = configGraph([
    { domain: "asset-voxel-model", name: "oak", value: {} },
    { domain: "asset-voxel-model", name: "pine", value: {} },
    { domain: "asset-voxel-model", name: "unused", value: {} },
    { domain: "asset-voxel-env", name: "VoxTree", value: { rows: [{ model: "oak" }, { model: "pine" }, { model: "oak" }] } },
  ]);
  assertEquals(g.upstream(configKey("asset-voxel-env", "VoxTree")).sort(), ["asset-voxel-model/oak", "asset-voxel-model/pine"]);
  assertEquals(g.downstream(configKey("asset-voxel-model", "unused")), []);
});
