/** Sheet layouts: geometry (same as the game's), guesses, re-cutting a sheet, one layout per group. */
import { assertEquals, assertThrows } from "@std/assert";
import { createState, normalizeCell, parseConfig, reconcile, serialize } from "../config.ts";
import { addGroup, LayoutError, moveRow } from "../groups.ts";
import { cellLabel, groupLayouts, inferLayout, layoutGeometry, layoutOf, relayoutSheet, unitCount } from "../layout.ts";
import type { ComposerState } from "../types.ts";

const blank = () => normalizeCell(null);
const refs = (s: ComposerState, name: string) =>
  s.groups.find((g) => g.name === name)!.rows.map((r) => `${r.file}#${r.index}`);

Deno.test("layoutGeometry: the game's cells", () => {
  const d = layoutGeometry("default");
  assertEquals([d.cols, d.bands, d.width, d.height], [4, 1, 768, 224]);
  assertEquals(d.cells.map((c) => c.dir), ["NE", "NW", "SW", "SE"]);
  const e = layoutGeometry("8axes");
  assertEquals([e.cols, e.bands, e.width, e.height], [8, 1, 1536, 224]);
  assertEquals(e.cells.map((c) => c.dir), ["NE", "NW", "SW", "SE", "N", "W", "S", "E"]);
  const p = layoutGeometry("perso");
  assertEquals([p.cols, p.bands, p.width, p.height], [4, 2, 768, 448]);
  assertEquals(p.cells.map((c) => `${c.band}${c.dir}`), ["0N", "0S", "0E", "0W", "1NW", "1SW", "1SE", "1NE"]);
});

Deno.test("layoutGeometry: anim, 8 direction bands of 4 frames", () => {
  const a = layoutGeometry("anim");
  assertEquals([a.cols, a.bands, a.width, a.height], [4, 8, 768, 1792]);
  assertEquals(a.cells.length, 32);
  assertEquals(a.cells.filter((c) => c.col === 0).map((c) => c.dir), ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]);
  assertEquals(a.cells.slice(4, 8).map(cellLabel), ["NE 0", "NE 1", "NE 2", "NE 3"]);
  assertEquals(unitCount(1792 * 3, "anim"), 3);
});

Deno.test("inferLayout and unitCount", () => {
  assertEquals(inferLayout(768, "perso"), "perso");
  assertEquals(inferLayout(768, "bogus"), "default");
  assertEquals(inferLayout(1536), "8axes");
  assertEquals(inferLayout(784), "default");
  assertEquals(unitCount(7168, "perso"), 16);
  assertEquals(unitCount(2016, "8axes"), 9);
  assertEquals(unitCount(100, "perso"), 1);
});

function sheet4(): ComposerState {
  // a.png: 4 bands of 224px, default layout, rows 0-1 in A, 2-3 in B.
  const s = createState();
  s.sheets["a.png"] = { scale: 1, offsetX: 0, offsetY: 0, layout: "default" };
  reconcile(s, [0, 1, 2, 3].map((index) => ({ file: "a.png", index })));
  addGroup(s, "A");
  addGroup(s, "B");
  moveRow(s, "a.png", 0, "A");
  moveRow(s, "a.png", 1, "A");
  moveRow(s, "a.png", 2, "B");
  moveRow(s, "a.png", 3, "B");
  return s;
}

Deno.test("relayoutSheet default -> perso: two bands per row, groups and cells kept", () => {
  const s = sheet4();
  s.groups[1].rows[1].cells[2].offsetX = 7; // a.png#1, SW of band 1
  relayoutSheet(s, "a.png", "perso", 2, blank);
  assertEquals(layoutOf(s, "a.png"), "perso");
  assertEquals(refs(s, "A"), ["a.png#0"]);
  assertEquals(refs(s, "B"), ["a.png#1"]);
  const cells = s.groups[1].rows[0].cells;
  assertEquals(cells.length, 8);
  assertEquals(cells[6].offsetX, 7); // band 1, column 2
  // ... and back: the cell returns to row 1.
  relayoutSheet(s, "a.png", "default", 4, blank);
  assertEquals(refs(s, "A"), ["a.png#0", "a.png#1"]);
  assertEquals(s.groups[1].rows[1].cells[2].offsetX, 7);
});

Deno.test("relayoutSheet default -> 8axes: same rows, four new cells", () => {
  const s = sheet4();
  relayoutSheet(s, "a.png", "8axes", 4, blank);
  assertEquals(refs(s, "B"), ["a.png#2", "a.png#3"]);
  assertEquals(s.groups[2].rows[0].cells.length, 8);
  assertEquals(relayoutSheet(s, "a.png", "8axes", 4, blank), false);
});

Deno.test("relayoutSheet: rows with no old row go to NOT_USED", () => {
  const s = createState();
  s.sheets["n.png"] = { scale: 1, offsetX: 0, offsetY: 0, layout: "default" };
  relayoutSheet(s, "n.png", "perso", 3, blank);
  assertEquals(refs(s, "_NOT_USED_"), ["n.png#0", "n.png#1", "n.png#2"]);
});

Deno.test("moveRow: a group holds one layout, NOT_USED any", () => {
  const s = sheet4();
  s.sheets["p.png"] = { scale: 1, offsetX: 0, offsetY: 0, layout: "perso" };
  reconcile(s, [0, 1, 2, 3].map((index) => ({ file: "a.png", index })).concat([{ file: "p.png", index: 0 }]));
  assertThrows(() => moveRow(s, "p.png", 0, "A"), LayoutError);
  addGroup(s, "P");
  moveRow(s, "p.png", 0, "P");
  assertThrows(() => moveRow(s, "a.png", 0, "P"), LayoutError);
  moveRow(s, "a.png", 0, "_NOT_USED_");
  assertEquals(groupLayouts(s, "_NOT_USED_"), ["default"]);
  moveRow(s, "p.png", 0, "_NOT_USED_");
  assertEquals(groupLayouts(s, "_NOT_USED_"), ["default", "perso"]);
});

Deno.test("serialize / parseConfig keep the layout and the cell count", () => {
  const s = sheet4();
  relayoutSheet(s, "a.png", "perso", 2, blank);
  const back = parseConfig(JSON.parse(JSON.stringify(serialize(s))))!;
  assertEquals(layoutOf(back, "a.png"), "perso");
  assertEquals(back.groups[1].rows[0].cells.length, 8);
  assertEquals(serialize(back), serialize(s));
});
