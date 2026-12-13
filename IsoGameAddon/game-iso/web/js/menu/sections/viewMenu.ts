/**
 * View Menu Tab definition.
 *
 * One sub-tool:
 *   - Configure — mount card with button to open the view layers dialog
 *
 * Dialog extracted to ../dialogs/viewDialog.ts.
 */

import { MenuTab } from "../headMenu.ts";
import { initViewDialog, openViewDialog } from "../dialogs/viewDialog.ts";

// ============================================================================
// CARD MOUNT
// ============================================================================

function mountViewCard(container: HTMLElement): void {
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:8px;padding:8px;color:#fff;font-family:monospace;">
      <strong style="font-size:1rem;">View Layers</strong>
      <button id="btn-open-view" style="padding:8px 16px;border:none;border-radius:4px;background:#57a;color:#fff;cursor:pointer;font-weight:bold;align-self:flex-start;">Open View Config</button>
    </div>
  `;
  container.querySelector("#btn-open-view")?.addEventListener(
    "click",
    () => {
      openViewDialog();
    },
  );
}

// ============================================================================
// MENU TAB FACTORY
// ============================================================================

export const viewMenuTab = (gameWorker: Worker) => {
  initViewDialog(gameWorker);

  return {
    id: "view",
    icon: "👁️",
    sub: [
      {
        id: "configure",
        icon: "⚙️",
        params: [
          { id: "view_card", type: "div" as const, mount: mountViewCard },
        ],
      },
    ],
  } as MenuTab;
};