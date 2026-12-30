/** Where the dialogs go: whole on the screen, side by side when they fit, one at a time on a phone. */
import { assert, assertEquals } from "@std/assert";
import { type Box, inside, isSmall, placeNew } from "../web/js/ui/windows/place.ts";

const AREA: Box = { x: 8, y: 78, w: 1264, h: 480 };
const whole = (b: Box, a: Box) => b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;
const over = (a: Box, b: Box) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);

Deno.test("a dialog dragged out comes back whole, and is cut to the room", () => {
  for (const [x, y] of [[-900, -50], [5000, 5000], [300, 200]]) assert(whole(inside({ x, y, w: 440, h: 470 }, AREA), AREA));
  assertEquals(inside({ x: 0, y: 0, w: 3000, h: 3000 }, AREA), AREA);
});

Deno.test("the first dialog docks at the top right, the next one beside it when there is room", () => {
  const first = placeNew(440, 470, AREA, []);
  assertEquals([first.x + first.w, first.y], [AREA.x + AREA.w, AREA.y]);
  const second = placeNew(440, 470, AREA, [first]);
  assert(whole(first, AREA) && whole(second, AREA));
  assert(!over(first, second) && second.x < first.x);
});

Deno.test("two dialogs too wide for the screen: the second one stays whole, its head in sight", () => {
  const first = placeNew(900, 400, AREA, []);
  const second = placeNew(700, 400, AREA, [first]);
  assert(whole(second, AREA));
  assert(second.x !== first.x || second.y !== first.y);
});

Deno.test("a phone held sideways gives all its room to one dialog", () => {
  assert(isSmall({ x: 8, y: 60, w: 828, h: 200 }));
  assert(!isSmall(AREA));
});
