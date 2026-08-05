/**
 * Building Configuration Dialogs.
 *
 * Three dialogs matched to the four sub-tools:
 *   - openBuildingDialog()   – grid selector, just selects config
 *   - openJsonDialog(id)     – Full Configuration JSON only
 */

import { DialogManager } from "@iso-web/js/menu/dialog.ts";
import {
  fetchBuildingConfigList,
} from "@iso-web/js/menu/dialogs/building/fetch.ts";
import { dialogStateBuilding } from "@iso-web/js/menu/dialogs/building/states.ts";
import { selectBuilding } from "@iso-web/js/menu/dialogs/building/post.ts";

// ============================================================================
// DIALOG 1: BUILDING CONFIG SELECTOR (grid)
// ============================================================================
const state = dialogStateBuilding;

export async function openBuildingDialog(): Promise<void> {
  const dialog = DialogManager.getInstance();
  const configs = await fetchBuildingConfigList();

  if (configs.length === 0) {
    dialog.setContent(`
      <div style="padding:20px;color:#fff;font-family:monospace;text-align:center;">
        <h2>🏡 Select Building</h2>
        <p style="opacity:0.6;">No building configurations available.</p>
        <button onclick="document.getElementById('mainDialog')?.close()" 
          style="padding:8px 16px;border:none;border-radius:4px;background:#555;color:#fff;cursor:pointer;margin-top:12px;">
          Close
        </button>
      </div>
    `);
    dialog.open(true);
    return;
  }

  dialog.setContent(`
    <div style="display:flex;flex-direction:column;gap:12px;padding:16px;color:#fff;font-family:monospace;">
      <h2 style="margin:0;font-size:1.2rem;">🏡 Select Building</h2>
      <div id="building-config-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;"></div>
      <button id="building-dialog-close" style="padding:8px 16px;border:none;border-radius:4px;background:#555;color:#fff;cursor:pointer;align-self:center;width:100px;">Close</button>
    </div>
  `);

  const gridEl = dialog.getElement()?.querySelector(
    "#building-config-grid",
  ) as HTMLElement;
  if (!gridEl) return;

  for (const config of configs) {
    const card = document.createElement("div");
    card.style.cssText = `
      display:flex;flex-direction:column;gap:4px;padding:10px;border-radius:6px;
      cursor:pointer;background:${
      config.id === state.selectedBuildingId ? "#4a7" : "#333"
    };
      border:1px solid ${
      config.id === state.selectedBuildingId ? "#6c9" : "#555"
    };
      transition:background 0.2s;
    `;
    card.dataset.configId = config.id;

    const nameEl = document.createElement("strong");
    nameEl.textContent = config.name;
    nameEl.style.cssText = "font-size:0.95rem;";
    card.appendChild(nameEl);

    const descEl = document.createElement("span");
    descEl.textContent = config.description.length > 60
      ? config.description.slice(0, 60) + "…"
      : config.description;
    descEl.style.cssText = "font-size:0.75rem;opacity:0.7;";
    card.appendChild(descEl);

    // Click: simply select the config and close — no detail dialog
    card.addEventListener("click", () => {
      selectBuilding(config.id, config.name);
      dialog.close();
    });

    gridEl.appendChild(card);
  }

  const closeBtn = dialog.getElement()?.querySelector(
    "#building-dialog-close",
  ) as HTMLElement;
  closeBtn?.addEventListener("click", () => dialog.close());

  dialog.open(true);
}
