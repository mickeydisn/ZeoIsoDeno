import { assertEquals } from "@std/assert";
import { clearOfCards } from "../outingView.ts";

Deno.test("the label of an outing stays in the screen, beside the quest card and the clock, or under them when the screen is narrow", () => {
  const quest = { left: 10, top: 10, right: 290, bottom: 230 }, clock = { left: 1350, top: 10, right: 1590, bottom: 130 }, cards = [quest, clock];
  assertEquals(clearOfCards(160, 400, 100, 136, cards, 1600), { x: 500, dy: 0 });
  assertEquals(clearOfCards(1440, 400, 100, 136, cards, 1600), { x: 1140, dy: 0 });
  assertEquals(clearOfCards(1440, 400, 300, 336, cards, 1600), { x: 1390, dy: 0 }); // under the cards: only the edge
  assertEquals(clearOfCards(800, 400, 100, 136, cards, 1600), { x: 800, dy: 0 });
  assertEquals(clearOfCards(160, 400, 100, 136, [quest], 600), { x: 210, dy: 140 });
  assertEquals(clearOfCards(160, 400, 300, 336, [], 1600), { x: 210, dy: 0 });
});
