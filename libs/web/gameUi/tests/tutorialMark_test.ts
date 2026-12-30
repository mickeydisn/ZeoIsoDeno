import { assertEquals } from "@std/assert";
import { markSelector } from "../messages/tutorialView.ts";

Deno.test("the button the tutorial speaks of is lit in the interface", () => {
  assertEquals(markSelector("[data-build=hut]"), '.hud [data-card=hut], .hud [data-holds~=hut]:not(.on)');
  assertEquals(markSelector("[data-tab=tools]"), '.hud [data-page=tools]');
  assertEquals(markSelector("[data-start=hotte]"), "[data-start=hotte]");
});
