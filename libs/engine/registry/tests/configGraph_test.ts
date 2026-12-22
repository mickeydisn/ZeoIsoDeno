import { assert, assertEquals } from "@std/assert";
import { configKey } from "../../config/relations.ts";
import { configGraph } from "../configGraph.ts";

Deno.test("relations: a look reads its kits, their env models and its building", () => {
  const g = configGraph([
    { domain: "asset-voxel-model", name: "wheat", value: {} },
    { domain: "asset-voxel-kit", name: "yard", value: { params: { items: "barrel,env:wheat" } } },
    { domain: "asset-voxel-kit", name: "other", value: {} },
    { domain: "generator-building", name: "shed_a", value: { listFaceKey: [] } },
    { domain: "asset-voxel-building", name: "shed_a", value: { building: "shed_a", layers: { "0": { kit: "yard" } } } },
    { domain: "asset-composer", name: "voxel-building", value: { folder: "img", input_path: "asset-gen/voxel-building", output_path: "asset-opti/voxel-building", groups: [] } },
  ]);
  const look = configKey("asset-voxel-building", "shed_a");
  assertEquals(g.upstream(look).sort(), ["asset-voxel-kit/yard", "asset-voxel-model/wheat", "generator-building/shed_a"]);
  assert(g.impact(configKey("generator-building", "shed_a")).includes(look));
  assert(g.downstream(look).includes(configKey("asset-composer", "voxel-building")));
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
