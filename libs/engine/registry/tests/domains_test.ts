/** The config domains (what depends on what) and the change bus. */
import { assert, assertEquals } from "@std/assert";
import { ConfigBus, matches } from "../../config/bus.ts";
import { affecting, CONFIG_DOMAIN_IDS, downstreamOf, isConfigDomain, upstreamOf } from "../domains.ts";
import type { ConfigChange } from "../../config/types.ts";

Deno.test("pipeline: no domain depends on itself, and downstream is upstream reversed", () => {
  for (const id of CONFIG_DOMAIN_IDS) {
    assert(isConfigDomain(id) && !upstreamOf(id).includes(id), id);
    assertEquals(affecting(id).at(-1), id);
    for (const up of upstreamOf(id)) assert(downstreamOf(up).includes(id), `${up} -> ${id}`);
  }
  assert(!isConfigDomain("nothing"));
});

Deno.test("bus: a listener gets its changes only, a resync always, and can stop", () => {
  const bus = new ConfigBus(affecting);
  const [a, b] = CONFIG_DOMAIN_IDS;
  const change = { kind: "saved", domain: a, name: "default" } as unknown as ConfigChange;
  const got: ConfigChange[] = [];
  const off = bus.on({ domain: a, name: "default" }, (c) => got.push(c));
  bus.emit(change);
  bus.emit({ ...change, domain: b } as ConfigChange);
  assertEquals(got.length, 1);
  assert(matches({ domain: b }, { kind: "resync" } as ConfigChange, affecting));
  off();
  bus.emit(change);
  assertEquals([got.length, bus.size], [1, 0]);
});
