import { assert, assertEquals, assertThrows } from "@std/assert";
import {
  drawStructure,
  STRUCTURE_REGISTRY,
  type StructureKey,
} from "@iso-engine/map/actions/structures/registry.ts";
import { ACTION_REGISTRY } from "@iso-engine/map/actions/actions/registry.ts";

const known = new Set<string>(ACTION_REGISTRY.map((a) => a.key));

Deno.test("every structure draws with registered actions only", () => {
  for (const s of STRUCTURE_REGISTRY) {
    const list = drawStructure(s.key, 10, -20);
    assert(list.length > 0, `${s.key}: no action`);
    for (const a of list) {
      assert(known.has(a.func), `${s.key}: unknown action "${a.func}"`);
    }
  }
});

Deno.test("structure keys are unique, and params reach the drawing", () => {
  const keys = STRUCTURE_REGISTRY.map((s) => s.key);
  assertEquals(new Set(keys).size, keys.length);
  const small = JSON.stringify(drawStructure("oasis", 0, 0, { radius: 10 }));
  const big = JSON.stringify(drawStructure("oasis", 0, 0, { radius: 30 }));
  assert(small !== big);
});

Deno.test("an unknown structure throws", () => {
  assertThrows(() => drawStructure("nope" as StructureKey, 0, 0));
});
