import { assert, assertEquals } from "jsr:@std/assert@1";
import { keptConfigs } from "../../../libs/engine/generator/building/keptConfigs.ts";
import type { BuildingConfig } from "../../../libs/engine/generator/building/types.ts";

const list = () => ["grow_a", "grow_b", "house_x"].map((id) => ({ id }) as BuildingConfig);

Deno.test("building configs: one read for several readers, one parsed copy", async () => {
  let reads = 0;
  const configs = keptConfigs(() => (reads++, Promise.resolve(list())));
  const [a, b] = await Promise.all([configs("grow_a"), configs("grow_b")]);
  assertEquals(reads, 1);
  assert(a.get("grow_a") === (await configs("grow_a")).get("grow_a") && a === b);
  assert(!a.has("house_x"));
});

Deno.test("building configs: an id outside the kept set is still found", async () => {
  let reads = 0;
  const configs = keptConfigs(() => (reads++, Promise.resolve(list())));
  await configs("grow_a");
  assert((await configs("house_x")).has("house_x"));
  await configs("house_x", "grow_b");
  assertEquals(reads, 2);
});
