/** Tall sheets: which devices read in strips, and the rows of a strip. */
import { assertEquals } from "@std/assert";
import { isPhone, MAX_SIDE, needsStrips, rowsOver } from "../tallSheet.ts";

Deno.test("tall sheet: phones and tablets are told apart from computers", () => {
  assertEquals(isPhone("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"), true);
  assertEquals(isPhone("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari"), true);
  assertEquals(isPhone("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)"), true);
  assertEquals(isPhone("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0), false);
  assertEquals(isPhone("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 1), false);
  assertEquals(isPhone("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), true); // an iPad that asks for a desktop
  assertEquals(isPhone("Mozilla/5.0 (X11; Linux x86_64)"), false);
});

Deno.test("tall sheet: strips only on a phone, and only above the longest side", () => {
  const tall = { width: 768, height: MAX_SIDE + 1 }, flat = { width: 768, height: MAX_SIDE };
  assertEquals(needsStrips(tall, true), true);
  assertEquals(needsStrips(tall, false), false);
  assertEquals(needsStrips(flat, true), false);
  assertEquals(needsStrips({ width: MAX_SIDE + 1, height: 10 }, true), true);
  assertEquals(needsStrips(null, true), false);
});

Deno.test("tall sheet: the rows a rectangle has in a strip", () => {
  const strip = { top: 4096, height: 4096 };
  assertEquals(rowsOver(strip, 4000, 200), [4096, 4200]);
  assertEquals(rowsOver(strip, 4100, 50), [4100, 4150]);
  assertEquals(rowsOver(strip, 0, 4096), null);
  assertEquals(rowsOver(strip, 8192, 10), null);
});
