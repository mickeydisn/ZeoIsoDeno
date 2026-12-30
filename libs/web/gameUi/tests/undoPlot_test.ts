/** Undoing a building placed on graded land gives the ground back; redoing moves it again. */
import { assertEquals } from "@std/assert";
import type { Action } from "../../../engine/game/types.ts";
import { earthBack, History } from "../paths/undo.ts";

Deno.test("undo of a building: the ground moved by its plot goes back with it", () => {
  const before = { "1,1": 2 }, after = { "1,1": 3, "2,1": 1 };
  const earth = earthBack(before, after)!;
  assertEquals(earth, [[1, 1, 2], [2, 1, null]]);
  assertEquals(earthBack(before, before), undefined);
  const sent: Action[] = [];
  const history = new History((a) => {
    sent.push(a);
    return a.type === "dismantle" ? [{ type: "dismantled", id: a.id, build: "woodpile" }] : [];
  });
  history.record({ kind: "made", pieces: [{ id: 7, build: "woodpile", x: 1, y: 1, r: 0, cells: [{ x: 1, y: 1 }], earth }] });
  history.undo();
  assertEquals(sent[0], { type: "dismantle", id: 7, earth });
});
