/**
 * Building Menu Tab definition.
 *
 * Four sub-tools:
 *   - Select Config  — opens building selection grid
 *   - JSON Config    — shows Full Configuration JSON dialog
 *   - Asset          — shows assets used in selected config
 *   - Place          — grow-size slider + place building
 *
 * Dialogs extracted to ../dialogs/buildingDialog.ts.
 */

import { MenuTab } from "@iso-web/js/menu/headMenu.ts";
import { MessageHandler } from "@iso-game/etc/handlers/messageHandler.ts";

import { openJsonDialog } from "../dialogs/building/buildingDialogConfig.ts";

import { openAssetDialog } from "../dialogs/building/buildingDialog3.ts";
import {
  getGrowSizeValue,
  getSelectedBuildingId,
  getSelectedBuildingName,
  initBuildingDialog,
} from "@iso-web/js/menu/dialogs/building/states.ts";
import { openBuildingDialog } from "@iso-web/js/menu/dialogs/building/buildingDialogSelect.ts";

// ============================================================================
// MODULE STATE
// ============================================================================

let gameWorker: Worker;

// ============================================================================
// CARD MOUNT FUNCTIONS
// ============================================================================

function mountSelectConfigCard(container: HTMLElement): void {
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:8px;padding:8px;color:#fff;font-family:monospace;">
      <strong style="font-size:1rem;">Select Config</strong>
      <div style="display:flex;align-items:center;gap:8px;background:#333;padding:6px 10px;border-radius:4px;">
        <span style="font-size:0.9rem;opacity:0.7;">Current:</span>
        <span id="building-current-name" style="font-size:0.95rem;font-weight:bold;">${
    getSelectedBuildingName() || "None"
  }</span>
      </div>
      <button id="btn-select-building" style="padding:8px 16px;border:none;border-radius:4px;background:#4a7;color:#fff;cursor:pointer;font-weight:bold;align-self:flex-start;">Choose Building</button>
    </div>
  `;
  container.querySelector("#btn-select-building")?.addEventListener(
    "click",
    async () => {
      await openBuildingDialog();
      // Update the name display after selection
      const nameEl = container.querySelector("#building-current-name");
      if (nameEl) nameEl.textContent = getSelectedBuildingName() || "None";
    },
  );
}

function mountJsonConfigCard(container: HTMLElement): void {
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:8px;padding:8px;color:#fff;font-family:monospace;">
      <strong style="font-size:1rem;">JSON Config</strong>
      <div style="display:flex;align-items:center;gap:8px;background:#333;padding:6px 10px;border-radius:4px;">
        <span style="font-size:0.9rem;opacity:0.7;">Config:</span>
        <span style="font-size:0.95rem;font-weight:bold;" id="building-json-config-name">${
    getSelectedBuildingName() || "None"
  }</span>
      </div>
      <button id="btn-open-json" style="padding:8px 16px;border:none;border-radius:4px;background:#57a;color:#fff;cursor:pointer;font-weight:bold;align-self:flex-start;">View Full JSON</button>
    </div>
  `;
  container.querySelector("#btn-open-json")?.addEventListener(
    "click",
    async () => {
      const id = getSelectedBuildingId();
      if (id) {
        await openJsonDialog(id);
      }
    },
  );
}

function mountAssetCard(container: HTMLElement): void {
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:8px;padding:8px;color:#fff;font-family:monospace;">
      <strong style="font-size:1rem;">Asset Preview</strong>
      <div style="display:flex;align-items:center;gap:8px;background:#333;padding:6px 10px;border-radius:4px;">
        <span style="font-size:0.9rem;opacity:0.7;">Config:</span>
        <span style="font-size:0.95rem;font-weight:bold;" id="building-asset-config-name">${
    getSelectedBuildingName() || "None"
  }</span>
      </div>
      <button id="btn-open-assets" style="padding:8px 16px;border:none;border-radius:4px;background:#a75;color:#fff;cursor:pointer;font-weight:bold;align-self:flex-start;">View Assets</button>
    </div>
  `;
  container.querySelector("#btn-open-assets")?.addEventListener(
    "click",
    async () => {
      const id = getSelectedBuildingId();
      if (id) {
        await openAssetDialog(id);
      }
    },
  );
}

function mountPlaceCard(container: HTMLElement): void {
  const name = getSelectedBuildingName();
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:8px;padding:8px;color:#fff;font-family:monospace;">
      <strong style="font-size:1rem;">Place Building</strong>
      <div style="display:flex;align-items:center;gap:8px;background:#333;padding:6px 10px;border-radius:4px;">
        <span style="font-size:0.9rem;opacity:0.7;">Selected:</span>
        <span id="building-place-name" style="font-size:0.95rem;font-weight:bold;">${
    name || "None"
  }</span>
      </div>
    </div>
  `;
}

// ============================================================================
// MENU TAB FACTORY
// ============================================================================

export const buildingMenuTab = (
  gw: Worker,
  h: MessageHandler<any, any, any>,
) => {
  gameWorker = gw;

  // Init the dialog module with worker + handler
  initBuildingDialog(gw, h);

  const sub = [
    {
      id: "select_config",
      icon: "📋",
      params: [
        {
          id: "select_config_card",
          type: "div" as const,
          mount: mountSelectConfigCard,
        },
      ],
    },
    {
      id: "json_config",
      icon: "📄",
      params: [
        {
          id: "json_config_card",
          type: "div" as const,
          mount: mountJsonConfigCard,
        },
      ],
    },
    {
      id: "asset_preview",
      icon: "🎨",
      params: [
        { id: "asset_card", type: "div" as const, mount: mountAssetCard },
      ],
    },
    {
      id: "place",
      icon: "🏠",
      callback_select: () => {
        const currentId = getSelectedBuildingId();
        if (currentId) {
          gameWorker.postMessage({
            action: "setBuildingConfig",
            configId: currentId,
          });
        }
        gameWorker.postMessage({
          action: "setActiveTool",
          toolId: "place_building",
        });
      },
      params: [
        { id: "place_card", type: "div" as const, mount: mountPlaceCard },
        {
          id: "growSize",
          type: "range",
          min: 5,
          max: 300,
          step: 5,
          default: getGrowSizeValue(),
          callback_change: (value: number | string) => {
            gameWorker.postMessage({
              action: "setBuildingParams",
              growLoop: Number(value),
            });
          },
        },
      ],
    },
  ];

  return {
    id: "building",
    icon: "🏡",
    sub,
  } as MenuTab;
};
