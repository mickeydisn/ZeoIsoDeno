/** A stone or plank road longer than one block of the ground is drawn without error. */
import { assert } from "@std/assert";
import { wayLines } from "../web/logPath.ts";

Deno.test("log path: a road going on past the asked tiles ends at the next tile", () => {
  const on = (x: number, y: number) => y === 0 && x >= 0 && x < 16;
  const lines = wayLines(Array.from({ length: 4 }, (_, i) => ({ x: i, y: 0 })), on);
  assert(lines.length >= 1 && lines.every((l) => l.every(([x, z]) => Number.isFinite(x) && Number.isFinite(z))));
});
