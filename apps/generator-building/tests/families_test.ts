import { assert, assertEquals } from "@std/assert";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { graphText, groupLooks, withGraph } from "../web/families.ts";

const read = (name: string): BuildingConfig =>
  JSON.parse(Deno.readTextFileSync(new URL(`../../../iso-config/generator-building/${name}.json`, import.meta.url)));

Deno.test("looks are grouped by layout", () => {
  assertEquals(groupLooks(["default", "hut_a", "hut_b", "shed_a"]), [
    { layout: "default", files: ["default"] },
    { layout: "hut", files: ["hut_a", "hut_b"] },
    { layout: "shed", files: ["shed_a"] },
  ]);
});

Deno.test("the four cottages have one graph; cabane_a and cabane_b do not", () => {
  const a = graphText(read("cottage_a"));
  for (const l of "bcd") assertEquals(graphText(read(`cottage_${l}`)), a);
  assert(graphText(read("cabane_a")) !== graphText(read("cabane_b")));
});

Deno.test("a graph edit goes to another look: its names and drawings stay", () => {
  const a = read("cottage_a"), b = read("cottage_b");
  assertEquals(withGraph(b, a), b); // same graph: nothing moves
  const phase = a.phases[0] as { count: number };
  phase.count = 77;
  const old = a.listFaceKey.find((t) => t.name === "HouseSingle")!;
  old.name = "Renamed";
  const out = withGraph(b, a);
  assertEquals(graphText(out), graphText(a));
  assertEquals([out.id, out.name, out.layerTint], [b.id, b.name, b.layerTint]);
  assertEquals(
    out.listFaceKey.find((t) => t.name === "Renamed")!.variants,
    b.listFaceKey.find((t) => t.name === "HouseSingle")!.variants,
  );
});
