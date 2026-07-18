/**
 * View Layer Configuration Dialog.
 *
 * Checkboxes for each render layer (frise, block, tileBox, isBuilding).
 * Each checkbox change immediately pushes a `setIsoConfigLayer` message to the worker.
 */

import { DialogManager } from "../dialog.ts";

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
  const dialog = DialogManager.getInstance();

  dialog.setContent(`
    <div style="display:flex;flex-direction:column;gap:12px;padding:16px;color:#fff;font-family:monospace;">
      <h2 style="margin:0;font-size:1.2rem;">👁️ View Layers</h2>
      <div id="view-layer-list" style="display:flex;flex-direction:column;gap:8px;"></div>
      <button id="view-dialog-close" style="padding:8px 16px;border:none;border-radius:4px;background:#555;color:#fff;cursor:pointer;align-self:center;width:100px;">Close</button>
    </div>
  `);

  const listEl = dialog.getElement()?.querySelector("#view-layer-list") as HTMLElement;
  if (!listEl) return;

  const layers: Array<{
    id: string;
    label: string;
    get: () => boolean;
    set: (v: boolean) => void;
    key: string;
  }> = [
    {
      id: "view-frise",
      label: "Show Frise (🧱)",
      get: () => showIsFrise,
      set: (v) => { showIsFrise = v; },
      key: "showIsFrise",
    },
    {
      id: "view-block",
      label: "Show Block (🚧)",
      get: () => showIsBlock,
      set: (v) => { showIsBlock = v; },
      key: "showIsBlock",
    },
    {
      id: "view-tilebox",
      label: "Show Tile Box (🔲)",
      get: () => showTileBox,
      set: (v) => { showTileBox = v; },
      key: "showTileBox",
    },
    {
      id: "view-building",
      label: "Show Building (🏠)",
      get: () => showIsBuilding,
      set: (v) => { showIsBuilding = v; },
      key: "showIsBuilding",
    },
  ];

  for (const layer of layers) {
    const row = document.createElement("label");
    row.style.cssText =
      "display:flex;align-items:center;gap:10px;padding:8px 12px;background:#333;border-radius:6px;cursor:pointer;font-size:0.95rem;";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = layer.get();
    checkbox.style.cssText = "width:18px;height:18px;cursor:pointer;accent-color:#4a7;";

    checkbox.addEventListener("change", () => {
      const value = checkbox.checked;
      layer.set(value);
      gameWorker.postMessage({
        action: "setIsoConfigLayer",
        [layer.key]: value,
      });
    });

    row.appendChild(checkbox);
    row.appendChild(document.createTextNode(layer.label));
    listEl.appendChild(row);
  }

  const closeBtn = dialog.getElement()?.querySelector("#view-dialog-close") as HTMLElement;
  closeBtn?.addEventListener("click", () => dialog.close());

  dialog.open(true);
}