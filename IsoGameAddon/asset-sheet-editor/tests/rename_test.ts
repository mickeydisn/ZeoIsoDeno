import { assert, assertEquals } from "@std/assert";
import { renameSheet } from "../configFiles.ts";
import { renameSheetIn, sheetFileName, sheetNameError } from "../../lib/engine/asset/sheet/rename.ts";
import { formatConfig, parseConfig } from "../../lib/engine/asset/sheet/model.ts";

const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

Deno.test("rename: sheet names", () => {
  assertEquals(sheetFileName(" box-2 "), "box-2.png");
  assertEquals(sheetFileName("a.PNG"), "a.PNG");
  assertEquals(sheetNameError("box-2.png"), null);
  assert(sheetNameError("a/b.png"));
  assert(sheetNameError(".png"));
  assert(sheetNameError("box_fixed.png"));
  assert(sheetNameError("my box.png"));
});

Deno.test("rename: a composer config, in place, keeping the order", () => {
  const raw = {
    sheets: { "a.png": { scale: 1 }, "b.png": { scale: 2 } },
    groups: [{ name: "a", rows: [{ file: "a.png", index: 0 }, { file: "b.png", index: 0 }] }],
  };
  assert(renameSheetIn(raw, "a.png", "c.png"));
  assertEquals(Object.keys(raw.sheets), ["c.png", "b.png"]);
  assertEquals(raw.groups[0].rows.map((r) => r.file), ["c.png", "b.png"]);
  assertEquals(raw.groups[0].name, "a", "group names (export names) are kept");
  assert(!renameSheetIn(raw, "zz.png", "y.png"));
});

Deno.test("rename: files, the Sheet Editor config and the composer configs of the folder", async () => {
  const root = await Deno.makeTempDir();
  try {
    const folder = `${root}/gen/d1`, conf = `${root}/sheet`, comp = `${root}/comp`;
    for (const p of [folder, conf, comp]) await Deno.mkdir(p, { recursive: true });
    for (const n of ["a.png", "a_fixed.png", "b.png"]) await Deno.writeFile(`${folder}/${n}`, PNG);
    const config = parseConfig({ version: 1, dir: "d1", sheets: { "a.png": {}, "b.png": {} } }, "d1");
    await Deno.writeTextFile(`${conf}/d1.json`, formatConfig(config));
    const composer = (input: string) => ({
      version: 2,
      folder: "img",
      input_path: input,
      sheets: { "a.png": { scale: 1 } },
      groups: [{ name: "a", rows: [{ file: "a.png", index: 0 }] }],
    });
    await Deno.writeTextFile(`${comp}/d1.json`, JSON.stringify(composer("asset-gen/d1"), null, 2));
    await Deno.writeTextFile(`${comp}/other.json`, JSON.stringify(composer("asset-gen/d2"), null, 2));

    // Taken: b.png exists.
    const taken = await renameSheet("d1", folder, "a.png", "b.png", comp, conf);
    assertEquals("status" in taken && taken.status, 409);
    assert(await Deno.stat(`${folder}/a.png`));

    const done = await renameSheet("d1", folder, "a.png", "c.png", comp, conf);
    assert(!("error" in done));
    assertEquals(done.files.length, 2);
    assertEquals(done.configs, ["IsoConf/asset-sheet-editor/d1.json", "IsoConf/asset-composer/d1.json"]);
    const names = [...Deno.readDirSync(folder)].map((e) => e.name).sort();
    assertEquals(names, ["b.png", "c.png", "c_fixed.png"]);
    const sheet = JSON.parse(await Deno.readTextFile(`${conf}/d1.json`));
    assertEquals(Object.keys(sheet.sheets).sort(), ["b.png", "c.png"]);
    const c1 = JSON.parse(await Deno.readTextFile(`${comp}/d1.json`));
    assertEquals(Object.keys(c1.sheets), ["c.png"]);
    assertEquals(c1.groups[0].rows[0].file, "c.png");
    const c2 = JSON.parse(await Deno.readTextFile(`${comp}/other.json`));
    assertEquals(c2.groups[0].rows[0].file, "a.png", "a config of another folder is left alone");
  } finally {
    await Deno.remove(root, { recursive: true });
  }
});
