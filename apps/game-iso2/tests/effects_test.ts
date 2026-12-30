import { assertEquals } from "@std/assert";
import { Effects } from "../web/js/play/scene/effects.ts";

Deno.test("effects: a swaying stone keeps the name of its picture, the way it is turned apart", () => {
  const fx = new Effects();
  fx.sway(1, 2, "rock_small_2_moss_SE", () => {});
  const [thing] = fx.step(0.1) as { label: string; dir: string }[];
  assertEquals([thing.label, thing.dir], ["rock_small_2_moss", "SE"]);
});
