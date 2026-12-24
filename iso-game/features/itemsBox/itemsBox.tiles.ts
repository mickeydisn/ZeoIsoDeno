// The one place that puts an ItemsBox on a tile or takes it away.
// These changes do not go through an action, so nothing adds the tile to
// `listTilesUpdated`: each function marks the chunk dirty itself, or the
// change is not saved (Review §3.2 rule 3).
import type { ItemsBox } from "@iso-game/protocol/types.ts";
import type { Chunk } from "@iso-engine/map/chunk.ts";
import type { GameServices } from "@iso-game/runtime/services.ts";

/** What these helpers need: `ctx.services` fits. */
type TileServices = Pick<GameServices, "map" | "saver">;

/** The ItemsBox on a tile, if any. */
export function itemsBoxAt(
  s: TileServices,
  x: number,
  y: number,
): ItemsBox | null {
  return s.map.getTile(x, y).itemsBox;
}

/** Put `box` on a tile (`null` takes it away) and save the chunk. */
export function setItemsBoxAt(
  s: TileServices,
  x: number,
  y: number,
  box: ItemsBox | null,
): void {
  const tile = s.map.getTile(x, y);
  tile.itemsBox = box;
  if (box === null) tile.itemsBoxRemoved = true;
  const chunk = tile.getChunk;
  if (chunk) {
    s.saver.markChunkDirty(chunk);
  }
}

/** The box with this id, on any loaded tile. */
export function findItemsBox(s: TileServices, id: string): ItemsBox | null {
  for (const row of s.map.chunkIndex.values()) {
    for (const chunk of row.values()) {
      for (const line of chunk.matrix) {
        for (const tile of line) if (tile.itemsBox?.id === id) return tile.itemsBox;
      }
    }
  }
  return null;
}

/** Replace every loaded copy of `box` (same id) and save their chunks. */
export function replaceItemsBox(s: TileServices, box: ItemsBox): void {
  const fm = s.map;
  const dirtyChunks = new Set<Chunk>();

  for (const [_cx, row] of fm.chunkIndex) {
    for (const [_cy, chunk] of row) {
      for (let i = 0; i < chunk.size; i++) {
        for (let j = 0; j < chunk.size; j++) {
          const tile = chunk.matrix[i][j];
          if (tile.itemsBox && tile.itemsBox.id === box.id) {
            tile.itemsBox = box;
            dirtyChunks.add(chunk);
          }
        }
      }
    }
  }

  dirtyChunks.forEach((chunk) => {
    s.saver.markChunkDirty(chunk);
  });
}
