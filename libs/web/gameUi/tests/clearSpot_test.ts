/** A mark over the ground never stands on a card (play/world/clearSpot.ts). */
import { assert, assertEquals } from "@std/assert";
import { clearSpot, overlap } from "../play/world/clearSpot.ts";

const cards = [{ x: 10, y: 10, w: 280, h: 300 }, { x: 1354, y: 10, w: 236, h: 420 }, { x: 500, y: 0, w: 600, h: 70 }, { x: 500, y: 820, w: 600, h: 80 }];

Deno.test("clear spot: free ground is left alone", () => assertEquals(clearSpot({ x: 700, y: 400, w: 320, h: 36 }, cards, 1600, 900), { x: 700, y: 400 }));

Deno.test("clear spot: everywhere on the screen, off the cards and inside", () => {
  for (const [w, h] of [[420, 36], [48, 58]]) {
    for (let x = -900; x < 2600; x += 90) {
      for (let y = -500; y < 1500; y += 70) {
        const at = clearSpot({ x, y, w, h }, cards, 1600, 900);
        assert(!cards.some((c) => overlap({ ...at, w, h }, c)), JSON.stringify([x, y, at]));
        assert(at.x >= 0 && at.y >= 0 && at.x + w <= 1600 && at.y + h <= 900, JSON.stringify(at));
      }
    }
  }
});

Deno.test("clear spot: no room anywhere, still inside the screen", () => {
  assertEquals(clearSpot({ x: 900, y: -40, w: 100, h: 30 }, [{ x: 0, y: 0, w: 390, h: 844 }], 390, 844), { x: 282, y: 8 });
});
