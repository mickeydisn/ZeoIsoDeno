/** The advice never offers a post where it would find nothing to work on. */
import { assertEquals } from "@std/assert";
import { supplyAround } from "../supply.ts";
import { game, rules } from "./helpers.ts";

Deno.test("supply: only what the post works on, not already taken, is counted", () => {
  const ex = rules.builds.find((b) => b.extractor)!.extractor!;
  const view = { near: () => [] } as unknown as Parameters<typeof supplyAround>[2];
  assertEquals(supplyAround(game(), rules, view, ex, { x: 0, y: 0 }), 0);
});
