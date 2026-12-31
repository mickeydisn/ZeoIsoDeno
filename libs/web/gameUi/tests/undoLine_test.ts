import { assertEquals } from "@std/assert";
import type { Action } from "@iso-engine/game/types.ts";
import { History } from "../paths/undo.ts";

Deno.test("a graded line is one gesture: undone with its earth, then laid again", () => {
  const sent: Action[] = [];
  const h = new History((a) => (sent.push(a), []));
  const line = { tiles: [{ x: 1, y: 2 }], kind: "rail" as const, earth: [[1, 2, null] as [number, number, null]] };
  h.record({ kind: "made", pieces: [], line });
  assertEquals(h.undo(), { done: 1, refused: "" });
  h.redo();
  assertEquals(sent, [{ type: "path", tiles: line.tiles, on: false, earth: line.earth }, { type: "path", tiles: line.tiles, on: true, kind: "rail" }]);
});
