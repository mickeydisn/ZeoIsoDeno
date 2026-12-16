/**
 * Asset selection dialog — group list + image picker.
 */

import { DialogManager } from "../dialog.ts";
import type { ScreenMessageHandler } from "@iso-web/js/screen/index.ts";
import { msgToWorker } from "@iso-game/protocol/index.ts";

// ============================================================================
// MODULE STATE
// ============================================================================

let gameWorker: Worker;
let handlers: ScreenMessageHandler;

let assetGroups: Array<{ mgroup: string; group: string; images: string[] }> =
  [];
let assetGroupSelected: { group: string; images: string[] } | null = null;

// ============================================================================
// INIT
// ============================================================================

export function initAssetDialog(
  gw: Worker,
  h: ScreenMessageHandler,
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
  // Build mgroup -> groups map
  const mGroupMap = new Map<
    string,
    Array<{ group: string; images: string[] }>
  >();
  for (const g of assetGroups) {
    const list = mGroupMap.get(g.mgroup) ?? [];
    list.push({ group: g.group, images: g.images });
    mGroupMap.set(g.mgroup, list);
  }
  const mGroups = [...mGroupMap.keys()].sort();

  const s = `
    <ul class="asset-mgroup-list">
      ${mGroups
        .map(
          (mgroup, i) => `
        <li class="asset-mgroup-item">
          <input
            type="checkbox"
            id="asset-mgroup-cb-${i}"
            class="asset-mgroup-cb"
            data-mgroup-name="${mgroup}"
          />
          <label for="asset-mgroup-cb-${i}" class="asset-mgroup-label">
            ${mgroup}
          </label>
          <ul class="asset-group-sub-list">
            ${mGroupMap
              .get(mgroup)!
              .map(
                (group) => `
              <li class="asset-group-item" data-mgroup-name="${mgroup}" data-group-name="${group.group}">
                <button class="select-btn" type="button">
                  ${group.group} (${group.images.length})
                </button>
              </li>
            `
              ).join("")}
          </ul>
        </li>
      `
        )
        .join("")}
    </ul>
  `;

  el.innerHTML = s;

  // select a group inside an mgroup
  el.querySelectorAll("li.asset-group-item").forEach((li) => {
    li.addEventListener("click", (e) => {
      const mgroupName =
        (e.currentTarget as HTMLElement).dataset.mgroupName || "";
      const groupName =
        (e.currentTarget as HTMLElement).getAttribute("data-group-name") || "";
      const group = assetGroups.find(
        (g) => g.mgroup === mgroupName && g.group === groupName,
      );
      assetGroupSelected = group || null;
      onImageSelect(assetGroupSelected?.images[0] || "");
    });
  });

  // hidden checkbox trick: only one mgroup open at a time, all closed by default
  el.querySelectorAll<HTMLInputElement>("input.asset-mgroup-cb").forEach(
    (cb) => {
    cb.addEventListener("change", () => {
      if (cb.checked) {
        el.querySelectorAll<HTMLInputElement>(
          "input.asset-mgroup-cb",
        ).forEach((other) => {
          if (other !== cb) other.checked = false;
        });
      }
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
      gameWorker.postMessage(msgToWorker.setActiveAsset({
        assetId: imageName + "_NE",
      }));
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
  const { body } = dialogMgr.setPanel("🖼️ Select Asset", { fill: true });
  body.innerHTML = `
    <div id="dialog-tool-asset">
      <div id="dialog-tool-asset-group-list"></div>
      <div id="dialog-tool-asset-image-list"></div>
    </div>
  `;
  dialogMgr.open();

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
