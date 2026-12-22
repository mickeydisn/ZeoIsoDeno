/**
 * Asset Manager model + the shared config files code.
 *   deno test -A apps/asset-manager/tests/
 */
import { EntryHistories, type Renames } from "../web/undo.ts";
import type { ConfEntry } from "../web/types.ts";
import { assertEquals, assertNotEquals } from "@std/assert";
import {
  composerSource,
  defaultLabel,
  duplicateLabels,
  entryFromFile,
  groupNameError,
  imageAtRow,
  isDirty,
  itemMatches,
  itemStatus,
  markSaved,
  nameFromPath,
  newConfig,
  resetLabels,
  revert,
  rowOutside,
  setImgType,
  setRowLabel,
  setRowUsed,
  sheetItems,
  slotCells,
  slotCount,
  slotLabel,
  slotRows,
  slotSource,
  useAllRows,
} from "@iso-engine/asset/manager/model.ts";
import type { SheetInfo, TypeAssetGroupConfig } from "../web/types.ts";
import {
  formatAssetConf,
  readAssetConfFiles,
  validateAssetConf,
} from "../../../libs/server/asset/assetConfigFiles.ts";
import {
  assetCellName,
  assetImageCells,
  assetImageRow,
  assetImageSrc,
} from "@iso-engine/asset/sheetConfig.ts";

const sheet = (path: string, cols = 4, rows = 5): SheetInfo => ({
  path,
  width: cols * 192,
  height: rows * 224,
});

const conf = (
  over: Partial<TypeAssetGroupConfig> = {},
): TypeAssetGroupConfig => ({
  version: 1,
  group: "Trees",
  mgroup: "env",
  src: "env/Trees.png",
  imgType: "default",
  imgWidth: 192,
  imgHeight: 224,
  images: [{ row: 0, label: "oak" }, { row: 2, label: "pine" }],
  ...over,
});

Deno.test("cells: game layout, 4 / 8 dir / perso", () => {
  assertEquals(
    assetImageCells("default", { label: "a" }, 3).map((c) =>
      `${c.dir}${c.col}:${c.row}`
    ),
    [
      "NE0:3",
      "NW1:3",
      "SW2:3",
      "SE3:3",
    ],
  );
  assertEquals(
    assetImageCells("8axes", { label: "a", row: 1, "8axes": true }, 0).map((
      c,
    ) => c.dir),
    [
      "NE",
      "NW",
      "SW",
      "SE",
      "N",
      "W",
      "S",
      "E",
    ],
  );
  // perso: row given by index x2, two rows
  const perso = assetImageCells("perso", { label: "p" }, 2);
  assertEquals(perso.map((c) => `${c.dir}${c.col}:${c.row}`), [
    "N0:4",
    "S1:4",
    "E2:4",
    "W3:4",
    "NW0:5",
    "SW1:5",
    "SE2:5",
    "NE3:5",
  ]);
  assertEquals(slotCells(conf({ imgType: "perso", images: [] }), 6)[4], {
    dir: "NW",
    col: 0,
    row: 7,
  });
});

Deno.test("cells: anim layout, a row per direction, a column per frame", () => {
  // anim: row given by index x8, eight rows of four frames
  const anim = assetImageCells("anim", { label: "cat" }, 1);
  assertEquals(anim.length, 32);
  assertEquals(
    anim.slice(0, 5).map((c) => `${c.dir}${c.frame}@${c.col}:${c.row}`),
    [
      "N0@0:8",
      "N1@1:8",
      "N2@2:8",
      "N3@3:8",
      "NE0@0:9",
    ],
  );
  assertEquals(anim.filter((c) => c.frame === 0).map((c) => c.dir), [
    "N",
    "NE",
    "E",
    "SE",
    "S",
    "SW",
    "W",
    "NW",
  ]);
  assertEquals(assetCellName("cat", anim[6]), "cat_NE_2");
  assertEquals(
    assetCellName("oak", assetImageCells("default", { label: "oak" }, 0)[0]),
    "oak_NE",
  );
  assertEquals(slotCount(sheet("x", 4, 17), conf({ imgType: "anim" })), 2);
  assertEquals(
    slotRows(sheet("x", 4, 16), conf({ imgType: "anim", images: [] })),
    [0, 8],
  );
});

Deno.test("slots: count, rows, out-of-sheet images", () => {
  const c = conf();
  assertEquals(slotCount(sheet("x", 4, 5), c), 5);
  assertEquals(slotCount(sheet("x", 4, 5), conf({ imgType: "perso" })), 2);
  c.images.push({ row: 9, label: "far" });
  assertEquals(slotRows(sheet("x", 4, 5), c), [0, 1, 2, 3, 4, 9]);
});

Deno.test("rows: use, default label, label, unuse keeps other rows", () => {
  const c = conf({ images: [{ label: "a" }, { label: "b" }] }); // rows 0, 1 by index
  assertEquals(setRowUsed(c, 3, true), true);
  assertEquals(c.images.map((i) => [i.row, i.label]), [[0, "a"], [1, "b"], [
    3,
    "Trees_003",
  ]]);
  assertEquals(setRowUsed(c, 0, false), true);
  assertEquals(imageAtRow(c, 1), 0); // "b" stays on row 1
  assertEquals(setRowLabel(c, 1, "  "), true);
  assertEquals(c.images[0].label, defaultLabel("Trees", 1));
  assertEquals(setRowLabel(c, 4, "new"), true);
  assertEquals(c.images.at(-1), { row: 4, label: "new" });
  assertEquals(setRowUsed(c, 4, true), false);
});

Deno.test("rows: use all, reset labels, 8axes layout", () => {
  const c = conf();
  assertEquals(useAllRows(sheet("x", 4, 4), c), 2);
  assertEquals(c.images.map((i) => i.row), [0, 1, 2, 3]);
  assertEquals(resetLabels(c), 2);
  assertEquals(c.images[0].label, "Trees_000");
  assertEquals(setImgType(c, "8axes"), true);
  assertEquals(c.images.every((i) => i["8axes"]), true);
  setRowUsed(c, 4, true);
  assertEquals(c.images.at(-1)!["8axes"], true);
});

Deno.test("dirty, saved, revert", () => {
  const e = entryFromFile("Trees", conf());
  assertEquals(isDirty(e), false);
  setRowUsed(e.config, 4, true);
  assertEquals(isDirty(e), true);
  revert(e);
  assertEquals(isDirty(e), false);
  e.config.group = "Trees2"; // rename: dirty until saved under the new name
  assertEquals(isDirty(e), true);
  markSaved(e);
  assertEquals([e.file, isDirty(e)], ["Trees2", false]);
});

Deno.test("names: from path, unique, validation", () => {
  assertEquals(nameFromPath("items/My Sheet-2.png"), "My_Sheet-2");
  const a = entryFromFile("Trees", conf());
  const b = entryFromFile("Rocks", conf({ group: "Rocks" }));
  assertEquals(newConfig("env/Trees.png", [a, b]).group, "Trees_2");
  assertEquals(newConfig("env/Trees.png", [a, b]).mgroup, "env");
  assertNotEquals(groupNameError("Rocks", a, [a, b]), null);
  assertNotEquals(groupNameError("a b", a, [a, b]), null);
  assertEquals(groupNameError("Bushes", a, [a, b]), null);
});

Deno.test("usage: sheet items, status, duplicates, search", () => {
  const used = entryFromFile("Trees", conf());
  const ghost = entryFromFile(
    "Ghost",
    conf({
      group: "Ghost",
      src: "gone.png",
      images: [{ row: 0, label: "oak" }],
    }),
  );
  const items = sheetItems([
    sheet("env/Trees.png", 4, 2),
    sheet("env/Free.png"),
  ], [used, ghost]);
  const status = Object.fromEntries(items.map((i) => [i.path, itemStatus(i)]));
  assertEquals(status, {
    "env/Free.png": "unused",
    "env/Trees.png": "partial",
    "gone.png": "missing",
  });
  assertEquals([...duplicateLabels([used, ghost])], [["oak", [
    "Trees",
    "Ghost",
  ]]]);
  const trees = items.find((i) => i.path === "env/Trees.png")!;
  assertEquals(itemMatches(trees, "all", "PINE"), true);
  assertEquals(itemMatches(trees, "unused", ""), false);
  assertEquals(itemMatches(trees, "modified", ""), false);
});

Deno.test("config files: validate and format", () => {
  assertEquals(validateAssetConf("Trees", conf()), []);
  assertEquals(validateAssetConf("Other", conf()).length, 1);
  assertEquals(
    validateAssetConf(
      "Trees",
      conf({ images: [{ label: "a" }, { label: "a" }] }),
    ),
    [`images[1]: label "a" twice`],
  );
  const text = formatAssetConf(
    conf({ images: [{ row: 2, label: "b" }, { row: 0, label: "a" }] }),
  );
  assertEquals(text.split("\n").slice(-6, -1), [
    `  "images": [`,
    `    {"row":0,"label":"a"},`,
    `    {"row":2,"label":"b"}`,
    `  ]`,
    `}`,
  ]);
  assertEquals(
    formatAssetConf(conf({ images: [] })).endsWith(`"images": []\n}\n`),
    true,
  );
});

Deno.test("iso-config/asset-manager: every file valid, labels unique", async () => {
  const files = await readAssetConfFiles();
  assertNotEquals(files.length, 0);
  for (const f of files) {
    assertEquals(validateAssetConf(f.name, f.config), [], f.name);
  }
  const entries = files.map((f) => entryFromFile(f.name, f.config));
  assertEquals([...duplicateLabels(entries).keys()], []);
});

Deno.test("composerSource: the composer config and group that export a sheet", () => {
  const configs = [
    { name: "other", target: "img/save", groups: [{ name: "Wall" }] },
    {
      name: "astrobase",
      target: "img/asset-opti/astrobase",
      groups: [{ name: "_NOT_USED_" }, { name: "Wall" }],
    },
  ];
  assertEquals(
    composerSource("astrobase/Wall.png", "img/asset-opti", configs),
    { config: "astrobase", group: "Wall" },
  );
  assertEquals(
    composerSource("astrobase/Door.png", "img/asset-opti", configs),
    null,
  );
  assertEquals(composerSource("Wall.png", "img/asset-opti", configs), null);
});

Deno.test("composerSource: an animation folder links to its animation group", () => {
  const configs = [{
    name: "perso-anime",
    target: "img/asset-opti/perso-anime",
    groups: [{ name: "Perso-Move", layout: "anim" }, {
      name: "Wall",
      layout: "default",
    }],
  }];
  assertEquals(
    composerSource("perso-anime/perso-move", "img/asset-opti", configs),
    { config: "perso-anime", group: "Perso-Move" },
  );
  assertEquals(
    composerSource("perso-anime/Perso-Move.png", "img/asset-opti", configs),
    null,
  );
  assertEquals(
    composerSource("perso-anime/Wall.png", "img/asset-opti", configs),
    { config: "perso-anime", group: "Wall" },
  );
});

/** An animation folder of `n` files (anim-1.png...), each one asset of 8 rows of 4 frames. */
const animFolder = (path: string, names: string[]): SheetInfo => ({
  path,
  width: 768,
  height: 1792,
  files: names.map((name) => ({ name, width: 768, height: 1792 })),
});

Deno.test("folder config: one animation per file, slots by file, the game reads each file", () => {
  const folder = animFolder("perso/walk", [
    "anim-1.png",
    "anim-2.png",
    "anim-4.png",
  ]);
  const c = newConfig(folder.path, []);
  assertEquals([c.group, c.mgroup, c.imgType], ["walk", "perso", "anim"]);
  // anim-3 is missing: 4 slots, the third has no file.
  assertEquals(slotCount(folder, c), 4);
  assertEquals(rowOutside(folder, c, 16), true);
  assertEquals(useAllRows(folder, c), 3);
  assertEquals(c.images, [
    { file: "anim-1.png", label: "walk_001" },
    { file: "anim-2.png", label: "walk_002" },
    { file: "anim-4.png", label: "walk_004" },
  ]);
  assertEquals(slotRows(folder, c), [0, 8, 16, 24]);
  assertEquals(imageAtRow(c, 24), 2);
  assertEquals(slotLabel(c, 8), "walk_002");
  assertEquals(slotSource(folder.path, c, 24), {
    path: "perso/walk/anim-4.png",
    row: 0,
  });
  assertEquals(slotSource("env/Trees.png", conf(), 2), {
    path: "env/Trees.png",
    row: 2,
  });
  assertEquals(setRowUsed(c, 8, false), true);
  assertEquals(c.images.map((im) => im.file), ["anim-1.png", "anim-4.png"]);
  assertEquals(resetLabels(c), 0);
  // The game: each image from its own file, row 0.
  assertEquals(assetImageSrc(c, c.images[1]), "perso/walk/anim-4.png");
  assertEquals(assetImageRow(c.imgType, c.images[1], 1), 0);
  assertEquals(assetImageCells(c.imgType, c.images[1], 1).length, 32);
  assertEquals(validateAssetConf("walk", c), []);
  assertEquals(
    itemStatus({
      path: folder.path,
      sheet: folder,
      entries: [entryFromFile("walk", c)],
    }),
    "partial",
  );
});

Deno.test("validateAssetConf: files only in a folder group, each once", () => {
  const folder = {
    ...conf({ src: "perso/walk", imgType: "anim" }),
    group: "walk",
  };
  assertEquals(
    validateAssetConf("walk", { ...folder, images: [{ label: "a" }] }),
    [`images[0]: "file" must be a .png of the folder`],
  );
  assertEquals(
    validateAssetConf("walk", {
      ...folder,
      images: [{ label: "a", file: "anim-1.png" }, {
        label: "b",
        file: "anim-1.png",
      }],
    }),
    [`images[1]: file "anim-1.png" twice`],
  );
  assertEquals(
    validateAssetConf(
      "Trees",
      conf({ images: [{ label: "a", file: "anim-1.png" }] }),
    ),
    [`images[0]: "file" needs a folder "src", not a .png`],
  );
  const text = formatAssetConf({
    ...folder,
    images: [{ file: "anim-10.png", label: "b" }, {
      file: "anim-2.png",
      label: "a",
    }],
  });
  assertEquals(text.indexOf("anim-2.png") < text.indexOf("anim-10.png"), true);
});

Deno.test("undo: a renamed label comes back with its pending rename", () => {
  const entry: ConfEntry = { file: "a", config: newConfig("a.png", []), saved: "" };
  const renames: Renames = new Map(), histories = new EntryHistories(renames);
  const before = structuredClone(entry.config);
  histories.of(entry);
  entry.config.group = "b";
  renames.set(entry, new Map([["x", "y"]]));
  histories.commit(entry);
  assertEquals(histories.step(entry, "undo"), true);
  assertEquals([entry.config, renames.get(entry)!.size], [before, 0]);
  assertEquals(histories.step(entry, "redo"), true);
  assertEquals([entry.config.group, renames.get(entry)!.get("x")], ["b", "y"]);
});
