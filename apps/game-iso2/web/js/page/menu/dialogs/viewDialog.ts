/**
 * View Layer Configuration Dialog.
 *
 * Checkboxes for each render layer (frise, block, tileBox, isBuilding).
 * Each checkbox change immediately pushes a `setIsoConfigLayer` message to the worker.
 */

import { dialogs } from "../dialog.ts";
import { msgToWorker } from "@iso-game/protocol/index.ts";

// ============================================================================
// MODULE STATE
// ============================================================================

let gameWorker: Worker;

let showIsFrise = true;
let showIsBlock = true;
let showTileBox = true;
let showIsBuilding = true;

// ============================================================================
// INIT
// ============================================================================

export function initViewDialog(gw: Worker): void {
  gameWorker = gw;
}

// ============================================================================
// OPEN DIALOG
// ============================================================================

export function openViewDialog(): void {
  const dialog = dialogs;

  const { body } = dialog.setPanel("Ce que la carte montre");
  const listEl = document.createElement("div");
  listEl.style.cssText = "display:flex;flex-direction:column;gap:8px;";
  body.appendChild(listEl);

  const layers: Array<{
    id: string;
    label: string;
    get: () => boolean;
    set: (v: boolean) => void;
    key: string;
  }> = [
    {
      id: "view-frise",
      label: "Cases figées",
      get: () => showIsFrise,
      set: (v) => { showIsFrise = v; },
      key: "showIsFrise",
    },
    {
      id: "view-block",
      label: "Cases bloquées",
      get: () => showIsBlock,
      set: (v) => { showIsBlock = v; },
      key: "showIsBlock",
    },
    {
      id: "view-tilebox",
      label: "Cadre des cases",
      get: () => showTileBox,
      set: (v) => { showTileBox = v; },
      key: "showTileBox",
    },
    {
      id: "view-building",
      label: "Bâtiments",
      get: () => showIsBuilding,
      set: (v) => { showIsBuilding = v; },
      key: "showIsBuilding",
    },
  ];

  for (const layer of layers) {
    const row = document.createElement("label");
    row.className = "dlg-row";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = layer.get();
    checkbox.style.cssText = "width:24px;height:24px;cursor:pointer;accent-color:var(--pg-c-4a7);";

    checkbox.addEventListener("change", () => {
      const value = checkbox.checked;
      layer.set(value);
      gameWorker.postMessage(msgToWorker.setIsoConfigLayer({
        [layer.key]: value,
      }));
    });

    row.appendChild(checkbox);
    row.appendChild(document.createTextNode(layer.label));
    listEl.appendChild(row);
  }

  dialog.open(true);
}