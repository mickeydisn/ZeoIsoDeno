/** One long work a frame (play/screen/turns.ts). */
import { assertEquals } from "@std/assert";
import { Turns } from "../play/screen/turns.ts";

Deno.test("one long work a frame, none put off for ever, and none at all where there are no frames", () => {
  const t = new Turns();
  assertEquals([t.may("a"), t.may("b")], [true, true], "no frames");
  t.frame();
  assertEquals([t.may("a"), t.may("b")], [true, false]);
  t.frame();
  assertEquals([t.may("b"), t.may("a")], [true, false]);
  // the game steps at every frame: the others still have their turn
  const done = Array.from({ length: 10 }, () => (t.frame(), t.took(), t.may("c"))).filter(Boolean);
  assertEquals(done.length, 2);
});
