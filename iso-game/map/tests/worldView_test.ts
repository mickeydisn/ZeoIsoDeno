// The world view handlers with a fake context: a real map and actions, a
// fake save queue and no worker. Run: deno test -A iso-game/map/tests/worldView_test.ts
import { assert, assertEquals } from "jsr:@std/assert";
import { createMapModel } from "@iso-game/runtime/mapModel.ts";
import { World } from "@iso-game/world/world.ts";
import { WorldViewState } from "@iso-game/features/worldView/worldView.state.ts";
import { worldViewHandlers } from "@iso-game/features/worldView/worldView.handlers.ts";
import type { Chunk } from "@iso-engine/map/chunk.ts";
import type { BuildingActions } from "@iso-game/generators/building/buildingActions.ts";

function setup() {
  const model = createMapModel(() => ({
    world: new World(),
    buildActions: {} as BuildingActions,
  }));
  const dirty = new Set<Chunk>();
  const reset = new Set<Chunk>();
  model.map.onChange((t) => {
    const c = model.map.getExistingChunk(t.cx, t.cy);
    if (c) dirty.add(c);
  });
  const events: { name: string; payload: any }[] = [];
  const view = new WorldViewState();
  const ctx = {
    services: {
      ...model,
      sync: {
        autoSync: false,
        pendingCount: () => dirty.size + reset.size,
        markChunkReset: (c: Chunk) => reset.add(c),
      },
    },
    tools: { state: () => view },
    emit: (name: string, payload: unknown) => events.push({ name, payload }),
  };
  const call = (action: string, data: Record<string, unknown>) => {
    // deno-lint-ignore no-explicit-any
    const h = worldViewHandlers.find((x: any) => x._action === action)!;
    // deno-lint-ignore no-explicit-any
    return (h as any)({ action, ...data }, ctx);
  };
  const last = (name: string) => events.filter((e) => e.name === name).pop()!.payload;
  return { model, call, last, events, reset, dirty };
}

Deno.test("viewRegion packs the region; viewSelect gives the cell", () => {
  const { call, last } = setup();
  call("viewRegion", { x0: 0, y0: 0, x1: 9, y1: 4 });
  const r = last("regionTiles");
  assertEquals([r.region.w, r.region.h], [10, 5]);
  assertEquals(r.region.height.length, 50);
  call("viewSelect", { x: 3, y: 2 });
  const c = last("cellDetail");
  assertEquals([c.x, c.y], [3, 2]);
  assertEquals(c.changed, false);
  assertEquals(c.tile.x, 3);
});

Deno.test("editTile changes the tile through the actions, saves it and re-sends the cell and region", () => {
  const { call, last, dirty, model } = setup();
  call("viewRegion", { x0: 0, y0: 0, x1: 7, y1: 7 });
  call("editTile", { x: 2, y: 2, color: [10, 20, 30], z: 12, block: true });
  const t = model.map.getTile(2, 2);
  assertEquals(t.lvl, 12);
  assertEquals(t.color.slice(0, 3), [10, 20, 30]);
  assert(dirty.size > 0);
  const c = last("cellDetail");
  assertEquals(c.changed, true);
  assertEquals(c.tile.isBlock, true);
  const r = last("regionTiles").region;
  assertEquals(r.flags[2 * r.w + 2] & 8, 8); // changed flag
  assert(last("syncStatus").pending > 0);
});

Deno.test("resetTiles brings the tiles back to the generated ones and marks the chunk as reset", () => {
  const { call, last, reset, model } = setup();
  const fresh = model.map.getTile(5, 5);
  const lvl = fresh.lvl, color = [...fresh.color];
  call("editTile", { x: 5, y: 5, color: [1, 2, 3], z: lvl + 5, items: [{ t: "Asset", key: "k", lvl: 0 }] });
  assertEquals(last("cellDetail").changed, true);
  call("resetTiles", { x: 5, y: 5, size: 1 });
  const t = model.map.getTile(5, 5);
  assertEquals(t.lvl, lvl);
  assertEquals(t.color, color);
  assertEquals(last("cellDetail").changed, false);
  assertEquals(reset.size, 1); // the chunk replaces its saved rows
});
