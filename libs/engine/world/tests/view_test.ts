/**
 * The helpers of the top-down world view: area clamp, packing, the "changed"
 * rule and the reset (a reset tile equals the generated one).
 *
 *   deno test -A libs/engine/world/tests/view_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { MapStore } from "../../map/store.ts";
import { GeneratorSource } from "../../generator/map/source.ts";
import {
  clampRegion,
  isTileChanged,
  packedIndex,
  packRegion,
  REGION_MAX,
  resetTile,
  TILE_FLAG,
  tileFlags,
  type TileSample,
  unpackTile,
} from "../view.ts";

Deno.test("clampRegion: orders the corners and cuts the far side", () => {
  assertEquals(clampRegion({ x0: 5, y0: 2, x1: 1, y1: 4 }), {
    x0: 1,
    y0: 2,
    w: 5,
    h: 3,
  });
  const big = clampRegion({ x0: 0, y0: 0, x1: 5000, y1: 10 });
  assertEquals(big.w, REGION_MAX);
  assertEquals(big.h, 11);
  assertEquals(clampRegion({ x0: NaN, y0: 1.9, x1: NaN, y1: 1.2 }), {
    x0: 0,
    y0: 1,
    w: 1,
    h: 1,
  });
});

const sample = (x: number, y: number): TileSample => ({
  lvl: x + y / 10,
  color: [x, y, 7, 255],
  isBlock: x === 1,
  isFrise: false,
  water: y === 1,
  itemCount: x * 100,
  buildingId: x === 2 ? 9 : 0,
  changed: x === 0 && y === 0,
});

Deno.test("packRegion: one value per tile, read back the same", () => {
  const region = { x0: -1, y0: 0, w: 4, h: 2 };
  const p = packRegion(region, sample);
  assertEquals(p.height.length, 8);
  assertEquals(p.rgb.length, 24);
  assertEquals(packedIndex(p, -1, 0), 0);
  assertEquals(packedIndex(p, 2, 1), 7);
  assertEquals(packedIndex(p, 3, 0), -1);
  assertEquals(packedIndex(p, 0, 2), -1);
  const t = unpackTile(p, 2, 1)!;
  assertEquals(t.lvl, Math.fround(2.1));
  assertEquals(Array.from(t.color).slice(0, 3), [2, 1, 7]);
  assertEquals(t.buildingId, 9);
  assertEquals(t.water, true);
  assertEquals(t.itemCount, 200);
  assertEquals(unpackTile(p, 0, 0)!.changed, true);
  assertEquals(unpackTile(p, 1, 0)!.isBlock, true);
  assertEquals(unpackTile(p, 9, 9), null);
});

Deno.test("packRegion: item count is capped at 255; flags bits", () => {
  const p = packRegion({ x0: 0, y0: 0, w: 1, h: 1 }, () => ({
    ...sample(0, 0),
    itemCount: 9999,
  }));
  assertEquals(p.items[0], 255);
  assertEquals(
    tileFlags({ ...sample(0, 0), isBlock: true, isFrise: true, water: true }),
    TILE_FLAG.block | TILE_FLAG.frise | TILE_FLAG.water | TILE_FLAG.changed,
  );
});

Deno.test("reset: an edited tile equals the generated one and is no longer changed", () => {
  const store = new MapStore(new GeneratorSource());
  const tile = store.getTile(5, 7);
  const original = {
    lvl: tile.lvl,
    color: [...tile.color],
    items: JSON.stringify(tile.items),
  };

  tile.lvl = tile.lvl + 4;
  tile.color = [1, 2, 3, 255];
  tile.isBlock = true;
  tile.items = [{ t: "Asset", key: "x", lvl: 0 }];
  tile.itemsBox = {
    id: "b",
    title: "t",
    type: "text",
    content: {},
    createdAt: 1,
  };
  assert(isTileChanged(tile));

  resetTile(tile);
  assertEquals(tile.lvl, original.lvl);
  assertEquals(tile.color, original.color);
  assertEquals(JSON.stringify(tile.items), original.items);
  assertEquals(tile.isBlock, false);
  assertEquals(tile.itemsBox, null);
  assertEquals(tile.toDeltaJson()?.itemsBox, undefined);
  // Same as a tile of a chunk nobody touched.
  const fresh = new MapStore(new GeneratorSource()).getTile(5, 7);
  assertEquals(tile.lvl, fresh.lvl);
  assertEquals(tile.color, fresh.color);
  assertEquals(isTileChanged(tile), isTileChanged(fresh));
});

Deno.test("reset: a frise tile can be reset too", () => {
  const store = new MapStore(new GeneratorSource());
  const tile = store.getTile(3, 3);
  const lvl = tile.lvl;
  tile.lvl = lvl + 2;
  tile.isFrise = true;
  tile.lvl = lvl + 9; // ignored: frise locks the level
  resetTile(tile);
  assertEquals(tile.isFrise, false);
  assertEquals(tile.lvl, lvl);
});

Deno.test("changed rule: a fresh tile is not changed; a colour edit is", () => {
  const store = new MapStore(new GeneratorSource());
  const tile = store.getTile(40, 40);
  assertEquals(isTileChanged(tile), false);
  tile.color = [9, 9, 9, 255];
  assertEquals(isTileChanged(tile), true);
});
