/** What Save writes: the content key ignores view settings, only changed PNG are rendered again. */
import { assert, assertEquals } from "@std/assert";
import {
  contentKey,
  createState,
  reconcile,
} from "@iso-engine/asset/composer/config.ts";
import {
  addGroup,
  moveRow,
  renameGroup,
} from "@iso-engine/asset/composer/groups.ts";
import {
  changedJobs,
  type ExportJob,
  exportSignatures,
} from "../web/io/exporter.ts";
import type { ComposerState } from "../web/types.ts";

const slice = (file: string, index: number) => ({
  file,
  index,
  layout: "default" as const,
  width: 768,
  height: 224,
  sheetW: 768,
  sheetH: 448,
});

/** exportJobs without a SheetLibrary: every row is there. */
function jobs(state: ComposerState): ExportJob[] {
  return state.groups.slice(1).filter((g) => g.rows.length).map((g) => ({
    name: g.name,
    filename: g.name + ".png",
    rows: g.rows.map((r) => slice(r.file, r.index)),
  }));
}

function setup(): ComposerState {
  const s = createState();
  reconcile(s, [{ file: "a.png", index: 0 }, { file: "a.png", index: 1 }, {
    file: "b.png",
    index: 0,
  }]);
  addGroup(s, "A");
  addGroup(s, "B");
  moveRow(s, "a.png", 0, "A");
  moveRow(s, "a.png", 1, "A");
  moveRow(s, "b.png", 0, "B");
  return s;
}

Deno.test("contentKey ignores the view settings", () => {
  const s = setup();
  const key = contentKey(s);
  s.imageScale = 0.3;
  s.activeGroup = "B";
  s.showTiles = !s.showTiles;
  s.showForm = !s.showForm;
  assertEquals(contentKey(s), key);
  s.sheets["a.png"] = { scale: 1.2, offsetX: 0, offsetY: 0 };
  assert(contentKey(s) !== key);
});

Deno.test("changedJobs: only the PNG whose rows or params changed", () => {
  const s = setup();
  const saved = exportSignatures(jobs(s), s);
  assertEquals(changedJobs(jobs(s), s, saved), []);

  // A sheet param changes the groups using that sheet only.
  s.sheets["b.png"] = { scale: 1, offsetX: 3, offsetY: 0 };
  assertEquals(changedJobs(jobs(s), s, saved).map((j) => j.name), ["B"]);
  delete s.sheets["b.png"];

  // A cell param, a moved row.
  s.groups[1].rows[1].cells[2].offsetY = 5;
  assertEquals(changedJobs(jobs(s), s, saved).map((j) => j.name), ["A"]);
  s.groups[1].rows[1].cells[2].offsetY = 0;
  moveRow(s, "a.png", 1, "B");
  assertEquals(changedJobs(jobs(s), s, saved).map((j) => j.name), ["A", "B"]);
});

Deno.test("changedJobs: a renamed group is a new PNG", () => {
  const s = setup();
  const saved = exportSignatures(jobs(s), s);
  renameGroup(s, "A", "Walls");
  assertEquals(changedJobs(jobs(s), s, saved).map((j) => j.filename), [
    "Walls.png",
  ]);
});
