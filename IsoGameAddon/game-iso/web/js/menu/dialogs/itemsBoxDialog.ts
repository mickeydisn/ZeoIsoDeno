/**
 * ItemsBox Dialog.
 *
 * - openItemsBoxViewDialog: read-only display of an ItemsBox content.
 * - openItemsBoxDialog: create or edit an ItemsBox (title + text content).
 *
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
// HTML ESCAPE — prevent content from breaking the dialog markup
// ============================================================================

function esc(s: string): string {
  const amp = String.fromCharCode(38) + "amp;";
  const lt = String.fromCharCode(38) + "lt;";
  const gt = String.fromCharCode(38) + "gt;";
  const quot = String.fromCharCode(38) + "quot;";
  return s
    .replace(/&/g, amp)
    .replace(/</g, lt)
    .replace(/>/g, gt)
    .replace(/"/g, quot);
}

// ============================================================================
// OPEN VIEW DIALOG — shows box content (read-only), with Edit button
// ============================================================================

export function openItemsBoxViewDialog(box: ItemsBox): void {
  const dialog = DialogManager.getInstance();

  dialog.setContent(`
    <div style="display:flex;flex-direction:column;gap:14px;padding:20px;color:#fff;font-family:monospace;min-width:320px;max-width:450px;background:#2a2a2a;border-radius:8px;">
      <div style="text-align:left;">
        <h2 style="margin:8px 0 0 0;font-size:1.3rem;white-space:pre-wrap;word-break:break-word;">${
    esc(box.title || "Untitled")
  }</h2>
      </div>
      <div style="display:flex;flex-direction:row;gap:4px;align-items: left;">
        <label style="font-size:0.8rem;opacity:0.6;text-transform:uppercase;letter-spacing:1px;">Type</label>
        <div style="padding:8px 12px;border-radius:4px;background:#3a3a3a;font-size:0.9rem;">${
    esc(box.type)
  }</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:4px;">
        <label style="font-size:0.8rem;opacity:0.6;text-transform:uppercase;letter-spacing:1px;">Content</label>
        <div style="padding:12px;border-radius:4px;background:#222;font-size:0.95rem;white-space:pre-wrap;word-break:break-word;min-height:80px;border:1px solid #444;line-height:1.5;    text-align: left;">${
    box.content?.text
      ? esc(box.content.text)
      : "<em style='opacity:0.5'>(empty)</em>"
  }</div>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">
        <button id="itemsbox-view-close" style="padding:8px 20px;border:none;border-radius:4px;background:#555;color:#fff;cursor:pointer;font-size:0.9rem;">Close</button>
        <button id="itemsbox-view-edit" style="padding:8px 20px;border:none;border-radius:4px;background:#57a;color:#fff;cursor:pointer;font-weight:bold;font-size:0.9rem;">✏️ Edit</button>
      </div>
    </div>
  `);

  dialog.getElement()?.querySelector("#itemsbox-view-close")?.addEventListener(
    "click",
    () => dialog.close(),
  );
  dialog.getElement()?.querySelector("#itemsbox-view-edit")?.addEventListener(
    "click",
    () => {
      dialog.close();
      openItemsBoxDialog(box);
    },
  );

  dialog.open(true);
}

// ============================================================================
// OPEN EDIT/CREATE DIALOG
// ============================================================================

export function openItemsBoxDialog(existing?: ItemsBox | null): void {
  const dialog = DialogManager.getInstance();

  dialog.setContent(`
    <div style="display:flex;flex-direction:column;gap:14px;padding:20px;color:#fff;font-family:monospace;min-width:320px;max-width:450px;background:#2a2a2a;border-radius:8px;">
      <h2 style="margin:0;font-size:1.3rem;text-align:center;">📦 ${
    existing ? "Edit" : "New"
  } ItemsBox</h2>
      <div style="display:flex;flex-direction:column;gap:4px;">
        <label style="font-size:0.8rem;opacity:0.6;text-transform:uppercase;letter-spacing:1px;">Title (multi-line ok)</label>
        <textarea id="itemsbox-title" rows="3"
          style="padding:10px;border-radius:4px;border:1px solid #555;background:#333;color:#fff;font-size:0.95rem;resize:vertical;font-family:monospace;white-space:pre-wrap;">${
    existing?.title ?? ""
  }</textarea>
      </div>
      <div style="display:flex;flex-direction:column;gap:4px;">
        <label style="font-size:0.8rem;opacity:0.6;text-transform:uppercase;letter-spacing:1px;">Text Content</label>
        <textarea id="itemsbox-text" rows="6"
          style="padding:10px;border-radius:4px;border:1px solid #555;background:#333;color:#fff;font-size:0.95rem;resize:vertical;font-family:monospace;white-space:pre-wrap;">${
    existing?.content?.text ?? ""
  }</textarea>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">
        <button id="itemsbox-cancel" style="padding:8px 20px;border:none;border-radius:4px;background:#555;color:#fff;cursor:pointer;font-size:0.9rem;">Cancel</button>
        <button id="itemsbox-save" style="padding:8px 20px;border:none;border-radius:4px;background:#4a7;color:#fff;cursor:pointer;font-weight:bold;font-size:0.9rem;">Save</button>
      </div>
    </div>
  `);

  const titleInput = dialog.getElement()?.querySelector(
    "#itemsbox-title",
  ) as HTMLTextAreaElement;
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
