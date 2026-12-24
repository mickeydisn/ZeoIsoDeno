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

import type { ScreenMessageHandler } from "../../screen/index.ts";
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
    <div class="menu-card">
      <strong>Objet à poser</strong>
      <label id="assetImageListSelect" class="dlg-btn" role="button">
        ${assetImageSelectedID || "Choisir..."}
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
    <div id="selectedAssetPreview" class="menu-card">
      <strong>Aperçu</strong>
      <div class="asset-empty">Choisis un objet dans la liste</div>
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
    el("strong", {}, itemsBoxSelected?.title || "Aucun panneau choisi"),
    el("span", { class: "dlg-label" }, picking ? "Un clic en choisit un" : "Un clic le pose"),
    button("Nouveau", "Écrire un nouveau panneau", () => openItemsBoxDialog()),
    button("Changer", "Changer le panneau choisi", () => {
      if (itemsBoxSelected) openItemsBoxDialog(itemsBoxSelected);
    }),
    button("Enlever", "Enlever le panneau de la dernière case", () => gameWorker.postMessage(msgToWorker.clearItemsBoxAtTile({ x: undefined, y: undefined }))),
    button(picking ? "Poser" : "Choisir sur la carte", "Ce que fait un clic sur la carte", () => {
      itemsBoxSelectingFromMap = !itemsBoxSelectingFromMap;
      gameWorker.postMessage(msgToWorker.setSelectingTile({ value: itemsBoxSelectingFromMap }));
      if (!itemsBoxSelectingFromMap) gameWorker.postMessage(msgToWorker.setActiveTool({ toolId: "place_itemsbox" }));
      renderItemsBoxCard();
    }, "is-primary"),
    button("Sac", "Ouvrir le sac", () => openInventoryDialog(gameWorker, "items")),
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
      label.textContent = assetImageSelectedID || "Choisir...";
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
    `<img src="${blobUrl}" class="asset-preview-img" alt="Aperçu">`;
}

export function renderAssetImageList(): void {
  if (assetImageListEl) {
    const label = assetImageListEl.querySelector("#assetImageListSelect");
    if (label) {
      label.textContent = assetImageSelectedID || "Choisir...";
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
    icon: { svg: "crate" },
    label: "Objets",
    sub: [
      {
        id: "clean_asset",
        icon: { svg: "erase" },
        short: "Enlever",
        label: "Enlever des objets",
        toolId: "clear_items",
        usesBrushSize: true,
        params: [{ id: "brushSize", label: "Taille du pinceau", type: "range", min: 1, max: 9, step: 2, default: 3 }],
      },
      {
        id: "add_asset",
        icon: { svg: "plus" },
        short: "Poser",
        label: "Poser un objet",
        toolId: "place_asset",
        params: [
          { id: "assetsList2", type: "div", mount: mountAssetListCard },
          { id: "assetBox2", type: "div", mount: mountAssetPreviewCard },
        ],
      },
      {
        id: "itemsBox",
        icon: { svg: "order" },
        short: "Panneaux",
        label: "Panneaux avec un texte",
        toolId: "place_itemsbox",
        params: [{ id: "itemsBoxCard", type: "div", mount: mountItemsBoxCard }],
      },
    ],
  };
};
