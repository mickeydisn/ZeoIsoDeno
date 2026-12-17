/**
 * Saved worlds model: meta rows, saved tile data, chunk ranges.
 *
 *   deno test -A @iso-engine/world/tests
 */
import { assert, assertEquals } from "@std/assert";
import {
  chunkOf,
  chunkSpan,
  chunkTotals,
  compareWorlds,
  customItemKeys,
  deltaData,
  deltaSummary,
  isValidWorldName,
  metaFromRows,
  metaToRows,
  savedBounds,
  WORLD_DEFAULT,
} from "../model.ts";
import {
  DEFAULT_FILTERS,
  nextPixel,
  PIXEL_STEPS,
  readFilters,
} from "../../generator/map/view.ts";

Deno.test("names: file-safe, default first", () => {
  assert(isValidWorldName("my_world-2"));
  assert(!isValidWorldName("../x"));
  assert(!isValidWorldName(""));
  assertEquals(["b", "a", WORLD_DEFAULT].sort(compareWorlds), [
    WORLD_DEFAULT,
    "a",
    "b",
  ]);
});

Deno.test("meta: rows round trip; no rows = the default config, read live", () => {
  assertEquals(metaFromRows({}), {
    mapConfig: WORLD_DEFAULT,
    mapFiles: null,
    description: "",
    createdAt: "",
  });
  const meta = {
    mapConfig: "islands",
    mapFiles: { world: "{}", noise: "{}" },
    description: "test",
    createdAt: "2026-12-14T00:00:00.000Z",
  };
  assertEquals(metaFromRows(metaToRows(meta)), meta);
  // A broken copy is dropped, not thrown.
  assertEquals(metaFromRows({ mapConfig: "x", mapFiles: "{" }).mapFiles, null);
});

Deno.test("deltaData: both shapes of Tile.applyDelta, null when empty", () => {
  assertEquals(deltaData(null), null);
  assertEquals(deltaData({}), null);
  assertEquals(deltaData({ x: 1, y: 2 }), null);
  assertEquals(deltaData({ x: 1, y: 2, lvl: 4, color: [1, 2, 3] }), {
    lvl: 4,
    color: [1, 2, 3],
  });
  assertEquals(deltaData({ data: { isBlock: true, items: [] } }), {
    isBlock: true,
    items: [],
  });
  // A Uint8Array saved by JSON.stringify: { "0": r, "1": g, ... }.
  assertEquals(deltaData({ color: { 0: 9, 1: 8, 2: 7, 3: 255 } }), {
    color: [9, 8, 7, 255],
  });
  assertEquals(deltaSummary(null), "saved, no data");
  assertEquals(
    deltaSummary({ lvl: 3, color: [1, 2, 3, 255], items: [{}] }),
    "lvl 3 · colour 1,2,3 · 1 item",
  );
});

Deno.test("customItemKeys: saved items other than the generated one", () => {
  assertEquals(customItemKeys(null, "tree"), []);
  assertEquals(customItemKeys({ items: [] }, "tree"), []);
  assertEquals(
    customItemKeys({ items: [{ t: "Svg", key: "tree", lvl: 0 }] }, "tree"),
    [],
  );
  assertEquals(
    customItemKeys({
      items: [{ t: "Svg", key: "tree", lvl: 0 }, {
        t: "Svg",
        key: "lamp",
        lvl: 0,
      }],
    }, "tree"),
    ["lamp"],
  );
  assertEquals(customItemKeys({ items: [{ key: "tree" }, null, 3] }, null), [
    "tree",
  ]);
});

Deno.test("chunks: index, span, bounds, totals", () => {
  assertEquals(chunkOf(-1, 32), -1);
  assertEquals(chunkOf(31, 32), 0);
  assertEquals(chunkSpan(-128, 0, 32), [-4, -1]);
  assertEquals(chunkSpan(0, 128, 32), [0, 3]);
  const chunks = [{ cx: -11, cy: -3, tiles: 1024, withData: 0 }, {
    cx: 11,
    cy: 4,
    tiles: 10,
    withData: 2,
  }];
  assertEquals(savedBounds(chunks, 32), {
    x0: -352,
    y0: -96,
    x1: 384,
    y1: 160,
  });
  assertEquals(savedBounds([], 32), null);
  assertEquals(chunkTotals(chunks), { chunks: 2, tiles: 1034, withData: 2 });
});

Deno.test("view: wheel steps go through PIXEL_STEPS", () => {
  assertEquals(nextPixel(1, 1), 2);
  assertEquals(nextPixel(1, -1), -2);
  assertEquals(nextPixel(PIXEL_STEPS[0], -1), PIXEL_STEPS[0]);
  assertEquals(nextPixel(5, 1), 6); // between 4 and 6: the nearest on that side
});

Deno.test("view: filters read from old or bad prefs", () => {
  assertEquals(readFilters(undefined), DEFAULT_FILTERS);
  // The World's older overlays: known keys kept, its own (saved, frise) dropped.
  const f = readFilters({
    shade: false,
    saved: true,
    contour: true,
    contourStep: 5,
    steepDiff: 0,
  });
  assertEquals(f, {
    ...DEFAULT_FILTERS,
    shade: false,
    contour: true,
    contourStep: 5,
  });
  assertEquals(readFilters({ grid: "yes", contourStep: 2.5 }).grid, true);
  assertEquals(
    readFilters({ contourStep: 2.5 }).contourStep,
    DEFAULT_FILTERS.contourStep,
  );
});
