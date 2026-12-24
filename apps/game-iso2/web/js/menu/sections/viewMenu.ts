/**
 * View Menu Tab definition.
 *
 * One sub-tool:
 *   - Configure — mount card with button to open the view layers dialog
 *
 * Dialog extracted to ../dialogs/viewDialog.ts.
 */

import { el } from "../head/dom.ts";
import type { MenuTab } from "../head/types.ts";
import { initViewDialog, openViewDialog } from "../dialogs/viewDialog.ts";

// ============================================================================
// CARD MOUNT
// ============================================================================

function mountViewCard(container: HTMLElement): void {
  const button = el("button", { class: "dlg-btn is-primary", title: "Choisir ce que la carte montre" }, "Choisir les calques");
  button.addEventListener("click", () => openViewDialog());
  container.appendChild(el("div", { class: "menu-card" }, button));
}

// ============================================================================
// MENU TAB FACTORY
// ============================================================================

export const viewMenuTab = (gameWorker: Worker): MenuTab => {
  initViewDialog(gameWorker);

  return {
    id: "view",
    icon: { svg: "view" },
    label: "Vue",
    sub: [
      {
        id: "configure",
        icon: { svg: "layers" },
        label: "Calques",
        params: [{ id: "view_card", type: "div", mount: mountViewCard }],
      },
    ],
  };
};
