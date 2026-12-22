import { assertEquals } from "@std/assert";
import { JsonHistory, SnapshotHistory, undoKey } from "../web/history.ts";

Deno.test("JsonHistory: undo, redo, a new edit drops the redo list", () => {
  const h = new JsonHistory<{ n: number }>();
  let s = { n: 0 };
  const edit = (n: number) => {
    h.push(s, `set ${n}`);
    s = { n };
  };
  edit(1);
  edit(2);
  assertEquals(h.undo(s), { state: { n: 1 }, label: "set 2" });
  s = { n: 1 };
  assertEquals(h.redo(s)?.state, { n: 2 });
  s = { n: 2 };
  h.undo(s);
  s = { n: 1 };
  edit(5);
  assertEquals(h.canRedo, false);
  assertEquals(h.undo(s)?.state, { n: 1 });
  assertEquals(h.undo({ n: 1 })?.state, { n: 0 });
  assertEquals(h.undo({ n: 0 }), null);
});

Deno.test("JsonHistory: coalesced edits make one step, seal ends the run, max kept", () => {
  const h = new JsonHistory<number>(3);
  h.push(0, "slide", "hue");
  h.push(1, "slide", "hue");
  h.push(2, "slide", "hue");
  assertEquals(h.undo(3)?.state, 0);
  h.push(0, "a", "k");
  h.seal();
  h.push(1, "b", "k");
  assertEquals(h.undo(2)?.state, 1);
  for (let i = 0; i < 10; i++) h.push(i);
  let n = 0;
  while (h.undo(0)) n++;
  assertEquals(n, 3);
});

Deno.test("SnapshotHistory: an editor that changes its state in place", () => {
  const state = { n: 0 };
  const track = new SnapshotHistory(state);
  track.commit(state);
  assertEquals(track.canUndo, false);
  state.n = 1;
  track.commit(state);
  assertEquals(track.undo(), { n: 0 });
  assertEquals(track.canRedo, true);
  assertEquals(track.redo(), { n: 1 });
  track.reset({ n: 5 });
  assertEquals([track.canUndo, track.canRedo], [false, false]);
});

Deno.test("undoKey: Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z", () => {
  assertEquals(undoKey({ key: "z", ctrlKey: true }), "undo");
  assertEquals(undoKey({ key: "Z", ctrlKey: true, shiftKey: true }), "redo");
  assertEquals(undoKey({ key: "y", metaKey: true }), "redo");
  assertEquals(undoKey({ key: "z" }), null);
  assertEquals(undoKey({ key: "z", ctrlKey: true, altKey: true }), null);
});
