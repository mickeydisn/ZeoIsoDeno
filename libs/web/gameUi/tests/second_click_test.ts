import { assertEquals } from "@std/assert";
import { saying, slipped } from "../kit/secondClick.ts";

Deno.test("a quick second click is let go only when the button became another", () => {
  const click = (text: string, at: number, x = 10) => ({ x, y: 10, at, says: saying(text) });
  const twice = (a: string, b: string, at = 200, x = 10) => slipped(click(a, 0), click(b, at, x));
  assertEquals([twice("Chercher", "Arrêter"), twice("Fosse 3 bois", "Bûcher 2 bois")], [true, true]);
  // the same one again, a sign, later, elsewhere
  assertEquals([twice("Commander 2", "Commander 3"), twice("▼", "="), twice("Chercher", "Arrêter", 900), twice("Chercher", "Arrêter", 200, 90)], [false, false, false, false]);
});
