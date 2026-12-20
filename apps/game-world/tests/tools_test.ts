/**
 * The toolbar's pure logic (web/tools.ts) and the Cell panel's helpers:
 * which messages a tool sends to the engine.
 *
 *   deno test -A apps/game-world/tests
 */
import { assertEquals } from "@std/assert";
import {
  brushArea,
  clampBrush,
  defaultToolState,
  hexToRgb,
  parseSeed,
  rgbToHex,
  stepBrush,
  toolClick,
  toolForKey,
  toolHint,
  toolProblem,
  toolSetup,
  TOOLS,
  type ToolState,
} from "../web/tools.ts";
import { cellHtml, parseLevel, withItem, withoutItem } from "../web/ui/cellPanel.ts";
import { pushedText, syncText } from "../web/ui/syncBar.ts";

const state = (over: Partial<ToolState>): ToolState => ({ ...defaultToolState(), ...over });

Deno.test("Select sends nothing, neither for the setup nor for a click", () => {
  const s = state({ tool: "select" });
  assertEquals(toolSetup(s), []);
  assertEquals(toolClick(s, 4, 5), []);
});

Deno.test("Place city: one placeCity message, with the seed when it is a number", () => {
  assertEquals(toolClick(state({ tool: "city", seed: "42" }), 3, -7), [
    { action: "placeCity", x: 3, y: -7, seed: 42 },
  ]);
  assertEquals(toolClick(state({ tool: "city", seed: "abc" }), 0, 0)[0].seed, undefined);
  assertEquals(parseSeed(" -12 "), -12);
  assertEquals(parseSeed("1.5"), undefined);
  assertEquals(parseSeed(""), undefined);
});

Deno.test("Reset to original: resetTiles with the brush as its size", () => {
  assertEquals(toolClick(state({ tool: "reset", brush: 3 }), 10, 20), [
    { action: "resetTiles", x: 10, y: 20, size: 3 },
  ]);
  // A brush that is not 1, 3 or 5 falls back to 1.
  assertEquals(toolClick(state({ tool: "reset", brush: 4 }), 0, 0)[0].size, 1);
  assertEquals(toolSetup(state({ tool: "reset" })), []);
});

Deno.test("Game tools: setActiveTool then the brush, each click is a toolClick", () => {
  assertEquals(toolSetup(state({ tool: "raise", brush: 5 })), [
    { action: "setActiveTool", toolId: "raise_terrain" },
    { action: "setBrushSize", size: 5 },
  ]);
  assertEquals(toolSetup(state({ tool: "lower" }))[0].toolId, "lower_terrain");
  assertEquals(toolSetup(state({ tool: "flatten" }))[0].toolId, "flatten");
  assertEquals(toolClick(state({ tool: "raise" }), 1, 2), [{ action: "toolClick", x: 1, y: 2 }]);
});

Deno.test("Paint colour: the colour is sent between the tool and the brush", () => {
  assertEquals(toolSetup(state({ tool: "paint", color: "#0a141e", brush: 3 })), [
    { action: "setActiveTool", toolId: "paint_color" },
    { action: "setColor", r: 10, g: 20, b: 30 },
    { action: "setBrushSize", size: 3 },
  ]);
  assertEquals(hexToRgb("#ff8000"), [255, 128, 0]);
  assertEquals(hexToRgb("nope"), [255, 0, 0]);
  assertEquals(rgbToHex([255, 128, 0.4]), "#ff8000");
});

Deno.test("Place building: the config and size, then place_building (the game's menu path)", () => {
  const s = state({ tool: "building", building: "cottage", grow: 80 });
  assertEquals(toolSetup(s), [
    { action: "setBuildingConfig", configId: "cottage" },
    { action: "setBuildingParams", growLoop: 80 },
    { action: "setActiveTool", toolId: "place_building" },
  ]);
  assertEquals(toolClick(s, 6, 7), [{ action: "toolClick", x: 6, y: 7 }]);
});

Deno.test("Place building with nothing picked: a problem, no message", () => {
  const s = state({ tool: "building", building: "" });
  assertEquals(toolProblem(s), "Pick a building first");
  assertEquals(toolSetup(s), []);
  assertEquals(toolClick(s, 1, 1), []);
  assertEquals(toolHint(s), "Place building: Pick a building first");
});

Deno.test("Shortcuts: one letter per tool, all different", () => {
  const keys = TOOLS.map((t) => t.key);
  assertEquals(new Set(keys).size, keys.length);
  assertEquals(toolForKey("R"), "reset");
  assertEquals(toolForKey("v"), "select");
  assertEquals(toolForKey("x"), null);
  // The keys of the map and the world list stay free.
  for (const k of ["+", "-", "=", "[", "]"]) assertEquals(toolForKey(k), null);
});

Deno.test("Brush: 1, 3 or 5, stepped with [ and ] and kept at the ends", () => {
  assertEquals(clampBrush(2), 1);
  assertEquals(stepBrush(1, 1), 3);
  assertEquals(stepBrush(3, 1), 5);
  assertEquals(stepBrush(5, 1), 5);
  assertEquals(stepBrush(1, -1), 1);
  assertEquals(stepBrush(5, -1), 3);
});

Deno.test("brushArea is the square of the game's brush (centred, size 1 is the tile)", () => {
  assertEquals(brushArea(state({ tool: "raise", brush: 3 }), 10, 10), { x0: 9, y0: 9, x1: 11, y1: 11 });
  assertEquals(brushArea(state({ tool: "raise", brush: 1 }), 10, 10), { x0: 10, y0: 10, x1: 10, y1: 10 });
  // A tool without brush touches one tile whatever the brush setting.
  assertEquals(brushArea(state({ tool: "city", brush: 5 }), 10, 10), { x0: 10, y0: 10, x1: 10, y1: 10 });
});

Deno.test("Cell items: add on top, remove one, never change the originals", () => {
  const items = [{ t: "Svg", key: "tree", lvl: 0 }, { t: "Asset", key: "rock", lvl: 1 }];
  assertEquals(withoutItem(items, 0), [{ t: "Asset", key: "rock", lvl: 1 }]);
  assertEquals(withoutItem(items, 5).length, 2);
  assertEquals(withItem(items, "bush").at(-1), { t: "Asset", key: "bush", lvl: 0 });
  assertEquals(items.length, 2);
});

Deno.test("Cell level: a whole number or nothing", () => {
  assertEquals(parseLevel(" 12 "), 12);
  assertEquals(parseLevel("-3"), -3);
  assertEquals(parseLevel("1.5"), null);
  assertEquals(parseLevel(""), null);
});

Deno.test("Cell panel HTML: hints without a cell, escaped fields with one", () => {
  assertEquals(cellHtml(null, "starting").includes("Engine: starting"), true);
  assertEquals(cellHtml(null, "ready").includes("Click a tile"), true);
  const html = cellHtml({
    x: 3,
    y: 4,
    changed: true,
    building: { id: 1, config: "<b>", x: 0, y: 0, tiles: 4, bbox: { x0: 0, y0: 0, x1: 1, y1: 1 } },
    entities: [],
    tile: {
      x: 3,
      y: 4,
      currentLvl: 12,
      currentColor: [255, 128, 0],
      isBlock: true,
      isFrise: false,
      buildingTile: null,
      items: [{ t: "Svg", key: "tree", lvl: 0 }],
      genItems: [],
      entities: [],
      biome: "plain",
      fHydro: 0,
      fTemp: 0,
      peakType: "none",
      peakValue: 0,
      itemsBox: null,
    },
  }, "ready");
  assertEquals(html.includes('value="#ff8000"'), true);
  assertEquals(html.includes('value="12"'), true);
  assertEquals(html.includes("&lt;b&gt;"), true); // the building name is escaped
  assertEquals(html.includes("<b>"), false);
  assertEquals(html.includes('data-f="block" checked'), true);
  assertEquals(html.includes('data-act="del-item" data-i="0"'), true);
});

Deno.test("Sync bar texts", () => {
  assertEquals(syncText(0), "All synced");
  assertEquals(syncText(1), "Local only · 1 chunk not synced");
  assertEquals(syncText(3), "Local only · 3 chunks not synced");
  assertEquals(pushedText(3, 0), "Pushed 3, failed 0");
});
