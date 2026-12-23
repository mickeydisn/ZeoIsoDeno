/** The cards of the left column (js/ui/hud/cardStack.ts). */
import { assertEquals } from "@std/assert";
import { openCards } from "../web/js/ui/hud/cardStack.ts";

const open = (want: string[], before: string[], most = 2) => openCards(want, before, "todo", most);

Deno.test("cards: never more than two open, what to do first", () => {
  assertEquals(open(["todo", "advice", "quest", "help"], []), ["todo", "advice"]);
  assertEquals(open(["advice", "quest", "help"], []), ["advice", "quest"]);
  assertEquals(open([], ["todo"]), []);
});

Deno.test("cards: one that comes does not take the place of one open", () => {
  assertEquals(open(["todo", "advice", "quest"], ["todo", "quest"]), ["todo", "quest"]);
  // but what to do always has its place
  assertEquals(open(["todo", "quest", "help"], ["quest", "help"]), ["todo", "quest"]);
});

Deno.test("cards: a low screen has one, the one picked", () => {
  assertEquals(open(["todo", "advice"], [], 1), ["todo"]);
  assertEquals(open(["todo", "advice"], ["advice"], 1), ["advice"]);
});
