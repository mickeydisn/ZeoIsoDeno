# ItemsBox Feature — Implementation Plan

## Overview
Replace the simple `itemsBox?: string` on `Tile` with a structured, persistable, and editable `ItemsBox` object. Users can create new ItemsBoxes, select existing ones on the map by clicking, edit them via a dialog, and save them to the map persistence.

---

## Phase 1 — Data Model & Persistence

### 1.1 Define `ItemsBox` types ✅
Created `IsoGame/map/object/itemsBox.ts` with:
```typescript
export type ItemsBoxType = "text";
export type ItemsBoxContent = {
  text?: string;
  [key: string]: unknown;
};
export type ItemsBox = {
  id: string;
  title: string;
  type: ItemsBoxType;
  content: ItemsBoxContent;
  createdAt: number;
  updatedAt: number;
};
```

### 1.2 Update `Tile` to use `ItemsBox` ✅
- Changed `itemsBox?: string` → `itemsBox?: ItemsBox`
- Removed random `Math.random() < .01` generation from constructor
- Added `itemsBox` to `toDeltaJson()`, `applyDelta()`, `checkDirty()`, `toJsonSave()`, `fromJsonSave()`, `toJsonInfo()`

### 1.3 Persistence ✅ (via existing tile delta system)
The ItemsBox is stored directly in the tile's delta system (like other tile properties like `items`, `isBlock`, etc.). It flows through:
- `tile.toDeltaJson()` → includes `itemsBox`
- `chunk.getDeltas()` → collects deltas for the chunk
- `mapSyncManager.markChunkDirty()` → triggers save to IndexedDB + server sync
- `tile.applyDelta()` → restores `itemsBox` when loading saved deltas

This approach follows the existing patterns in the codebase — no external table needed.

### 1.4 Tile Delta Changes ✅
- `toDeltaJson()`: includes `itemsBox` when set
- `applyDelta()`: handles `itemsBox`
- `checkDirty()`: checks if `itemsBox` is set
- `toJsonSave()`/`fromJsonSave()`: include `itemsBox`

---

## Phase 2 — Game Worker Handlers ✅

### 2.1 `IsoGame/handlers/game/handler-tools/toolHandlers-itemsBox.ts` ✅
1. **`createItemsBox`** — Creates a new ItemsBox and stores in tool state
2. **`selectItemsBox`** — Sets the currently selected ItemsBox
3. **`placeItemsBox`** — Places the selected ItemsBox on a tile (also a tool in `assetTools.ts`)
4. **`getItemsBoxAtTile`** — Returns the ItemsBox for a tile
5. **`updateItemsBox`** — Updates an existing ItemsBox
6. **`removeItemsBoxFromTile`** — Removes an ItemsBox from a tile
7. **`setSelectingTile`** — Toggles "pick from map" mode

### 2.2 Tool State ✅
- Added `ToolStateItemsBox` to `IsoGame/handlers/game/states/toolState.ts`
- Added `itemsBoxStates` to `ToolState` class
- **`place_itemsbox`** tool registered in `IsoGame/tools/tiles/assetTools.ts`

### 2.3 Register Handlers ✅
- All handlers added to `IsoGame/handlers/game/handler-tools/toolHandlers.ts`

---

## Phase 3 — Screen/Menu UI ✅

### 3.1 Screen Handlers ✅
Created `IsoGame/handlers/screen/handler/handler-itemsBox.ts`:
1. **`itemsBoxCreated`** — Receives new ItemsBox, updates UI
2. **`itemsBoxUpdated`** — Confirms update was saved
3. **`itemsBoxPicked`** — Receives picked box from map

Registered in `IsoGame/handlers/screen/handler/index.ts`

### 3.2 Asset Menu — ItemsBox Sub-Tool ✅
Added ItemsBox sub-tool to `IsoGameAddon/iso/web/js/menu/sections/assetMenu.ts`:
- **Create New** button — opens editor dialog
- **Edit Selected** button — opens editor with existing data
- **Pick from Map** — toggles pick mode (click a tile to select its ItemsBox)
- **Place on Map** — activates `place_itemsbox` tool

### 3.3 ItemsBox Editor Dialog ✅
Created `IsoGameAddon/iso/web/js/menu/dialogs/itemsBoxDialog.ts`:
- Title input
- Text content textarea
- Save / Cancel buttons

### 3.4 Pick from Map Integration ✅
Updated `IsoGame/handlers/game/handler/handlers-interaction.ts`:
- `mouseClick` handler checks if in pick mode
- Picks the ItemsBox from clicked tile

### 3.5 Inspect Panel Update ✅
Updated `IsoGame/handlers/screen/handler/handler-tiles.ts`:
- Shows ItemsBox title, type, and text content in inspect panel

### 3.6 Render Update ✅
Updated `IsoGame/mapIso/render/drawTile.ts`:
- Uses `metaTile.itemsBox.id` in the info card ID

---

## Phase 4 — Implementation Status

### Step 1: Data Model ✅
- Created `itemsBox.ts` with types and helpers
- Updated `tile.ts` with `itemsBox?: ItemsBox` support

### Step 2: Persistence ✅
- Uses existing tile delta system for persistence
- No external table needed (follows existing patterns)

### Step 3: Worker Handlers ✅
- Created `toolHandlers-itemsBox.ts`
- Added `ToolStateItemsBox`
- Added `place_itemsbox` tool
- Registered all handlers

### Step 4: Screen Handlers ✅
- Created `handler-itemsBox.ts`
- Registered in screen handler index

### Step 5: UI ✅
- Created `itemsBoxDialog.ts`
- Added ItemsBox sub-tool to `assetMenu.ts`
- Updated `drawTile.ts`
- Updated inspect panel

### Step 6: Sync & Cleanup ✅
- All files pass `deno check` (except pre-existing `Potion` type errors)