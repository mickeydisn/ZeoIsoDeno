/**
 * ItemsBox Dialog.
 *
 * - openItemsBoxViewDialog: read-only display of an ItemsBox content.
 * - openItemsBoxDialog: create or edit an ItemsBox (title + text content).
 *
 * Sends `createItemsBox` or `updateItemsBox` to the worker.
 */

import { esc } from "../../../../../../libs/web/dom.ts";
import { dialogs } from "../dialog.ts";
import type { ItemsBox } from "@iso-game/protocol/index.ts";
import { formatStacks, parseStacks } from "@iso-game/protocol/index.ts";
import { msgToWorker } from "@iso-game/protocol/index.ts";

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
// OPEN VIEW DIALOG — shows box content (read-only), with Edit button
// ============================================================================

export function openItemsBoxViewDialog(box: ItemsBox): void {
  const dialog = dialogs;
  const { body, foot } = dialog.setPanel(box.title || "Untitled");

  body.innerHTML = `
    <div class="dlg-field">
      <label class="dlg-label">Type</label>
      <div class="dlg-box">${esc(box.type)}</div>
    </div>
    <div class="dlg-field">
      <label class="dlg-label">Content</label>
      <div class="dlg-box" style="min-height:80px;">${
    box.content?.text
      ? esc(box.content.text)
      : "<em style='opacity:0.5'>(empty)</em>"
  }</div>
    </div>
  `;

  if (box.content?.items?.length) {
    body.insertAdjacentHTML("beforeend", `
      <div class="dlg-field">
        <label class="dlg-label">Items</label>
        <div class="dlg-box">${esc(formatStacks(box.content.items))}</div>
      </div>`);
    const takeBtn = document.createElement("button");
    takeBtn.className = "dlg-btn is-primary";
    takeBtn.textContent = "🎒 Take";
    takeBtn.title = "Put the items in your bag";
    takeBtn.addEventListener("click", () => {
      gameWorker.postMessage(msgToWorker.takeItemsBox({ boxId: box.id }));
      dialog.close();
    });
    foot.appendChild(takeBtn);
  }

  const editBtn = document.createElement("button");
  editBtn.title = "Edit this box";
  editBtn.className = "dlg-btn is-primary";
  editBtn.textContent = "✏️ Edit";
  editBtn.addEventListener("click", () => openItemsBoxDialog(box));
  foot.appendChild(editBtn);

  dialog.open();
}

// ============================================================================
// OPEN EDIT/CREATE DIALOG
// ============================================================================

export function openItemsBoxDialog(existing?: ItemsBox | null): void {
  const dialog = dialogs;
  const { body, foot } = dialog.setPanel(
    `📦 ${existing ? "Edit" : "New"} ItemsBox`,
  );

  body.innerHTML = `
    <div class="dlg-field">
      <label class="dlg-label" for="itemsbox-title">Title (multi-line ok)</label>
      <textarea id="itemsbox-title" class="dlg-input" rows="3">${
    esc(existing?.title ?? "")
  }</textarea>
    </div>
    <div class="dlg-field">
      <label class="dlg-label" for="itemsbox-text">Text Content</label>
      <textarea id="itemsbox-text" class="dlg-input" rows="6">${
    esc(existing?.content?.text ?? "")
  }</textarea>
    </div>
    <div class="dlg-field">
      <label class="dlg-label" for="itemsbox-items">Items to take (one per line: wood x 5)</label>
      <textarea id="itemsbox-items" class="dlg-input" rows="3">${
    esc(formatStacks(existing?.content?.items))
  }</textarea>
    </div>
  `;

  const titleInput = body.querySelector("#itemsbox-title") as HTMLTextAreaElement;
  const textInput = body.querySelector("#itemsbox-text") as HTMLTextAreaElement;

  const saveBtn = document.createElement("button");
  saveBtn.className = "dlg-btn is-primary";
  saveBtn.textContent = "Save";
  saveBtn.title = "Save the box";
  saveBtn.addEventListener("click", () => {
    const title = titleInput.value.trim() || "Untitled";
    const text = textInput.value;
    const items = parseStacks((body.querySelector("#itemsbox-items") as HTMLTextAreaElement).value);

    if (existing) {
      // Update existing box
      const updated: ItemsBox = {
        ...existing,
        title,
        content: { ...existing.content, text, items },
        updatedAt: Date.now(),
      };
      gameWorker.postMessage(msgToWorker.updateItemsBox({
        box: updated,
      }));
    } else {
      // Create new box
      gameWorker.postMessage(msgToWorker.createItemsBox({
        title,
        text,
        items,
      }));
    }

    dialog.close();
  });
  foot.appendChild(saveBtn);

  dialog.open();
}
