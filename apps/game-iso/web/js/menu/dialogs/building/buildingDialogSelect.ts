/**
 * Building Configuration Dialogs.
 *
 * openBuildingDialog() – grid selector: tapping a card selects that config
 * and keeps the dialog open (the highlight moves to the new selection).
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

  const { body } = dialog.setPanel("🏡 Select Building");

  if (configs.length === 0) {
    body.innerHTML =
      `<div class="dlg-empty">No building configurations available.</div>`;
    dialog.open();
    return;
  }

  const gridEl = document.createElement("div");
  gridEl.className = "dlg-grid";
  body.appendChild(gridEl);

  const cards: HTMLElement[] = [];
  const syncSelected = () =>
    cards.forEach((c) =>
      c.classList.toggle(
        "is-selected",
        c.dataset.configId === state.selectedBuildingId,
      )
    );

  for (const config of configs) {
    const card = document.createElement("div");
    card.className = "dlg-card";
    card.dataset.configId = config.id;

    const nameEl = document.createElement("span");
    nameEl.className = "dlg-card-title";
    nameEl.textContent = config.name;
    card.appendChild(nameEl);

    const descEl = document.createElement("span");
    descEl.className = "dlg-card-text";
    descEl.textContent = config.description.length > 60
      ? config.description.slice(0, 60) + "…"
      : config.description;
    card.appendChild(descEl);

    // Click: select the config and keep the dialog open (highlight moves)
    card.addEventListener("click", () => {
      selectBuilding(config.id, config.name);
      syncSelected();
    });

    cards.push(card);
    gridEl.appendChild(card);
  }

  syncSelected();
  dialog.open();
}
