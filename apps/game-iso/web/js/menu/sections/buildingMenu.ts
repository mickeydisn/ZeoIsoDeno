/**
 * Building Menu Tab definition.
 *
 * Four sub-tools:
 *   - Place          — place tool + "Selected: name" (read-only) + grow-size
 *                      slider. Never opens a dialog.
 *   - Select Config  — no settings: opens the building picker when the tool
 *                      is selected (or tapped again)
 *   - Asset Preview  — same: opens the assets dialog directly
 *   - JSON Config    — same: opens the Full Configuration JSON dialog directly
 *
 * Asset / JSON open the picker instead when no building is selected yet.
 * The "Selected" name is refreshed by selectBuilding() (dialogs/building/post.ts).
 */

import { MenuTab } from "@game-page/js/menu/headMenu.ts";
import type { ScreenMessageHandler } from "@game-page/js/screen/index.ts";

import { openJsonDialog } from "../dialogs/building/buildingDialogConfig.ts";

import { openAssetDialog } from "../dialogs/building/buildingDialog3.ts";
import {
  getGrowSizeValue,
  getSelectedBuildingId,
  getSelectedBuildingName,
  initBuildingDialog,
} from "@game-page/js/menu/dialogs/building/states.ts";
import { openBuildingDialog } from "@game-page/js/menu/dialogs/building/buildingDialogSelect.ts";
import { msgToWorker } from "@iso-game/protocol/index.ts";

// ============================================================================
// MODULE STATE
// ============================================================================

let gameWorker: Worker;

// ============================================================================
// PLACE: read-only "Selected: name" chip
// ============================================================================

function mountPlaceCard(container: HTMLElement): void {
  container.innerHTML = `
    <div class="hm-chip hm-chip-static">
      <span class="hm-chip-label">Selected:</span>
      <span class="hm-chip-name" id="building-place-name"></span>
    </div>
  `;
  // textContent: building names come from config files, not trusted HTML
  container.querySelector("#building-place-name")!.textContent =
    getSelectedBuildingName() || "None";
}

// Asset / JSON need a building: with none selected, open the picker instead
const withSelectedBuilding = (open: (id: string) => Promise<void>) => () => {
  const id = getSelectedBuildingId();
  if (id) open(id);
  else openBuildingDialog();
};

// ============================================================================
// MENU TAB FACTORY
// ============================================================================

export const buildingMenuTab = (
  gw: Worker,
  h: ScreenMessageHandler,
) => {
  gameWorker = gw;

  // Init the dialog module with worker + handler
  initBuildingDialog(gw, h);

  // callback_select runs on every selection, including a tap on the
  // already-active icon, so these reopen their dialog each time.
  const sub = [
    {
      id: "place",
      icon: "🏠",
      callback_select: () => {
        const currentId = getSelectedBuildingId();
        if (currentId) {
          gameWorker.postMessage(msgToWorker.setBuildingConfig({
            configId: currentId,
          }));
        }
        gameWorker.postMessage(msgToWorker.setActiveTool({
          toolId: "place_building",
        }));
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
            gameWorker.postMessage(msgToWorker.setBuildingParams({
              growLoop: Number(value),
            }));
          },
        },
      ],
    },
    {
      id: "select_config",
      icon: "📋",
      callback_select: () => openBuildingDialog(),
    },
    {
      id: "asset_preview",
      icon: "🎨",
      callback_select: withSelectedBuilding(openAssetDialog),
    },
    {
      id: "json_config",
      icon: "📄",
      callback_select: withSelectedBuilding(openJsonDialog),
    },
  ];

  return {
    id: "building",
    icon: "🏡",
    sub,
  } as MenuTab;
};
