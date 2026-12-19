import { assert, assertEquals, assertNotStrictEquals } from "@std/assert";
import {
  addAsset,
  addVariant,
  applyDrawings,
  buildingColours,
  copyDrawing,
  coverage,
  drawingOf,
  duplicateVariant,
  editTileDrawing,
  keepDrawings,
  moveAsset,
  moveVariant,
  removeAsset,
  removeVariant,
  replaceColour,
  setAsset,
  setTileDrawing,
  setVariant,
  tileByName,
  tilesOf,
  type TileDrawing,
  variantShares,
} from "../assets/model.ts";
import { formatBuildingConfig } from "../config/format.ts";
import { applySufix, formatSufix, parseSufix, SUFIX_NEUTRAL, sufixFilter } from "../../../asset/sufix.ts";
import type { BuildingConfig } from "../types.ts";

const dir = new URL("../../../../../iso-config/generator-building/", import.meta.url);
const names = [...Deno.readDirSync(dir)].filter((e) => e.isFile && e.name.endsWith(".json")).map((e) => e.name.slice(0, -5));
/** Old building configs kept for the tests (no longer in iso-config): house_a, manor_a, … */
const fixtures = new URL("./fixtures/", import.meta.url);
const fileOf = (name: string) => {
  const own = new URL(`${name}.json`, fixtures);
  try {
    Deno.statSync(own);
    return own;
  } catch {
    return new URL(`${name}.json`, dir);
  }
};
const text = (name: string) => Deno.readTextFileSync(fileOf(name));
const read = (name: string) => JSON.parse(text(name)) as BuildingConfig;

Deno.test("round trip: every building, every tile set to its own drawing, same bytes", () => {
  for (const name of names) {
    let cfg = read(name);
    for (const t of tilesOf(cfg)) cfg = setTileDrawing(cfg, t.name, drawingOf(t.tile));
    assertEquals(formatBuildingConfig(cfg), text(name), name);
  }
});

Deno.test("tilesOf / tileByName: start tiles first, with their list, index and layer", () => {
  const cfg = read("house_a");
  const tiles = tilesOf(cfg);
  assertEquals(tiles[0].list, "startTileOptions");
  assertEquals(tiles[0].layer, "start");
  assertEquals(tiles.length, cfg.startTileOptions.length + cfg.listFaceKey.length);
  const t24 = tileByName(cfg, "T24")!;
  assertEquals([t24.list, t24.layer], ["listFaceKey", "WH"]);
  assertEquals(tileByName(cfg, "nope"), undefined);
});

Deno.test("setTileDrawing changes only the drawing of one tile, and not its input", () => {
  const cfg = read("house_a");
  const before = JSON.stringify(cfg);
  const d: TileDrawing = { variants: [{ weight: 2, assets: [{ key: "x" }] }], pick: "building", rgb: [1, 2, 3] };
  const out = setTileDrawing(cfg, "T24", d);
  assertEquals(JSON.stringify(cfg), before);
  const t = tileByName(out, "T24")!.tile;
  assertEquals([t.variants, t.pick, t.rgb, t.empty], [d.variants, "building", [1, 2, 3], undefined]);
  assertEquals(t.face, tileByName(cfg, "T24")!.tile.face);
  assertEquals(out.phases, cfg.phases);
  assertEquals(out.listFaceKey.filter((x) => x.name !== "T24"), cfg.listFaceKey.filter((x) => x.name !== "T24"));
  assertEquals(setTileDrawing(cfg, "nope", d), cfg);
});

Deno.test("applyDrawings / keepDrawings: each app keeps the other's fields", () => {
  const stored = read("house_a");
  // The asset editor sends changed faces and a new drawing: only the drawing is taken.
  const sent = structuredClone(stored);
  sent.listFaceKey[23].face = ["A", "B", "C", "D"];
  sent.phases = [];
  sent.listFaceKey[23].variants = [{ weight: 5, assets: [] }];
  const saved = applyDrawings(stored, sent);
  assertEquals(saved.phases, stored.phases);
  assertEquals(saved.listFaceKey[23].face, stored.listFaceKey[23].face);
  assertEquals(saved.listFaceKey[23].variants, [{ weight: 5, assets: [] }]);
  // The layout editor sends an old drawing: the stored one is kept.
  const layout = structuredClone(stored);
  layout.listFaceKey[23].variants = [];
  layout.listFaceKey[23].weight = 7;
  const kept = keepDrawings(layout, stored);
  assertEquals(kept.listFaceKey[23].variants, stored.listFaceKey[23].variants);
  assertEquals(kept.listFaceKey[23].weight, 7);
});

Deno.test("variant edits", () => {
  let d: TileDrawing = { variants: [{ weight: 3, name: "plain", assets: [{ key: "wall", h: 1 }] }] };
  d = addVariant(d);
  assertEquals(d.variants[1], { weight: 1, assets: [] });
  d = addVariant(d, 0);
  assertEquals(d.variants[2], { weight: 3, name: "plain copy", assets: [{ key: "wall", h: 1 }] });
  assertNotStrictEquals(d.variants[2].assets, d.variants[0].assets);
  d = duplicateVariant(d, 0);
  assertEquals(d.variants.map((v) => v.name), ["plain", "plain copy", undefined, "plain copy"]);
  d = removeVariant(d, 1);
  d = moveVariant(d, 2, 0);
  assertEquals(d.variants.map((v) => v.weight), [3, 3, 1]);
  d = setVariant(d, 2, { weight: -4 });
  assertEquals(d.variants[2].weight, 0);
  d = setVariant(d, 0, { name: "" });
  assert(!("name" in d.variants[0]));
  assertEquals(variantShares(d.variants), [0.5, 0.5, 0]);
  assertEquals(variantShares([{ weight: 0, assets: [] }]), [0]);
});

Deno.test("stack edits", () => {
  let d: TileDrawing = { variants: [{ weight: 1, assets: [{ key: "wall", h: 1 }] }] };
  d = addAsset(d, 0, { key: "roof" });
  assertEquals(d.variants[0].assets[1], { key: "roof", keyR: 0, h: 2 });
  d = setAsset(d, 0, 1, { keyR: 5, sufix: "#H4", off: { x: 0, y: 0 } });
  assertEquals(d.variants[0].assets[1], { key: "roof", keyR: 1, h: 2, sufix: "#H4" });
  d = setAsset(d, 0, 1, { sufix: undefined, off: { x: 3, y: 0 } });
  assertEquals(d.variants[0].assets[1], { key: "roof", keyR: 1, h: 2, off: { x: 3, y: 0 } });
  d = moveAsset(d, 0, 1, 0);
  assertEquals(d.variants[0].assets.map((a) => a.key), ["roof", "wall"]);
  d = removeAsset(d, 0, 0);
  assertEquals(d.variants[0].assets.map((a) => a.key), ["wall"]);
  assertEquals(addAsset({ variants: [{ weight: 1, assets: [] }] }, 0).variants[0].assets[0].h, 1);
});

Deno.test("copyDrawing: variants and pick, the target's ground stays", () => {
  const from: TileDrawing = { variants: [{ weight: 1, assets: [{ key: "a" }] }], pick: "building", rgb: [1, 1, 1] };
  const to: TileDrawing = { variants: [], rgb: [9, 9, 9], empty: true };
  const out = copyDrawing(from, to);
  assertEquals(out, { variants: from.variants, pick: "building", rgb: [9, 9, 9], empty: true });
  assertNotStrictEquals(out.variants, from.variants);
});

Deno.test("coverage: all / some / none", () => {
  assertEquals(coverage(read("_preset-ground")).mark, "none");
  const house = coverage(read("house_a"));
  assert(house.drawn > 10 && house.mark !== "none", JSON.stringify(house));
  let cfg = read("house_a");
  for (const t of tilesOf(cfg)) {
    if (!t.tile.variants.length && !t.tile.empty) cfg = editTileDrawing(cfg, t.name, (d) => ({ ...d, empty: true }));
  }
  assertEquals(coverage(cfg).mark, "all");
});

Deno.test("building colours: list, use count, replace everywhere", () => {
  const cfg = read("house_a");
  const colours = buildingColours(cfg);
  const wall = colours.find((c) => c.sufix === "#H4_S20_C150_B115")!;
  assert(wall.count > 3 && wall.labels.includes("wallBlock"), JSON.stringify(wall));
  const { config, count } = replaceColour(cfg, wall.sufix, "#H200_S50_C100_B100");
  assertEquals(count, wall.count);
  assertEquals(buildingColours(config).find((c) => c.sufix === wall.sufix), undefined);
  assertEquals(buildingColours(config).find((c) => c.sufix === "#H200_S50_C100_B100")!.count, wall.count);
  const none = replaceColour(cfg, "#nothing", "#H1");
  assertEquals(none.count, 0);
});

Deno.test("sufix: parse / format, unknown text kept, the game's reading", () => {
  assertEquals(parseSufix("#H4_S20_C150_B115"), { hue: 4, saturation: 20, contrast: 150, brightness: 115 });
  assertEquals(formatSufix(parseSufix("#H4_S20_C150_B115")!), "#H4_S20_C150_B115");
  assertEquals(parseSufix("H10"), { hue: 10, saturation: 19, contrast: 100, brightness: 100 });
  assertEquals(parseSufix(""), SUFIX_NEUTRAL);
  assertEquals(formatSufix(SUFIX_NEUTRAL), "");
  assertEquals(parseSufix("#weird stuff"), null);
  assertEquals(sufixFilter("H0_S1_C128_B64"), { hue: 0, saturation: 1, contrast: 128, brightness: 64 });
  // Every sufix of the building configs reads back to the same text.
  for (const name of names) {
    for (const c of buildingColours(read(name))) {
      if (c.sufix) assertEquals(formatSufix(parseSufix(c.sufix)!), c.sufix, `${name} ${c.sufix}`);
    }
  }
});

Deno.test("sufix: the game's colour transform, pixel by pixel", () => {
  const px = () => new Uint8ClampedArray([100, 100, 100, 255]);
  // B: around 0.5 (the game's "contrast" formula): 0.5 + 1.15 * 99.5 = 114.925.
  let p = px();
  assert(applySufix(p, "#S100_B115"));
  assertEquals([...p], [115, 115, 115, 255]);
  // C: towards white (the game's "brightness" formula): 100 * 1.5 - 127.5 = 22.5 -> 22 (canvas rounding).
  p = px();
  applySufix(p, "#S100_C150");
  assertEquals([...p], [22, 22, 22, 255]);
  // Hue on a grey: no change; nothing to do: false.
  p = px();
  assertEquals(applySufix(p, "#H0_S100_C100_B100"), false);
  assertEquals(applySufix(p, ""), false);
  // Saturation 19 by default: a red loses most of its colour.
  p = new Uint8ClampedArray([200, 40, 40, 255]);
  applySufix(p, "#H0");
  assert(p[0] - p[1] < 50, `${[...p]}`);
});
