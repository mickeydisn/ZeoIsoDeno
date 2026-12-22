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

import type { ScreenMessageHandler } from "@game-page/js/screen/index.ts";
import { el } from "../head/dom.ts";
import type { MenuTab } from "../head/types.ts";
import { openInventoryDialog } from "../dialogs/inventory/inventoryDialog.ts";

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
import type { ItemsBox } from "@iso-game/protocol/index.ts";
import { msgToWorker } from "@iso-game/protocol/index.ts";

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
        gameWorker.postMessage(msgToWorker.setActiveTool({
          toolId: "place_asset",
        }));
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
      gameWorker.postMessage(msgToWorker.setActiveAsset({
        assetId: assetImageSelectedID + assetDirectionSelected,
      }));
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
  const picking = itemsBoxSelectingFromMap;
  const button = (text: string, title: string, onClick: () => void, extra = "") => {
    const b = el("button", { class: `dlg-btn ${extra}`, title, "aria-label": title }, text);
    b.addEventListener("click", onClick);
    return b;
  };

  itemsBoxCardEl.replaceChildren(el("div", { class: "menu-card" },
    el("strong", {}, `📦 ${itemsBoxSelected?.title || "No box selected"}`),
    el("span", { class: "dlg-label" }, picking ? "🎯 Pick" : "📍 Place"),
    button("➕ New", "Write a new box", () => openItemsBoxDialog()),
    button("✏️ Edit", "Edit the selected box", () => {
      if (itemsBoxSelected) openItemsBoxDialog(itemsBoxSelected);
    }),
    button("🗑️ Clear", "Remove the box of the last tile", () => gameWorker.postMessage(msgToWorker.clearItemsBoxAtTile({ x: undefined, y: undefined }))),
    button(picking ? "➡️ Switch to Place" : "🎯 Switch to Pick", "Change what a tap on the map does", () => {
      itemsBoxSelectingFromMap = !itemsBoxSelectingFromMap;
      gameWorker.postMessage(msgToWorker.setSelectingTile({ value: itemsBoxSelectingFromMap }));
      if (!itemsBoxSelectingFromMap) gameWorker.postMessage(msgToWorker.setActiveTool({ toolId: "place_itemsbox" }));
      renderItemsBoxCard();
    }, "is-primary"),
    button("🎒", "Open the inventory", () => openInventoryDialog(gameWorker, "items")),
  ));
}

// ============================================================================
// EXTERNAL HANDLERS
// ============================================================================

export function initAssetGroups(
  init_gameWorker: Worker,
  init_handlers: ScreenMessageHandler,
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

export const assetMenuTab = (gw: Worker): MenuTab => {
  gameWorker = gw;

  return {
    id: "Struct",
    icon: "🧩",
    label: "Objects",
    sub: [
      {
        id: "clean_asset",
        icon: "🧹",
        label: "Remove objects",
        toolId: "clear_items",
        usesBrushSize: true,
        params: [{ id: "brushSize", label: "Brush size", type: "range", min: 1, max: 9, step: 2, default: 3 }],
      },
      {
        id: "add_asset",
        icon: "+",
        label: "Place an object",
        toolId: "place_asset",
        params: [
          { id: "assetsList2", type: "div", mount: mountAssetListCard },
          { id: "assetBox2", type: "div", mount: mountAssetPreviewCard },
        ],
      },
      {
        id: "itemsBox",
        icon: "📦",
        label: "Text boxes",
        toolId: "place_itemsbox",
        params: [{ id: "itemsBoxCard", type: "div", mount: mountItemsBoxCard }],
      },
    ],
  };
};
