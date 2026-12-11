/**
 * Asset selection dialog — group list + image picker.
 */

import { DialogManager } from "../dialog.ts";
import { MessageHandler } from "../../../../../../IsoGame/etc/handlers/messageHandler.ts";

// ============================================================================
// MODULE STATE
// ============================================================================

let gameWorker: Worker;
let handlers: MessageHandler<any, any, any>;

let assetGroups: Array<{ mgroup: string; group: string; images: string[] }> =
  [];
let assetGroupSelected: { group: string; images: string[] } | null = null;

// ============================================================================
// INIT
// ============================================================================

export function initAssetDialog(
  gw: Worker,
  h: MessageHandler<any, any, any>,
): void {
  gameWorker = gw;
  handlers = h;
}

export function setAssetGroups(
  groups: Array<
    { mgroup: string; group: string; imgType: string; images: string[] }
  >,
): void {
  assetGroups = groups;
  if (groups.length > 0) {
    assetGroupSelected = groups[0];
  }
}

// ============================================================================
// INTERNAL: group list renderer
// ============================================================================

function renderGroupList(
  el: HTMLElement,
  onImageSelect: (imageName: string) => void,
): void {
  const mGroup = [...new Set(assetGroups.map((g) => g.mgroup))].sort();

  const s = `
    <ul>
      ${
    mGroup.map((mgroup) => `
        <li class="group-item" data-mgroup-name="${mgroup}">
          <button class="select-btn">${mgroup} </button>
        </li>
      `).join("")
  }
    </ul>
  `;

  el.innerHTML = `
    ${s}
    <ul>
      ${
    assetGroups.map((group) => `
        <li class="group-item" data-group-name="${group.group}">
          <button class="select-btn">${group.group} (${group.images.length})</button>
        </li>
      `).join("")
  }
    </ul>
  `;

  el.querySelectorAll("li.group-item").forEach((li) => {
    li.addEventListener("click", (e) => {
      const groupName =
        (e.currentTarget as HTMLElement).getAttribute("data-group-name") || "";
      const group = assetGroups.find((g) => g.group === groupName);
      assetGroupSelected = group || null;
      onImageSelect(assetGroupSelected?.images[0] || "");
    });
  });
}

// ============================================================================
// INTERNAL: images list renderer
// ============================================================================

function renderImagesList(
  el: HTMLElement,
  onSelect: (imageName: string) => void,
): void {
  if (!assetGroupSelected) return;

  el.innerHTML = `
    <ul>
      ${
    assetGroupSelected.images.map((image) => `
        <li class="images-item" data-image-name="${image}">
          <span>${image}</span>
        </li>
      `).join("")
  }
    </ul>
  `;

  let currentBlobUrl: string | null = null;

  el.querySelectorAll("li.images-item").forEach((item) => {
    const imageName = item.getAttribute("data-image-name") || "";

    handlers.sendMessageWithResponse({
      action: "getAsset",
      assetId: imageName + "_NE",
    }).then((data: any) => {
      const newUrl = data?.result?.blobUrl;
      if (!newUrl) return;

      const img = new Image();
      img.onload = () => {
        if (currentBlobUrl) URL.revokeObjectURL(currentBlobUrl);
        currentBlobUrl = newUrl;
      };
      img.src = newUrl;
      img.classList.add("asset-preview-img");
      item.innerHTML = "";
      item.appendChild(img);
    });

    item.addEventListener("click", () => {
      gameWorker.postMessage({
        action: "setActiveAsset",
        assetId: imageName + "_NE",
      });
      onSelect(imageName);
    });
  });
}

// ============================================================================
// OPEN ASSET SELECTION DIALOG
// ============================================================================

export function openAssetDialog(
  onSelect: (imageName: string) => void,
): void {
  const dialogMgr = DialogManager.getInstance();
  dialogMgr.open();
  dialogMgr.setContent(`
    <div id="dialog-tool-asset">
      <div id="dialog-tool-asset-group-list"></div>
      <div id="dialog-tool-asset-image-list"></div>
    </div>
  `);

  const elGroup = dialogMgr.getElement()?.querySelector(
    "#dialog-tool-asset-group-list",
  ) as HTMLElement;
  renderGroupList(elGroup, (imageName) => {
    const elImages = dialogMgr.getElement()?.querySelector(
      "#dialog-tool-asset-image-list",
    ) as HTMLElement;
    renderImagesList(elImages, (selectedImageName) => {
      dialogMgr.close();
      onSelect(selectedImageName);
    });
  });

  const elImages = dialogMgr.getElement()?.querySelector(
    "#dialog-tool-asset-image-list",
  ) as HTMLElement;
  renderImagesList(elImages, (selectedImageName) => {
    dialogMgr.close();
    onSelect(selectedImageName);
  });
}

export { assetGroups, assetGroupSelected };
