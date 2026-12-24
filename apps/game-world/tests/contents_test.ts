import { assertEquals } from "@std/assert";
import { rules } from "../../../libs/engine/game/tests/helpers.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { contentsOf } from "../web/world/contents.ts";

const building = (build: string, more: Partial<Placed> = {}) => ({ build, store: [], input: [], ...more }) as unknown as Placed;

Deno.test("contents of a building: every stack, the biggest first, by group with its room", () => {
  const depot = rules.builds.find((b) => b.role === "depot")!;
  const store = [{ id: "wood", n: 2 }, { id: "stone", n: 9 }, { id: "fiber", n: 5 }, { id: "plank", n: 0 }];
  const [stock, input, ...rest] = contentsOf(rules, building(depot.id, { store, input: [{ id: "clay", n: 1 }] }));
  assertEquals(stock.items.map((s) => [s.id, s.n]), [["stone", 9], ["fiber", 5], ["wood", 2]]);
  assertEquals([stock.title, stock.total, stock.cap], ["Stock", 16, depot.capacity]);
  assertEquals([input.title, input.total, rest.length], ["Input", 1, 0]);
  assertEquals(contentsOf(rules, building(depot.id)), []);
});
