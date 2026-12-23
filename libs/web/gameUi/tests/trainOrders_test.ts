import { assertEquals } from "@std/assert";
import type { Stop } from "@iso-engine/game/trainTypes.ts";
import { orderStop } from "../build/trainOrders.ts";

Deno.test("train orders: one stop changes, the clock goes 10, 30, 60 and round", () => {
  let stops: Stop[] = [{ station: 1, until: "full" }, { station: 2, until: "empty" }];
  const seen: number[] = [];
  for (let i = 0; i < 4; i++) seen.push((stops = orderStop(stops, 1, "time"))[1].seconds!);
  assertEquals(seen, [10, 30, 60, 10]);
  assertEquals(orderStop(stops, 1, "full"), [{ station: 1, until: "full" }, { station: 2, until: "full" }]);
});
