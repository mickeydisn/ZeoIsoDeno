import { FileHistories } from "../../../libs/web/history.ts";
import { assert, assertEquals, assertThrows } from "@std/assert";
import { NOT_USED } from "@iso-engine/asset/composer/constants.ts";
import {
  cellsOf,
  createState,
  layoutTile,
  normalizeCell,
  normalizeSheet,
  parseConfig,
  reconcile,
  rowTuned,
  serialize,
} from "@iso-engine/asset/composer/config.ts";
import { defaultTileIso } from "@iso-engine/asset/tileIso/model.ts";
import {
  addGroup,
  deleteGroup,
  GroupNameError,
  moveRow,
  renameGroup,
  reorderGroup,
} from "@iso-engine/asset/composer/groups.ts";
import { rowCount } from "../web/io/library.ts";

const rows = (file: string, n: number) =>
  Array.from({ length: n }, (_, index) => ({ file, index }));
const names = (s: ReturnType<typeof createState>) =>
  s.groups.map((g) => g.name);
const refs = (s: ReturnType<typeof createState>, name: string) =>
  s.groups.find((g) => g.name === name)!.rows.map((r) =>
    `${r.file}#${r.index}`
  );

Deno.test("normalize clamps, rounds and reads both key styles", () => {
  assertEquals(normalizeSheet({ scale: 9, offset_x: -900, offsetY: 3.6 }), {
    scale: 5,
    offsetX: -500,
    offsetY: 4,
  });
  assertEquals(normalizeCell({ scale: 1.234, offsetX: "12" }), {
    offsetX: 12,
    offsetY: 0,
    scale: 1.23,
  });
  assertEquals(normalizeCell(null), { offsetX: 0, offsetY: 0, scale: 1 });
});

Deno.test("rowCount: full 224px bands, or one row for a short sheet", () => {
  assertEquals(rowCount(0), 0);
  assertEquals(rowCount(100), 1);
  assertEquals(rowCount(224), 1);
  assertEquals(rowCount(500), 2);
});

Deno.test("reconcile puts new rows in NOT_USED and drops gone rows and sheets", () => {
  const s = createState();
  s.groups.push({
    name: "walls",
    rows: [{ file: "a.png", index: 1, cells: [] }, {
      file: "gone.png",
      index: 0,
      cells: [],
    }],
  });
  s.sheets["gone.png"] = { scale: 2, offsetX: 0, offsetY: 0 };
  reconcile(s, rows("a.png", 3));
  assertEquals(refs(s, NOT_USED), ["a.png#0", "a.png#2"]);
  assertEquals(refs(s, "walls"), ["a.png#1"]);
  assertEquals(Object.keys(s.sheets), []);
});

Deno.test("serialize / parseConfig round trip", () => {
  const s = createState();
  s.inputPath = "in";
  s.showForm = false;
  s.groups.push({ name: "walls", rows: [] });
  reconcile(s, rows("a.png", 2));
  moveRow(s, "a.png", 1, "walls");
  s.activeGroup = "walls";
  cellsOf(s, "a.png", 1)[2] = { offsetX: 5, offsetY: -3, scale: 1.5 };
  s.sheets["a.png"] = { scale: 0.5, offsetX: 1, offsetY: 2 };

  const json = serialize(s, ["a.png"]);
  assertEquals(json.groups[1].rows[0].cells[2], {
    offset_x: 5,
    offset_y: -3,
    scale: 1.5,
  });
  assertEquals(json.sheets["a.png"], { scale: 0.5, offset_x: 1, offset_y: 2 });

  const back = parseConfig(JSON.parse(JSON.stringify(json)))!;
  assertEquals(serialize(back, ["a.png"]), json);
  assertEquals(back.showForm, false);
  assert(rowTuned(back, "a.png", 1));
  assert(rowTuned(back, "a.png", 0), "sheet params count as tuned");
});

Deno.test("tile iso: not stored in the composer config (Sheet Editor), default by layout", () => {
  // The guide shown when the Sheet Editor sets none: a perso box for perso / anim sheets, else a cube.
  assertEquals(layoutTile("default"), defaultTileIso("cube"));
  assertEquals(layoutTile("perso"), defaultTileIso("perso"));
  assertEquals(layoutTile("anim"), defaultTileIso("perso"));
  // A "tile" left in a row by an older version is dropped.
  const s = parseConfig({
    groups: [{
      name: "a",
      rows: [{
        file: "a.png",
        index: 0,
        tile: { form: "box", w: 1, d: 1, h: 1 },
      }],
    }],
  })!;
  assertEquals(Object.keys(serialize(s).groups[1].rows[0]), [
    "file",
    "index",
    "cells",
  ]);
  // Configs saved before: "show_tiles_up" is the form guide, "tiles_up_distance" is ignored.
  const old = parseConfig({
    show_tiles_up: false,
    tiles_up_distance: 50,
    groups: [],
  })!;
  assertEquals(old.showForm, false);
  assert(!("tiles_up_distance" in serialize(old)));
});

Deno.test("parseConfig drops bad groups and rows, pins NOT_USED first", () => {
  const s = parseConfig({
    active_group: "missing",
    image_scale: 0,
    groups: [
      {
        name: "b",
        rows: [{ file: "x.png", index: 0 }, { file: "x.png", index: -1 }, {
          index: 2,
        }],
      },
      { name: "b", rows: [] },
      { name: "a/b", rows: [] },
      { name: NOT_USED, rows: [] },
    ],
  })!;
  assertEquals(names(s), [NOT_USED, "b"]);
  assertEquals(refs(s, "b"), ["x.png#0"]);
  assertEquals(s.activeGroup, NOT_USED);
  assertEquals(s.imageScale, 1);
  assertEquals(s.outputPath, "export");
  assertEquals(parseConfig("nope"), null);
});

Deno.test("group edits: add, rename, reorder, delete", () => {
  const s = createState();
  reconcile(s, rows("a.png", 2));
  assert(addGroup(s, " one "));
  assert(addGroup(s, "two"));
  assertEquals(addGroup(s, "  "), false);
  assertThrows(() => addGroup(s, "two"), GroupNameError);
  assertThrows(() => addGroup(s, "a:b"), GroupNameError);
  assertThrows(() => renameGroup(s, NOT_USED, "x"), GroupNameError);

  assert(reorderGroup(s, "two", "one", false));
  assertEquals(names(s), [NOT_USED, "two", "one"]);
  assert(reorderGroup(s, "two", "one", true));
  assertEquals(names(s), [NOT_USED, "one", "two"]);

  s.activeGroup = "one";
  assert(renameGroup(s, "one", "uno"));
  assertEquals(s.activeGroup, "uno");

  moveRow(s, "a.png", 0, "uno");
  assert(deleteGroup(s, "uno"));
  assertEquals(names(s), [NOT_USED, "two"]);
  assertEquals(s.activeGroup, NOT_USED);
  assertEquals(refs(s, NOT_USED), ["a.png#1", "a.png#0"]);
});

Deno.test("moveRow inserts at a position and ignores no-op moves", () => {
  const s = createState();
  reconcile(s, rows("a.png", 3));
  assertEquals(moveRow(s, "a.png", 2, NOT_USED), false, "already last");
  assert(moveRow(s, "a.png", 2, NOT_USED, 0));
  assertEquals(refs(s, NOT_USED), ["a.png#2", "a.png#0", "a.png#1"]);
  assertEquals(moveRow(s, "a.png", 9, NOT_USED), false, "unknown row");
});

Deno.test("folder: kept for server configs, left out when empty", () => {
  const s = parseConfig({
    version: 2,
    folder: "img\\save/../2026/base/",
    input_path: "in",
  })!;
  assertEquals(s.folder, "img/save/2026/base");
  assertEquals(serialize(s).folder, "img/save/2026/base");
  assertEquals("folder" in serialize(createState()), false);
});

Deno.test("undo: a config text put back reads as the same state", () => {
  const state = createState(), histories = new FileHistories<string>();
  const text = () => JSON.stringify(serialize(state, []));
  histories.of("c", text());
  const before = text();
  state.groups[0].name = "walls";
  state.activeGroup = "walls";
  histories.commit("c", text());
  assertEquals(histories.step("c", "undo"), before);
  assertEquals(JSON.stringify(serialize(parseConfig(JSON.parse(before))!, [])), before);
});
