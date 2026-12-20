/**
 * Pure maths of the top-down view: visible tiles, region pixels, entity tracks.
 *
 *   deno test -A libs/engine/world/tests/topdown_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import {
  anyMoving,
  hillshade,
  paintRegion,
  regionCovers,
  trackAt,
  updateTracks,
  visibleTiles,
  withMargin,
} from "../topdown.ts";
import { packRegion, TILE_FLAG, type TileSample } from "../view.ts";

const sample = (over: Partial<TileSample> = {}): TileSample => ({
  lvl: 0,
  color: [100, 120, 140, 255],
  isBlock: false,
  isFrise: false,
  water: false,
  itemCount: 0,
  buildingId: 0,
  changed: false,
  ...over,
});

Deno.test("visibleTiles: corners to tiles, null when too wide", () => {
  assertEquals(visibleTiles(0.2, 0.2, 10, 5), { x0: 0, y0: 0, x1: 9, y1: 4 });
  assertEquals(visibleTiles(-3.5, 0, 0, 1), { x0: -4, y0: 0, x1: -1, y1: 0 });
  assertEquals(visibleTiles(0, 0, 300, 10), null);
});

Deno.test("withMargin: grows but stays within the max", () => {
  const r = { x0: 0, y0: 0, x1: 99, y1: 99 };
  assertEquals(withMargin(r, 16), { x0: -16, y0: -16, x1: 115, y1: 115 });
  const big = { x0: 0, y0: 0, x1: 249, y1: 249 };
  assertEquals(withMargin(big, 16), { x0: -3, y0: -3, x1: 252, y1: 252 });
});

Deno.test("regionCovers", () => {
  const p = packRegion({ x0: 10, y0: 10, w: 4, h: 4 }, () => sample());
  assert(regionCovers(p, { x0: 10, y0: 10, x1: 13, y1: 13 }));
  assert(!regionCovers(p, { x0: 9, y0: 10, x1: 13, y1: 13 }));
});

Deno.test("hillshade: flat is 1, a slope lights or darkens", () => {
  assertEquals(hillshade(5, 5, 5, 5), 1);
  assert(hillshade(0, 4, 0, 4) > 1);
  assert(hillshade(4, 0, 4, 0) < 1);
});

Deno.test("paintRegion: flat colour kept, water bluer, tints on", () => {
  const p = packRegion({ x0: 0, y0: 0, w: 3, h: 1 }, (x) =>
    sample({
      water: x === 1,
      buildingId: x === 2 ? 7 : 0,
      changed: x === 2,
    }));
  const plain = paintRegion(p, { buildings: false, changed: false });
  assertEquals([plain[0], plain[1], plain[2], plain[3]], [100, 120, 140, 255]);
  assert(plain[6] > plain[4], "water tile has more blue than red");
  assert((p.flags[2] & TILE_FLAG.changed) !== 0);
  const tinted = paintRegion(p, { buildings: true, changed: true });
  assert(tinted[8] > plain[8], "building tile gets warmer");
});

Deno.test("tracks: no jump on update, stop at the end", () => {
  let tracks = updateTracks(new Map(), [{ id: 1, x: 0, y: 0 }], 0, 200);
  assertEquals(trackAt(tracks.get(1)!, 0), { x: 0, y: 0 });
  tracks = updateTracks(tracks, [{ id: 1, x: 10, y: 0 }], 1000, 200);
  assertEquals(trackAt(tracks.get(1)!, 1100), { x: 5, y: 0 });
  assert(anyMoving(tracks.values(), 1100));
  assertEquals(trackAt(tracks.get(1)!, 5000), { x: 10, y: 0 });
  assert(!anyMoving(tracks.values(), 5000));
  // From the shown position (x = 5), not from the old target.
  tracks = updateTracks(tracks, [{ id: 1, x: 5, y: 4 }], 1100, 100);
  assertEquals(tracks.get(1)!.x0, 5);
  // A gone entity is dropped.
  assertEquals(updateTracks(tracks, [], 1200, 100).size, 0);
});
