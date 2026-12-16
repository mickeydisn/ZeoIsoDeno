import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import {
  gameAction,
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";
import { FactoryMap } from "@iso-game/map/factory/factoryMap.ts";
import { ItemsBox, createItemsBox } from "@iso-game/map/object/itemsBox.ts";
import { mapSyncManager } from "@iso-game/map/persistence/db/mapSyncManager.ts";

// -------------------------------------
// createItemsBox — creates a new ItemsBox and stores it in tool state
// -------------------------------------

export interface EventCreateItemsBox extends TBaseMessage<"createItemsBox"> {
  title: string;
  text: string;
}
export const createItemsBoxHandler: TGameHandlerAction<EventCreateItemsBox> =
  gameAction<EventCreateItemsBox>(
    "createItemsBox",
    (data: EventCreateItemsBox, _ctx: TGameHandlerContext) => {
      const box = createItemsBox(data.title, data.text);
      _ctx.toolState.itemsBoxStates.setSelectedItemsBox(box);
      _ctx.handler.send({
        action: "itemsBoxCreated",
        box,
      });
    },
  );

// -------------------------------------
// selectItemsBox — sets the currently selected ItemsBox for placement
// -------------------------------------

export interface EventSelectItemsBox extends TBaseMessage<"selectItemsBox"> {
  box: ItemsBox;
}
export const selectItemsBox: TGameHandlerAction<EventSelectItemsBox> =
  gameAction<EventSelectItemsBox>(
    "selectItemsBox",
    (data: EventSelectItemsBox, _ctx: TGameHandlerContext) => {
      _ctx.toolState.itemsBoxStates.setSelectedItemsBox(data.box);
    },
  );

// -------------------------------------
// placeItemsBox — places the selected ItemsBox on a tile
// -------------------------------------

export interface EventPlaceItemsBox extends TBaseMessage<"placeItemsBox"> {
  x: number;
  y: number;
}
export const placeItemsBox: TGameHandlerAction<EventPlaceItemsBox> = gameAction<
  EventPlaceItemsBox
>("placeItemsBox", (data: EventPlaceItemsBox, _ctx: TGameHandlerContext) => {
  const box = _ctx.toolState.itemsBoxStates.getSelectedItemsBox();
  if (!box) return;

  const tile = FactoryMap.getInstance().getTile(data.x, data.y);
  tile.itemsBox = box;
  const chunk = tile.getChuck;
  if (chunk) {
    mapSyncManager.markChunkDirty(chunk);
  }
});

// -------------------------------------
// getItemsBoxAtTile — returns the ItemsBox for a tile
// -------------------------------------

export interface EventGetItemsBoxAtTile
  extends TBaseMessage<"getItemsBoxAtTile"> {
  x: number;
  y: number;
}
export const getItemsBoxAtTile: TGameHandlerAction<EventGetItemsBoxAtTile> =
  gameAction<EventGetItemsBoxAtTile>(
    "getItemsBoxAtTile",
    (data: EventGetItemsBoxAtTile, _ctx: TGameHandlerContext) => {
      const tile = FactoryMap.getInstance().getTile(data.x, data.y);
      return { box: tile.itemsBox ?? null };
    },
  );

// -------------------------------------
// updateItemsBox — updates an existing ItemsBox
// -------------------------------------

export interface EventUpdateItemsBox extends TBaseMessage<"updateItemsBox"> {
  box: ItemsBox;
}
export const updateItemsBox: TGameHandlerAction<EventUpdateItemsBox> = gameAction<
  EventUpdateItemsBox
>("updateItemsBox", (data: EventUpdateItemsBox, _ctx: TGameHandlerContext) => {
  _ctx.toolState.itemsBoxStates.setSelectedItemsBox(data.box);

  // Update all tiles that reference this ItemsBox ID
  const fm = FactoryMap.getInstance();
  const dirtyChunks = new Set<any>();

  for (const [cx, row] of fm.chunkIndex) {
    for (const [cy, chunk] of row) {
      for (let i = 0; i < chunk.size; i++) {
        for (let j = 0; j < chunk.size; j++) {
          const tile = chunk.matrix[i][j];
          if (tile.itemsBox && tile.itemsBox.id === data.box.id) {
            tile.itemsBox = data.box;
            dirtyChunks.add(chunk);
          }
        }
      }
    }
  }

  // Mark affected chunks dirty for persistence
  dirtyChunks.forEach((chunk) => {
    mapSyncManager.markChunkDirty(chunk);
  });

  _ctx.handler.send({
    action: "itemsBoxUpdated",
    box: data.box,
  });
});

// -------------------------------------
// removeItemsBoxFromTile — removes the ItemsBox from a tile
// -------------------------------------

export interface EventRemoveItemsBoxFromTile
  extends TBaseMessage<"removeItemsBoxFromTile"> {
  x: number;
  y: number;
}
export const removeItemsBoxFromTile: TGameHandlerAction<
  EventRemoveItemsBoxFromTile
> = gameAction<EventRemoveItemsBoxFromTile>(
  "removeItemsBoxFromTile",
  (data: EventRemoveItemsBoxFromTile, _ctx: TGameHandlerContext) => {
    const tile = FactoryMap.getInstance().getTile(data.x, data.y);
    tile.itemsBox = undefined;
    const chunk = tile.getChuck;
    if (chunk) {
      mapSyncManager.markChunkDirty(chunk);
    }
  },
);

// -------------------------------------
// setSelectingTile — toggles "pick from map" mode
// -------------------------------------

export interface EventSetSelectingTile extends TBaseMessage<"setSelectingTile"> {
  value: boolean;
}
export const setSelectingTile: TGameHandlerAction<EventSetSelectingTile> =
  gameAction<EventSetSelectingTile>(
    "setSelectingTile",
    (data: EventSetSelectingTile, _ctx: TGameHandlerContext) => {
      _ctx.toolState.itemsBoxStates.setSelectingTile(data.value);
    },
  );

// -------------------------------------
// itemsBoxOverlayClick — clicked on an ItemsBox overlay; send the box to the screen to open the editor
// -------------------------------------

export interface EventItemsBoxOverlayClick
  extends TBaseMessage<"itemsBoxOverlayClick"> {
  x: number;
  y: number;
}
export const itemsBoxOverlayClick: TGameHandlerAction<EventItemsBoxOverlayClick> =
  gameAction<EventItemsBoxOverlayClick>(
    "itemsBoxOverlayClick",
    (data: EventItemsBoxOverlayClick, _ctx: TGameHandlerContext) => {
      const tile = FactoryMap.getInstance().getTile(data.x, data.y);
      if (tile.itemsBox) {
        _ctx.toolState.itemsBoxStates.setSelectedItemsBox(tile.itemsBox);
        _ctx.handler.send({
          action: "itemsBoxOverlayOpen",
          box: tile.itemsBox,
        });
      }
    },
  );

// -------------------------------------
// clearItemsBoxAtTile — clears the ItemsBox from a tile
// -------------------------------------

export interface EventClearItemsBoxAtTile
  extends TBaseMessage<"clearItemsBoxAtTile"> {
  x: number;
  y: number;
}
export const clearItemsBoxAtTile: TGameHandlerAction<EventClearItemsBoxAtTile> =
  gameAction<EventClearItemsBoxAtTile>(
    "clearItemsBoxAtTile",
    (data: EventClearItemsBoxAtTile, _ctx: TGameHandlerContext) => {
      // Use provided coords, or fall back to the last clicked tile
      const x = data.x ?? _ctx.toolState.tileSelectStates.current.x;
      const y = data.y ?? _ctx.toolState.tileSelectStates.current.y;
      const tile = FactoryMap.getInstance().getTile(x, y);
      if (tile.itemsBox) {
        tile.itemsBox = undefined;
        const chunk = tile.getChuck;
        if (chunk) {
          mapSyncManager.markChunkDirty(chunk);
        }
        _ctx.handler.send({
          action: "itemsBoxCleared",
        });
      }
    },
  );
