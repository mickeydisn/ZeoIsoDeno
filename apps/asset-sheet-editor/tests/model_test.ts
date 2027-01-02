import { assert, assertEquals } from "@std/assert";
import {
  cellLayers,
  copyCell,
  emptyCell,
  mergeCell,
  restoreCell,
  scopeCells,
  sheetGrid,
  swapCells,
} from "@iso-engine/asset/sheet/cells.ts";
import {
  combineMods,
  defaultMods,
  emptySheetMods,
  normalizeMods,
} from "@iso-engine/asset/sheet/mods.ts";
import {
  effectiveMods,
  rebalanceSheetMods,
  setScopeMods,
  setTileOfRow,
  sheetModsEmpty,
  tileOfRow,
} from "@iso-engine/asset/sheet/model.ts";
import {
  formatConfig,
  modsToFile,
  normalizeSheetMods,
  parseConfig,
  sheetSignature,
  syncSheets,
  validateConfig,
} from "@iso-engine/asset/sheet/format.ts";
import { defaultTileIso } from "@iso-engine/asset/tileIso/model.ts";
import { adjustColours } from "@iso-engine/asset/sheet/pixels.ts";
import { CONF_ABS, GEN_ABS, sourceFiles } from "../configFiles.ts";

Deno.test("normalizeMods: snake and camel case, clamped, defaults", () => {
  assertEquals(normalizeMods(null), defaultMods());
  const m = normalizeMods({
    offset_x: 3.6,
    offsetY: -900,
    scale: 0.5,
    flip_h: true,
    mirror: "right",
    hue: 500,
    sat: "x",
  });
  assertEquals(m, {
    ...defaultMods(),
    offsetX: 4,
    offsetY: -400,
    scale: 0.5,
    flipH: true,
    mirror: 2,
    hue: 180,
  });
});

Deno.test("combineMods: shifts and colours add, scales multiply, flips toggle, inner mirror wins", () => {
  const a = {
    ...defaultMods(),
    offsetX: 5,
    scale: 2,
    flipH: true,
    mirror: 1 as const,
    hue: 170,
  };
  const b = {
    ...defaultMods(),
    offsetX: -2,
    offsetY: 3,
    scale: 0.5,
    flipH: true,
    hue: 20,
  };
  assertEquals(combineMods(a, b), {
    ...defaultMods(),
    offsetX: 3,
    offsetY: 3,
    scale: 1,
    flipH: false,
    mirror: 1,
    hue: 180,
  });
  assertEquals(combineMods(a, { ...defaultMods(), mirror: 2 }).mirror, 2);
});

Deno.test("effectiveMods: sheet, then row, then cell", () => {
  const s = emptySheetMods();
  setScopeMods(s, "sheet", 0, 0, { ...defaultMods(), offsetY: 10 });
  setScopeMods(s, "row", 2, 0, { ...defaultMods(), offsetY: 1 });
  setScopeMods(s, "cell", 2, 3, { ...defaultMods(), offsetX: 7 });
  assertEquals(effectiveMods(s, 0, 0).offsetY, 10);
  assertEquals(effectiveMods(s, 2, 1).offsetY, 11);
  assertEquals(effectiveMods(s, 2, 3), {
    ...defaultMods(),
    offsetX: 7,
    offsetY: 11,
  });
  // Default modifiers remove a row or a cell entry.
  setScopeMods(s, "row", 2, 0, defaultMods());
  assertEquals(Object.keys(s.rows), []);
  setScopeMods(s, "sheet", 0, 0, defaultMods());
  setScopeMods(s, "cell", 2, 3, defaultMods());
  assertEquals(sheetModsEmpty(s), true);
});

Deno.test("sheetGrid and scopeCells", () => {
  assertEquals(sheetGrid(768, 2688), { cols: 4, rows: 12 });
  assertEquals(sheetGrid(1536, 896), { cols: 8, rows: 4 });
  assertEquals(sheetGrid(770, 230), { cols: 5, rows: 2 });
  const grid = { cols: 4, rows: 3 };
  assertEquals(scopeCells("cell", 1, 2, grid), [[1, 2]]);
  assertEquals(scopeCells("row", 1, 2, grid), [[1, 0], [1, 1], [1, 2], [1, 3]]);
  assertEquals(scopeCells("sheet", 0, 0, grid).length, 12);
});

Deno.test("config: parse drops defaults and bad keys, format is stable", () => {
  const raw = {
    version: 1,
    dir: "items",
    sheets: {
      "b.png": {
        sheet: { scale: 0.9 },
        rows: { "10": { offset_y: -4 }, "2": { hue: 20 }, "x": { hue: 1 } },
        cells: { "2:1": { flip_h: true, mirror: "left" }, "3:0": {} },
      },
      "a.png": { sheet: {}, rows: {}, cells: {} },
      "c_fixed.png": { sheet: { scale: 2 } },
    },
  };
  const config = parseConfig(raw, "items");
  assertEquals(Object.keys(config.sheets), ["a.png", "b.png"]);
  assertEquals(sheetModsEmpty(config.sheets["a.png"]), true);
  assertEquals(Object.keys(config.sheets["b.png"].rows), ["2", "10"]);
  assertEquals(Object.keys(config.sheets["b.png"].cells), ["2:1"]);
  const text = formatConfig(
    parseConfig({ ...raw, sheets: { "b.png": raw.sheets["b.png"] } }, "items"),
  );
  assertEquals(
    text,
    `{
  "version": 1,
  "dir": "items",
  "sheets": {
    "b.png": {
      "sheet": { "scale": 0.9 },
      "rows": {
        "2": { "hue": 20 },
        "10": { "offset_y": -4 }
      },
      "cells": {
        "2:1": { "flip_h": true, "mirror": "left" }
      }
    }
  }
}
`,
  );
  assertEquals(formatConfig(parseConfig(JSON.parse(text), "items")), text);
  assertEquals(
    formatConfig(parseConfig(null, "x")),
    `{\n  "version": 1,\n  "dir": "x",\n  "sheets": {}\n}\n`,
  );
});

Deno.test("syncSheets: new files get an entry, gone files are kept and reported", () => {
  const config = parseConfig({
    dir: "d",
    sheets: { "old.png": { sheet: { scale: 2 } }, "b.png": {} },
  }, "d");
  const sync = syncSheets(config, ["b.png", "a.png", "c.png"]);
  assertEquals(sync, { added: ["a.png", "c.png"], missing: ["old.png"] });
  assertEquals(Object.keys(config.sheets), [
    "a.png",
    "b.png",
    "c.png",
    "old.png",
  ]);
  assertEquals(config.sheets["old.png"].sheet.scale, 2);
  assertEquals(syncSheets(config, ["a.png", "b.png", "c.png", "old.png"]), {
    added: [],
    missing: [],
  });
  assertEquals(
    formatConfig(config).includes(
      `"a.png": {\n      "sheet": {},\n      "rows": {},\n      "cells": {}\n    }`,
    ),
    true,
  );
});

Deno.test("validateConfig", () => {
  assertEquals(validateConfig("a", { dir: "a", sheets: {} }), []);
  assertEquals(validateConfig("a", { dir: "b" }).length, 1);
  assertEquals(
    validateConfig("a", {
      dir: "a",
      sheets: { "x.png_fixed": {}, "y_fixed.png": {} },
    }).length,
    2,
  );
  assertEquals(
    validateConfig("a", {
      dir: "a",
      sheets: { "y.png": { rows: { a: {} }, cells: { "1": {} } } },
    }).length,
    2,
  );
});

Deno.test("sheetSignature: equal for the same modifiers, empty for none", () => {
  const s = emptySheetMods();
  assertEquals(sheetSignature(s), "");
  assertEquals(sheetSignature(undefined), "");
  setScopeMods(s, "cell", 1, 1, { ...defaultMods(), bri: 5 });
  assertEquals(sheetSignature(s), sheetSignature(structuredClone(s)));
});

Deno.test("adjustColours: no-op at zero, light, hue shift, transparent untouched", () => {
  const px = () => new Uint8ClampedArray([200, 50, 50, 255, 10, 20, 30, 0]);
  const same = px();
  adjustColours(same, 0, 0, 0, 0);
  assertEquals([...same], [...px()]);
  const light = px();
  adjustColours(light, 0, 0, 0, 100);
  assertEquals([...light.slice(0, 4)], [255, 255, 255, 255]);
  assertEquals([...light.slice(4)], [10, 20, 30, 0]);
  const hue = px();
  adjustColours(hue, 120, 0, 0, 0);
  assertEquals([...hue.slice(0, 4)], [50, 200, 50, 255]);
  const grey = px();
  adjustColours(grey, 0, -100, 0, 0);
  assertEquals(grey[0] === grey[1] && grey[1] === grey[2], true);
});

Deno.test("the real iso-config/asset-sheet-editor configs still validate, and sources skip _fixed files", async () => {
  try {
    for await (const e of Deno.readDir(CONF_ABS)) {
      if (!e.name.endsWith(".json")) continue;
      const dir = e.name.slice(0, -5);
      const raw = JSON.parse(await Deno.readTextFile(`${CONF_ABS}/${e.name}`));
      assertEquals(validateConfig(dir, raw), [], e.name);
      // Stable once read (a file may still hold removed tile iso forms: they read as cube / wall until saved).
      const once = formatConfig(parseConfig(raw, dir));
      assertEquals(
        formatConfig(parseConfig(JSON.parse(once), dir)),
        once,
        e.name,
      );
    }
  } catch (error) {
    if (!(error instanceof Deno.errors.NotFound)) throw error;
  }
  for await (const e of Deno.readDir(GEN_ABS)) {
    if (!e.isDirectory) continue;
    for (const f of await sourceFiles(`${GEN_ABS}/${e.name}`)) {
      assertEquals(/_fixed\.png$/i.test(f.name), false);
    }
  }
});

Deno.test("cell moves: copy, swap, merge, empty, restore; layers round-trip", () => {
  const s = emptySheetMods();
  s.cells["0:0"] = { ...defaultMods(), offsetX: 5 };
  s.cells["0:1"] = { ...defaultMods(), scale: 2 };
  const own = (k: string) => [{ from: k, mods: defaultMods() }];

  copyCell(s, { row: 0, col: 0 }, { row: 1, col: 2 });
  assertEquals(cellLayers(s, 1, 2), own("0:0"));
  assertEquals(s.cells["1:2"].offsetX, 5);

  swapCells(s, { row: 0, col: 0 }, { row: 0, col: 1 });
  assertEquals(cellLayers(s, 0, 0), own("0:1"));
  assertEquals(cellLayers(s, 0, 1), own("0:0"));
  assertEquals(s.cells["0:0"].scale, 2);
  // Swapping back stores nothing.
  swapCells(s, { row: 0, col: 1 }, { row: 0, col: 0 });
  assertEquals(Object.keys(s.layers), ["1:2"]);

  mergeCell(s, { row: 0, col: 0 }, { row: 0, col: 1 });
  assertEquals(
    cellLayers(s, 0, 1).map((l) => [l.from, l.mods.scale, l.mods.offsetX]),
    [["0:1", 2, 0], ["0:0", 1, 5]],
  );
  assertEquals(s.cells["0:1"], undefined);

  emptyCell(s, { row: 0, col: 0 });
  assertEquals(cellLayers(s, 0, 0), []);
  restoreCell(s, { row: 0, col: 0 });
  assertEquals(cellLayers(s, 0, 0), own("0:0"));

  const config = { version: 1, dir: "d", sheets: { "a.png": s } };
  const text = formatConfig(config);
  assertEquals(formatConfig(parseConfig(JSON.parse(text), "d")), text);
  assertEquals(
    parseConfig(JSON.parse(text), "d").sheets["a.png"].layers,
    s.layers,
  );
  assertEquals(validateConfig("d", JSON.parse(text)), []);
  assertEquals(
    sheetModsEmpty(
      normalizeSheetMods({ layers: { "1:1": [{ from: "1:1" }] } }),
    ),
    true,
  );
  assertEquals(
    cellLayers(normalizeSheetMods({ layers: { "1:1": [] } }), 1, 1),
    [],
  );
});

Deno.test("scaleX / scaleY: read, multiplied, written only when not 1", () => {
  const m = normalizeMods({ scale_x: 2, scaleY: 9 });
  assertEquals([m.scaleX, m.scaleY], [2, 4]);
  const c = combineMods(m, { ...defaultMods(), scaleX: 0.25, scaleY: 0.5 });
  assertEquals([c.scaleX, c.scaleY], [0.5, 2]);
  assertEquals(modsToFile({ ...defaultMods(), scaleX: 1.5 }), { scale_x: 1.5 });
});

Deno.test("tile iso by row: stored when not a cube, written on one line, a mask is content", () => {
  const s = emptySheetMods();
  assertEquals(tileOfRow(s, 2), defaultTileIso());
  assertEquals(setTileOfRow(s, 2, defaultTileIso()), false);
  // A form only: saved in the config, but the sheet still renders as its source.
  assert(setTileOfRow(s, 2, defaultTileIso("roof")));
  assert(sheetModsEmpty(s), "a form is a guide");
  assert(sheetSignature(s) !== "", "but the config changed");
  // A mask changes the pixels.
  assert(
    setTileOfRow(s, 2, { ...defaultTileIso("roof"), mask: "shape", margin: 2 }),
  );
  assert(!sheetModsEmpty(s));
  const text = formatConfig({ version: 1, dir: "d", sheets: { "a.png": s } });
  assert(
    text.includes(
      '"tiles": {\n        "2": { "form": "slope", "w": 1, "d": 1, "h": 1, "mask": "shape", "margin": 2 }\n      }',
    ),
    text,
  );
  const back = parseConfig(JSON.parse(text), "d");
  assertEquals(back.sheets["a.png"].tiles, s.tiles);
  assertEquals(formatConfig(back), text);
  assertEquals(
    validateConfig("d", {
      dir: "d",
      sheets: { "a.png": { tiles: { x: {} } } },
    }),
    ['a.png: bad tile row "x"'],
  );
  // Back to a cube: no entry.
  assert(setTileOfRow(s, 2, defaultTileIso()));
  assertEquals(s.tiles, {});
  assertEquals(sheetSignature(s), "");
});

Deno.test("rebalance: what every cell shares goes to the row, then to the sheet; each cell looks the same", () => {
  const grid = { rows: 3, cols: 4 };
  const fx = (
    row: number,
    col: number,
    m: Partial<ReturnType<typeof defaultMods>>,
  ) => ({ row, col, m });
  const check = (s: ReturnType<typeof emptySheetMods>) => {
    const out = rebalanceSheetMods(s, grid);
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        if (s.layers[`${r}:${c}`]?.length === 0) continue;
        const a = effectiveMods(s, r, c), b = effectiveMods(out, r, c);
        assertEquals({ ...b, scale: 0, scaleX: 0, scaleY: 0 }, {
          ...a,
          scale: 0,
          scaleX: 0,
          scaleY: 0,
        });
        for (const k of ["scale", "scaleX", "scaleY"] as const) {
          assert(Math.abs(a[k] - b[k]) < 5e-4, `${r}:${c} ${k}`);
        }
      }
    }
    return out;
  };
  const build = (list: ReturnType<typeof fx>[]) => {
    const s = emptySheetMods();
    for (const { row, col, m } of list) {
      setScopeMods(
        s,
        "cell",
        row,
        col,
        normalizeMods({ ...defaultMods(), ...m }),
      );
    }
    return s;
  };
  const every = (m: Partial<ReturnType<typeof defaultMods>>) =>
    Array.from({ length: 12 }, (_, i) => fx(Math.floor(i / 4), i % 4, m));

  // Every cell shifted by 1: the sheet is.
  let out = check(build(every({ offsetX: 1 })));
  assertEquals(modsToFile(out.sheet), { offset_x: 1 });
  assertEquals([Object.keys(out.rows).length, Object.keys(out.cells).length], [
    0,
    0,
  ]);

  // Every cell scaled 0.9 and flipped: the sheet is.
  out = check(build(every({ scale: 0.9, flipH: true, mirror: 1 })));
  assertEquals(modsToFile(out.sheet), {
    scale: 0.9,
    flip_h: true,
    mirror: "left",
  });
  assertEquals(Object.keys(out.cells).length, 0);

  // A pattern by column (as perso-anime): the sheet takes the median, the cells the rest.
  out = check(
    build(
      [0, 1, 2].flatMap((r) =>
        [-23, -25, -31, -25].map((y, c) => fx(r, c, { offsetY: y }))
      ),
    ),
  );
  assertEquals(out.sheet.offsetY, -25);
  assertEquals(Object.keys(out.rows).length, 0);
  assertEquals(
    Object.fromEntries(
      Object.entries(out.cells).map(([k, m]) => [k, m.offsetY]),
    ),
    {
      "0:0": 2,
      "0:2": -6,
      "1:0": 2,
      "1:2": -6,
      "2:0": 2,
      "2:2": -6,
    },
  );

  // One row moved, one odd cell: the row gets its shift, the odd cell keeps its own, the others nothing.
  const s = build([
    ...[0, 1, 2, 3].map((c) => fx(1, c, { offsetX: 4, scale: 1.1 })),
    fx(2, 3, { offsetY: 7 }),
  ]);
  s.sheet = normalizeMods({ offsetY: 2 });
  out = check(s);
  assertEquals(modsToFile(out.sheet), { offset_y: 2 });
  assertEquals(modsToFile(out.rows["1"]), { offset_x: 4, scale: 1.1 });
  assertEquals(Object.keys(out.cells), ["2:3"]);
  assertEquals(modsToFile(out.cells["2:3"]), { offset_y: 7 });

  // Mixed scales under a scaled sheet: a cell keeps the ratio, at 4 decimals.
  out = check(
    build([
      fx(0, 0, { scale: 0.95 }),
      fx(0, 1, { scale: 0.95 }),
      fx(0, 2, { scale: 0.9 }),
      fx(1, 0, { scale: 0.95 }),
    ]),
  );
  assert(Object.keys(out.cells).length <= 4);

  // An emptied cell counts for nothing and loses its modifiers.
  const e = build(every({ offsetX: 3 }));
  emptyCell(e, { row: 0, col: 0 });
  setScopeMods(e, "cell", 0, 0, normalizeMods({ offsetX: 50 }));
  e.layers["0:0"] = [];
  out = check(e);
  assertEquals([out.sheet.offsetX, Object.keys(out.cells).length], [3, 0]);
});
