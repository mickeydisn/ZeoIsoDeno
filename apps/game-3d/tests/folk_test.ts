/** The citizens of the game keep their look. */
import { assertEquals } from "@std/assert";
import { lookOfCitizen } from "../web/folk.ts";

Deno.test("the same citizen is always the same person", () => {
  assertEquals(lookOfCitizen("miner", 3, 41), lookOfCitizen("miner", 3, 41));
});
