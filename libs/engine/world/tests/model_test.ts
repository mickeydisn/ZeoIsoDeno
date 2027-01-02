/**
 * Saved tile data, and the engine's top-down view settings.
 *
 *   deno test -A @iso-engine/world/tests
 */
import { assertEquals } from "@std/assert";
import { deltaData } from "../model.ts";
import {
  DEFAULT_FILTERS,
  nextPixel,
  PIXEL_STEPS,
  readFilters,
} from "../../generator/map/viewer/view.ts";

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
