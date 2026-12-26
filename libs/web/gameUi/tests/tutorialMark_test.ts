import { assertEquals } from "@std/assert";
import { markSelector } from "../tutorialView.ts";

Deno.test("the button the tutorial speaks of is lit in both pages", () => {
  assertEquals(markSelector("[data-build=hut]"), '.jeu-bag [data-build=hut], [class^="i2-"] [data-card=hut], [class^="i2-"] [data-holds~=hut]:not(.on)');
  assertEquals(markSelector("[data-tab=tools]"), '.jeu-bag [data-tab=tools], [class^="i2-"] [data-page=tools]');
  assertEquals(markSelector("[data-start=hotte]"), "[data-start=hotte]");
});
