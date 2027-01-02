import { assertEquals } from "jsr:@std/assert";
import { mapHref } from "../web/world/mapLink.ts";

const configs = { "bois-vallee": {}, default: {} };

Deno.test("the link opens the save's map, with the land of its code", () => {
  assertEquals(mapHref({ config: "bois-vallee", code: "I-P9EDC5Z" }, configs), "/generator-map/?land=I-P9EDC5Z#bois-vallee");
  assertEquals(mapHref({ config: "bois-vallee", seed: "vallee495" }, configs), "/generator-map/#bois-vallee");
  assertEquals(mapHref({ config: "default" }, configs), "/generator-map/#default");
});

Deno.test("no link for a map the generator does not have", () => {
  assertEquals(mapHref({ config: "gone" }, configs), null);
  assertEquals(mapHref({ config: null }, configs), null);
});
