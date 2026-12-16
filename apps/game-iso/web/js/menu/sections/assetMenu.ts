/**
 * Asset Menu Tab definition.
 *
 * Sub-tools:
 *   - Clean Asset  (brush size + tool activation)
 *   - Add Asset    (asset selection + preview with mount cards)
 *   - ItemsBox     (create/edit/pick/place items boxes on tiles)
 *
 * Dialogs extracted to ../dialogs/.
 */

import { MessageHandler } from "../../../../../../iso-engine/etc/handlers/messageHandler.ts";
import { MenuTab } from "../headMenu.ts";

import {
  initAssetDialog,
  openAssetDialog,
  setAssetGroups,
} from "../dialogs/assetDialog.ts";
import {
  initItemsBoxDialog,
  openItemsBoxDialog,
  openItemsBoxViewDialog,
} from "../dialogs/itemsBoxDialog.ts";
import type { ItemsBox } from "../../../../../../iso-engine/map/object/itemsBox.ts";

// ============================================================================
// MODULE STATE
// ============================================================================

let gameWorker: Worker;
let assetImageSelectedID: string | null = null;
let assetDirectionSelected: string = "_NE";
let assetImagePreviewEl: HTMLElement | null = null;
let itemsBoxSelected: ItemsBox | null = null;
let itemsBoxSelectingFromMap: boolean = true; // default to pick mode
let itemsBoxCardEl: HTMLElement | null = null;

// ============================================================================
// CSS (exported for headMenu)
// ============================================================================

export const assetCssClass = /*css*/ `
  #dialog-tool-asset {
    display: grid;
    grid-template-columns: 1fr 5fr;
    grid-template-rows: minmax(0, 1fr); /* each pane scrolls on its own */
    height: 100%;
    min-height: 0;
  }
  #dialog-tool-asset-group-list {
    display: flex;
    flex-direction: column;
    overflow: auto;
    gap: 4px;
  }
  #dialog-tool-asset-group-list .asset-mgroup-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  #dialog-tool-asset-group-list .asset-mgroup-item {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  /* hide the real checkbox — its label does the toggling */
  #dialog-tool-asset-group-list input.asset-mgroup-cb {
    position: absolute;
    opacity: 0;
    pointer-events: none;
    margin: 0;
    width: 0;
    height: 0;
  }
  /* mgroup header */
  #dialog-tool-asset-group-list label.asset-mgroup-label {
    display: block;
    padding: 6px 10px;
    background: #4a4a4a;
    color: #fff;
    border: 1px solid #555;
    border-radius: 4px;
    font-weight: bold;
    font-size: 0.85rem;
    cursor: pointer;
    user-select: none;
  }
  #dialog-tool-asset-group-list label.asset-mgroup-label:hover {
    background: #5a5a5a;
  }
  /* sub list: closed by default, open when its checkbox is checked */
  #dialog-tool-asset-group-list .asset-group-sub-list {
    display: none;
    list-style: none;
    margin: 2px 0 0 0;
    padding: 0 0 0 10px;
    border-left: 2px solid #666;
  }
  #dialog-tool-asset-group-list input.asset-mgroup-cb:checked ~ .asset-group-sub-list {
    display: block;
  }
  #dialog-tool-asset-group-list .asset-group-item {
    list-style: none;
    padding: 1px 0;
    margin: 0;
  }
  #dialog-tool-asset-group-list .asset-group-item .select-btn {
    width: 100%;
    text-align: left;
    background: #2a2a2a;
    border: 1px solid #444;
    color: #ccc;
    padding: 3px 8px;
    border-radius: 3px;
    cursor: pointer;
    font-size: 0.8rem;
    font-family: monospace;
  }
  #dialog-tool-asset-group-list .asset-group-item .select-btn:hover {
    background: #3a3a3a;
    color: #fff;
    border-color: #777;
  }
  #dialog-tool-asset-image-list {
    display: flex;
    overflow: scroll;
  }
`;

// ============================================================================
// ASSET CARD MOUNT FUNCTIONS
// ============================================================================

function mountAssetListCard(container: HTMLElement): void {
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:8px;padding:8px;color:#fff;font-family:monospace;">
      <strong style="font-size:1rem;">Select Asset</strong>
      <label id="assetImageListSelect" style="padding:6px 10px;background:#333;border-radius:4px;cursor:pointer;font-size:0.9rem;">
        ${assetImageSelectedID || "Click to select..."}
      </label>
    </div>
  `;

  const label = container.querySelector("#assetImageListSelect");
  label?.addEventListener("click", () => {
    openAssetDialog((imageName) => {
      if (imageName) {
        assetImageSelectedID = imageName;
        assetDirectionSelected = "_NE";
      }
      renderAssetImageList();
      if (assetImagePreviewEl) {
        gameWorker.postMessage({
          action: "setActiveTool",
          toolId: "place_asset",
        });
      }
    });
  });

  assetImageListEl = container;
}

function mountAssetPreviewCard(container: HTMLElement): void {
  container.innerHTML = `
    <div id="selectedAssetPreview" style="display:flex;flex-direction:column;gap:4px;padding:8px;color:#fff;font-family:monospace;">
      <strong style="font-size:1rem;">Preview</strong>
      <div class="asset-empty" style="opacity:0.5;font-size:0.8rem;">Select an asset from the list</div>
    </div>
  `;
  assetImagePreviewEl = container.querySelector("#selectedAssetPreview");

  assetImagePreviewEl?.addEventListener("click", () => {
    const directions = ["_NE", "_SE", "_SW", "_NW"];
    const idx = directions.indexOf(assetDirectionSelected);
    if (idx !== -1) {
      assetDirectionSelected = directions[(idx + 1) % directions.length];
    }
    if (assetImageSelectedID) {
      gameWorker.postMessage({
        action: "setActiveAsset",
        assetId: assetImageSelectedID + assetDirectionSelected,
      });
    }
  });
}

let assetImageListEl: HTMLElement | null = null;

// ============================================================================
// ITEMSBOX CARD MOUNT
// ============================================================================

function mountItemsBoxCard(container: HTMLElement): void {
  itemsBoxCardEl = container;
  renderItemsBoxCard();
}

function renderItemsBoxCard(): void {
  if (!itemsBoxCardEl) return;

  const modeLabel = itemsBoxSelectingFromMap ? "🎯 Pick" : "📍 Place";
  const modeColor = itemsBoxSelectingFromMap ? "#a75" : "#4a7";

  itemsBoxCardEl.innerHTML = `
    <div style="display:flex;flex-direction:row;gap:8px;padding:8px;color:#fff;font-family:monospace;min-width:220px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <strong style="font-size:1rem;">📦 ItemsBox</strong>
        <span id="itemsbox-mode" style="padding:3px 10px;border-radius:12px;font-size:0.75rem;background:${modeColor};">${modeLabel}</span>
      </div>
      <div id="itemsbox-selected" style="padding:8px 10px;background:#333;border-radius:4px;font-size:0.9rem;text-align:center;font-weight:bold;white-space:pre-wrap;word-break:break-word;min-height:20px;">
        ${itemsBoxSelected?.title || "No box selected"}
      </div>
      <div style="display:flex;flex-direction:row;gap:4px;">
        <button id="itemsbox-create" style="flex:1;padding:6px 8px;border:none;border-radius:4px;background:#4a7;color:#fff;cursor:pointer;font-size:0.8rem;">➕ New</button>
        <button id="itemsbox-edit" style="flex:1;padding:6px 8px;border:none;border-radius:4px;background:#57a;color:#fff;cursor:pointer;font-size:0.8rem;">✏️ Edit</button>
        <button id="itemsbox-clear" style="flex:1;padding:6px 8px;border:none;border-radius:4px;background:#c33;color:#fff;cursor:pointer;font-size:0.8rem;">🗑️ Clear</button>
      </div>
      <div style="display:flex;flex-direction:row;gap:4px;">
        <button id="itemsbox-toggle" style="flex:1;padding:6px 8px;border:none;border-radius:4px;background:${modeColor};color:#fff;cursor:pointer;font-size:0.8rem;">${
    itemsBoxSelectingFromMap ? "➡️ Switch to Place" : "🎯 Switch to Pick"
  }</button>
      </div>
    </div>
  `;

  itemsBoxCardEl.querySelector("#itemsbox-create")?.addEventListener(
    "click",
    () => openItemsBoxDialog(),
  );
  itemsBoxCardEl.querySelector("#itemsbox-edit")?.addEventListener(
    "click",
    () => {
      if (itemsBoxSelected) {
        openItemsBoxDialog(itemsBoxSelected);
      }
    },
  );
  itemsBoxCardEl.querySelector("#itemsbox-toggle")?.addEventListener(
    "click",
    () => {
      itemsBoxSelectingFromMap = !itemsBoxSelectingFromMap;
      gameWorker.postMessage({
        action: "setSelectingTile",
        value: itemsBoxSelectingFromMap,
      });
      // When switching to place mode, also activate the place tool
      if (!itemsBoxSelectingFromMap) {
        gameWorker.postMessage({
          action: "setActiveTool",
          toolId: "place_itemsbox",
        });
      }
      renderItemsBoxCard();
    },
  );
  itemsBoxCardEl.querySelector("#itemsbox-clear")?.addEventListener(
    "click",
    () => {
      // Send a clear itemsbox command (removes box from current/selected tile)
      gameWorker.postMessage({
        action: "clearItemsBoxAtTile",
        x: 0,
        y: 0,
      });
    },
  );
}

// ============================================================================
// EXTERNAL HANDLERS
// ============================================================================

export function initAssetGroups(
  init_gameWorker: Worker,
  init_handlers: MessageHandler<any, any, any>,
): void {
  gameWorker = init_gameWorker;
  initAssetDialog(init_gameWorker, init_handlers);
  initItemsBoxDialog(init_gameWorker);
}

export function handleAssetGroups(
  groups: Array<{
    mgroup: string;
    group: string;
    imgType: string;
    images: string[];
  }>,
): void {
  setAssetGroups(groups);

  if (groups.length > 0) {
    assetImageSelectedID = groups[0].images[0] || null;
    assetDirectionSelected = "_NE";
  }

  if (assetImageListEl) {
    const label = assetImageListEl.querySelector("#assetImageListSelect");
    if (label) {
      label.textContent = assetImageSelectedID || "Click to select...";
    }
  }
}

export function handleAssetPreview(blobUrl: string): void {
  if (!assetImagePreviewEl) return;

  const oldImg = assetImagePreviewEl.querySelector("img");
  if (oldImg && oldImg.src.startsWith("blob:")) {
    URL.revokeObjectURL(oldImg.src);
  }

  assetImagePreviewEl.innerHTML =
    `<img src="${blobUrl}" class="asset-preview-img" alt="Asset Preview">`;
}

export function renderAssetImageList(): void {
  if (assetImageListEl) {
    const label = assetImageListEl.querySelector("#assetImageListSelect");
    if (label) {
      label.textContent = assetImageSelectedID || "Click to select...";
    }
  }
}

// ============================================================================
// ITEMSBOX EXTERNAL HANDLERS
// ============================================================================

export function handleItemsBoxCreated(box: ItemsBox): void {
  itemsBoxSelected = box;
  itemsBoxSelectingFromMap = false;
  renderItemsBoxCard();
}

export function handleItemsBoxUpdated(box: ItemsBox): void {
  itemsBoxSelected = box;
  renderItemsBoxCard();
}

export function handleItemsBoxPicked(box: ItemsBox): void {
  itemsBoxSelected = box;
  itemsBoxSelectingFromMap = false;
  renderItemsBoxCard();
}

export function handleItemsBoxOverlayOpen(box: ItemsBox): void {
  itemsBoxSelected = box;
  openItemsBoxViewDialog(box);
}

// ============================================================================
// MENU TAB FACTORY
// ============================================================================

export const assetMenuTab = (
  gw: Worker,
  _init_handlers: MessageHandler<any, any, any>,
) => {
  gameWorker = gw;

  return {
    id: "Struct",
    icon: "🧩",
    sub: [
      {
        id: "clean_asset",
        icon: "🧹",
        usesBrushSize: true,
        params: [
          {
            id: "brushSize",
            type: "range",
            min: 1,
            max: 9,
            step: 2,
            default: 3,
            callback_change: (value) => {
              gameWorker.postMessage({
                action: "setBrushSize",
                size: value,
              });
            },
          },
        ],
        callback_select: () => {
          gameWorker.postMessage({
            action: "setActiveTool",
            toolId: "clear_items",
          });
        },
      },
      {
        id: "add_asset",
        icon: "+",
        callback_select: () => {
          gameWorker.postMessage({
            action: "setActiveTool",
            toolId: "place_asset",
          });
        },
        params: [
          {
            id: "assetsList2",
            type: "div",
            mount: mountAssetListCard,
          },
          {
            id: "assetBox2",
            type: "div",
            mount: mountAssetPreviewCard,
          },
        ],
      },
      {
        id: "itemsBox",
        icon: "📦",
        callback_select: () => {
          gameWorker.postMessage({
            action: "setActiveTool",
            toolId: "place_itemsbox",
          });
        },
        params: [
          {
            id: "itemsBoxCard",
            type: "div",
            mount: mountItemsBoxCard,
          },
        ],
      },
    ],
  } as MenuTab;
};
