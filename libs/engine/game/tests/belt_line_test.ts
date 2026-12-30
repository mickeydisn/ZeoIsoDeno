import { assert, assertEquals } from "@std/assert";
import { advance, GAP, insert } from "../machines/beltLine.ts";
import type { BeltPiece } from "../types.ts";

Deno.test("belt line: pieces move, stop behind each other at the end and never overlap", () => {
  let line: BeltPiece[] = [];
  for (let i = 0; i < 200; i++) {
    insert(line, "ore", 0);
    line = advance(line, 0.1, 2.5, []);
  }
  assertEquals(line[0][1], 2.5);
  for (let i = 1; i < line.length; i++) assert(line[i - 1][1] - line[i][1] >= GAP - 1e-3);
  assertEquals(line.length, 11);
});

Deno.test("belt line: a stop takes the piece that reaches it", () => {
  const got: string[] = [];
  const line = advance([["ore", 0.4]], 0.5, 4.5, [{ at: 0.5, take: (item) => !!got.push(item) }]);
  assertEquals([line.length, got], [0, ["ore"]]);
});
