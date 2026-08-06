/**
 * ItemsBox Editor Dialog.
 *
 * Create or edit an ItemsBox (title + text content).
 * Sends `createItemsBox` or `updateItemsBox` to the worker.
 */

import { DialogManager } from "../dialog.ts";
import type { ItemsBox } from "../../../../../../IsoGame/map/object/itemsBox.ts";

// ============================================================================
// MODULE STATE
// ============================================================================

let gameWorker: Worker;

// ============================================================================
// INIT
// ============================================================================

export function initItemsBoxDialog(gw: Worker): void {
  gameWorker = gw;
}

// ============================================================================
// OPEN DIALOG
// ============================================================================

export function openItemsBoxDialog(existing?: ItemsBox | null): void {
  const dialog = DialogManager.getInstance();

  dialog.setContent(`
    <div style="display:flex;flex-direction:column;gap:12px;padding:16px;color:#fff;font-family:monospace;min-width:320px;">
      <h2 style="margin:0;font-size:1.2rem;">📦 ${existing ? "Edit" : "New"} ItemsBox</h2>
      <div style="display:flex;flex-direction:column;gap:4px;">
        <label style="font-size:0.85rem;opacity:0.7;">Title</label>
        <input id="itemsbox-title" type="text" value="${existing?.title ?? ""}"
          style="padding:8px;border-radius:4px;border:1px solid #555;background:#333;color:#fff;font-size:0.95rem;" />
      </div>
      <div style="display:flex;flex-direction:column;gap:4px;">
        <label style="font-size:0.85rem;opacity:0.7;">Text Content</label>
        <textarea id="itemsbox-text" rows="5"
          style="padding:8px;border-radius:4px;border:1px solid #555;background:#333;color:#fff;font-size:0.95rem;resize:vertical;">${existing?.content?.text ?? ""}</textarea>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button id="itemsbox-cancel" style="padding:8px 16px;border:none;border-radius:4px;background:#555;color:#fff;cursor:pointer;">Cancel</button>
        <button id="itemsbox-save" style="padding:8px 16px;border:none;border-radius:4px;background:#4a7;color:#fff;cursor:pointer;font-weight:bold;">Save</button>
      </div>
    </div>
  `);

  const titleInput = dialog.getElement()?.querySelector(
    "#itemsbox-title",
  ) as HTMLInputElement;
  const textInput = dialog.getElement()?.querySelector(
    "#itemsbox-text",
  ) as HTMLTextAreaElement;

  dialog.getElement()?.querySelector("#itemsbox-cancel")?.addEventListener(
    "click",
    () => dialog.close(),
  );

  dialog.getElement()?.querySelector("#itemsbox-save")?.addEventListener(
    "click",
    () => {
      const title = titleInput.value.trim() || "Untitled";
      const text = textInput.value;

      if (existing) {
        // Update existing box
        const updated: ItemsBox = {
          ...existing,
          title,
          content: { ...existing.content, text },
          updatedAt: Date.now(),
        };
        gameWorker.postMessage({
          action: "updateItemsBox",
          box: updated,
        });
      } else {
        // Create new box
        gameWorker.postMessage({
          action: "createItemsBox",
          title,
          text,
        });
      }

      dialog.close();
    },
  );

  dialog.open(true);
}