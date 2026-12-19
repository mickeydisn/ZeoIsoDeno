import { assert, assertEquals } from "@std/assert";
import { ARCHETYPES } from "../archetypes.ts";
import { archetypeFields, getParam, setParam } from "../fields.ts";
import { configGraph, configKey } from "../../../config/relations.ts";

Deno.test("fields: every parameter of every archetype has a field, most with a help line", () => {
  let total = 0, helped = 0;
  for (const [id, a] of ARCHETYPES) {
    const fields = archetypeFields(id).flatMap((g) => g.fields);
    const count = (t: object): number => Object.values(t).reduce((n: number, v) => n + (v && typeof v === "object" && !Array.isArray(v) ? count(v) : 1), 0);
    assertEquals(fields.length, count(a.defaults), id);
    total += fields.length, helped += fields.filter((f) => f.help).length;
    for (const f of fields) assertEquals(getParam(a.defaults, f.path), f.def, `${id} ${f.path.join(".")}`);
  }
  assert(helped / total > 0.95, `${helped} / ${total} fields with help`);
});

Deno.test("fields: setParam sets and removes deep values, dropping empty groups", () => {
  let t = setParam({}, ["crown", "size"], [0.3, 0.4]);
  assertEquals(t, { crown: { size: [0.3, 0.4] } });
  t = setParam(t, ["height"], 1);
  assertEquals(getParam(t, ["crown", "size"]), [0.3, 0.4]);
  t = setParam(t, ["crown", "size"], undefined);
  assertEquals(t, { height: 1 });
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
