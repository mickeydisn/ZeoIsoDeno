/**
 * Asset Menu Tab definition.
 *
 * Two sub-tools:
 *   - Clean Asset  (brush size + tool activation)
 *   - Add Asset    (asset selection + preview with mount cards)
 *
 * Dialog extracted to ../dialogs/assetDialog.ts.
 */

import { MessageHandler } from "../../../../../../IsoGame/etc/handlers/messageHandler.ts";
import { MenuTab } from "../headMenu.ts";

import {
  initAssetDialog,
  setAssetGroups,
  openAssetDialog,
} from "../dialogs/assetDialog.ts";

// ============================================================================
// MODULE STATE
// ============================================================================

let gameWorker: Worker;
let assetImageSelectedID: string | null = null;
let assetDirectionSelected: string = "_NE";
let assetImagePreviewEl: HTMLElement | null = null;

// ============================================================================
// CSS (exported for headMenu)
// ============================================================================

export const assetCssClass = /*css*/ `
  #dialog-tool-asset {
    display: grid;
    grid-template-columns: 1fr 5fr;
    height: 100%;
  }
  #dialog-tool-asset-group-list {
    display: flex;
    overflow: scroll;
  }
  #dialog-tool-asset-image-list {
    display: flex;
    overflow: scroll;
  }
`;

// ============================================================================
// CARD MOUNT FUNCTIONS
// ============================================================================

function mountAssetListCard(container: HTMLElement): void {
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:8px;padding:8px;color:#fff;font-family:monospace;">
      <strong style="font-size:1rem;">Select Asset</strong>
      <label id="assetImageListSelect" style="padding:6px 10px;background:#333;border-radius:4px;cursor:pointer;font-size:0.9rem;">
        ${assetImageSelectedID || 'Click to select...'}
      </label>
    </div>
  `;

  const label = container.querySelector("#assetImageListSelect");
  label?.addEventListener("click", () => {
    openAssetDialog((imageName) => {
      // Update the selected asset ID and reset direction
      if (imageName) {
        assetImageSelectedID = imageName;
        assetDirectionSelected = "_NE";
      }
      // Re-render after selection
      renderAssetImageList();
      if (assetImagePreviewEl) {
        gameWorker.postMessage({ action: "setActiveTool", toolId: "place_asset" });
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

  // Rotation on click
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
// EXTERNAL HANDLERS
// ============================================================================

export function initAssetGroups(
  init_gameWorker: Worker,
  init_handlers: MessageHandler<any, any, any>,
): void {
  gameWorker = init_gameWorker;
  initAssetDialog(init_gameWorker, init_handlers);
}

export function handleAssetGroups(
  groups: Array<{ group: string; imgType: string; images: string[] }>,
): void {
  setAssetGroups(groups);

  if (groups.length > 0) {
    assetImageSelectedID = groups[0].images[0] || null;
    assetDirectionSelected = "_NE";
  }

  // Update the label if it exists
  if (assetImageListEl) {
    const label = assetImageListEl.querySelector("#assetImageListSelect");
    if (label) {
      label.textContent = assetImageSelectedID || 'Click to select...';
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
  // Update the label if it exists
  if (assetImageListEl) {
    const label = assetImageListEl.querySelector("#assetImageListSelect");
    if (label) {
      label.textContent = assetImageSelectedID || 'Click to select...';
    }
  }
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
    ],
  } as MenuTab;
};