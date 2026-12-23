import { assertEquals } from "@std/assert";
import { besideCard } from "../outingView.ts";

Deno.test("the label of an outing goes beside the quest card, or under it when the screen is narrow", () => {
  const card = { left: 10, top: 10, right: 290, bottom: 230 }, label = { left: 0, right: 400, top: 140, bottom: 176 };
  assertEquals(besideCard(label, card, 1600), { dx: 300, dy: 0 });
  assertEquals(besideCard(label, card, 600), { dx: 0, dy: 100 });
  assertEquals(besideCard({ ...label, top: 300, bottom: 340 }, card, 1600), { dx: 0, dy: 0 });
  assertEquals(besideCard(label, null, 1600), { dx: 0, dy: 0 });
});
