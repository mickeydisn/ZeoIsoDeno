/**
 * Building Configuration Dialogs.
 *
 * Three dialogs matched to the four sub-tools:
 *   - openBuildingDialog()   – grid selector, just selects config
 *   - openJsonDialog(id)     – Full Configuration JSON only
 */

import { DialogManager } from "@iso-web/js/menu/dialog.ts";
import { WcConfTile } from "@iso-game/map/generator/wcBuilding2/wcAbstractBuildConf.ts";
import { fetchFullConfig } from "@iso-web/js/menu/dialogs/building/fetch.ts";
import { syntaxHighlightJson } from "@iso-web/js/menu/dialogs/building/utils.ts";
import { dialogStateBuilding } from "@iso-web/js/menu/dialogs/building/states.ts";

const state = dialogStateBuilding;

// ============================================================================
// DIALOG 2: FULL CONFIGURATION JSON only
// ============================================================================

export async function openJsonDialog(configId: string): Promise<void> {
  const dialog = DialogManager.getInstance();

  const container = document.createElement("div");
  container.style.cssText = ` 
    display:flex;
    flex-direction:column;
    gap:12px;
    padding:16px;
    color:#fff;
    font-family:monospace;
    max-height:80vh;
    overflow-y:auto;
  `;
  // Header
  const header = document.createElement("h2");
  header.textContent = "📄 Full Configuration JSON";
  header.style.cssText = "margin:0;font-size:1.2rem;";
  container.appendChild(header);

  // Fetch the full config data
  const fullConfig: Record<any, any> | null = await fetchFullConfig(configId);
  const faceContainer = itemsFace(fullConfig);
  container.appendChild(faceContainer);

  // Load Image Previews for Assets

  let currentBlobUrl: string | null = null;

  faceContainer.querySelectorAll("li.images-item").forEach((item) => {
    const imageName = item.getAttribute("data-image-name") || "";
    if (!state.handler) return;
    state.handler.sendMessageWithResponse({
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
    /*
    item.addEventListener("click", () => {
      gameWorker.postMessage({
        action: "setActiveAsset",
        assetId: imageName + "_NE",
      });
      onSelect();
    });
    */
  });

  // JSON Preview

  const jsonPreview = document.createElement("pre");
  jsonPreview.style.cssText =
    "background:#1a1a1a;border:1px solid #333;border-radius:4px;padding:8px;overflow:auto;min-height: 70vh;max-height:70vh;font-size:0.75rem;line-height:1.3;text-align:left;";
  if (fullConfig) {
    jsonPreview.innerHTML = syntaxHighlightJson(
      JSON.stringify(fullConfig, null, 2),
    );
  } else {
    jsonPreview.textContent = "No config data available.";
  }
  container.appendChild(jsonPreview);

  // Close Button
  const closeBtn = document.createElement("button");
  closeBtn.textContent = "Close";
  closeBtn.style.cssText =
    "padding:8px 16px;border:none;border-radius:4px;background:#555;color:#fff;cursor:pointer;align-self:center;width:100px;";
  closeBtn.addEventListener("click", () => dialog.close());
  container.appendChild(closeBtn);

  // Set content and open dialog
  dialog.setContent("");
  dialog.getElement()?.appendChild(container);
  dialog.open(true);
}

// ============================================================================
// ============================================================================

function itemsFace(fullConfig: Record<any, any> | null): HTMLElement {
  // Face list
  const faceContainer = document.createElement("div");
  faceContainer.style.cssText = ` 
    display: flex;
    flex-direction: column;
    row-gap: 2rem;
    column-gap: 2rem;
    justify-content: center;
  `;
  type WcConfTileGroup = WcConfTile & { groupTag: string };

  const fullConfigFaceList: WcConfTile[] = fullConfig?.["listFaceKey"] || [];
  const groupTilesList: WcConfTileGroup[] = fullConfigFaceList
    .map((face: WcConfTile) => {
      const groupTag = [
        ...new Set(
          face
            .face.map((f) => f?.split("_")[0] || "")
            .filter((f) => f !== "" && f !== "null")
            .sort((a, b) => a.localeCompare(b)),
        ),
      ].join("-");
      return {
        ...face,
        groupTag: groupTag || "Unknown",
      };
    });

  const entriesGroup: [string, WcConfTileGroup[]][] = Object.entries(
    groupTilesList.reduce(
      (acc: Record<string, WcConfTileGroup[]>, face: WcConfTileGroup) => {
        if (!acc[face.groupTag]) {
          acc[face.groupTag] = [];
        }
        acc[face.groupTag].push(face);
        return acc;
      },
      {},
    ),
  );
  entriesGroup.forEach(([name, group]: [string, WcConfTileGroup[]]) => {
    const groupContainer = document.createElement("div");
    groupContainer.style.cssText = `
      display: flex;
      flex-direction: row;
      gap: 0.5rem;
      align-items: center;
    `;

    const groupTitle = document.createElement("strong");
    groupTitle.textContent = name;
    groupTitle.style.cssText = `
      font-size: 0.9rem;
      color: #7cf;
    `;
    groupContainer.appendChild(groupTitle);

    group.forEach((face: WcConfTile) => {
      const faceItem = itemOneFace(face);
      groupContainer.appendChild(faceItem);
    });

    faceContainer.appendChild(groupContainer);
  });
  /*
  fullConfigFaceList.forEach((face: WcConfTile) => {
    const faceItem = itemOneFace(face);
    faceContainer.appendChild(faceItem);
  });
  */
  return faceContainer;
}
// ============================================================================
// ============================================================================

function itemOneFace(face: WcConfTile) {
  const faceItem = document.createElement("div");

  const boxColor = face.color
    ? `rgb( ${face.color[0]}, ${face.color[1]}, ${face.color[2]})`
    : "#333";
  const boxShadowColor = face.isFrise
    ? "box-shadow: inset 0em 0em  0px  2px #009;"
    : "";
  faceItem.style.cssText = `
      display: flex;
      flex-direction: column;
      padding:2rem;
      justify-content: flex-end;
      align-items: center;
      overflow: hidden;
      background:${boxColor};
      border-radius:4px;
      font-size:0.75rem;
      opacity:0.8;
      width: 6rem;
      height: 6rem;
      position: relative;
      border:2px solid ${face.allowMove ? "#0000" : "#900"};
      transform: scaleY(0.6667) rotate(45deg);
      ${boxShadowColor}
    `;

  // ----------------------------
  const faceLinkColor = (faceKey: string) => {
    if (faceKey.indexOf("_l") > 0) return "#666";
    if (faceKey.indexOf("_r") > 0) return "#BBB";
    if (faceKey.indexOf("_in") > 0) return "#0f9";
    if (faceKey.indexOf("_out") > 0) return "#f90";
    return "#960";
  };

  const faceBoxStyle = `
      position:absolute;
      justify-content: center;
      align-items: center;
      display:flex;
      color:#AAA;
    `.replace(/\s+/g, " ").trim();

  const face0Style = `
      background:${faceLinkColor(face.face[0] || "")};
      height:100%;
      width:.5em;
      top: 0px;
      left: 5px;
      -webkit-writing-mode: vertical-lr;
    `.replace(/\s+/g, " ").trim();

  const face1Style = `
      background:${faceLinkColor(face.face[1] || "")};
      height:.5em;
      width: 100%;
      top: 5px;
      left: 0px;
    `.replace(/\s+/g, " ").trim();

  const face2Style = `
      background:${faceLinkColor(face.face[2] || "")};
      height:100%;
      width:.5em;
      top: 0px;
      right: 5px;
      -webkit-writing-mode: vertical-lr;
    `.replace(/\s+/g, " ").trim();

  const face3Style = `
      background:${faceLinkColor(face.face[3] || "")};
      height:.5em;
      width: 100%;
      bottom: 5px;
      left: 0px;
    `.replace(/\s+/g, " ").trim();

  const facesBox = `
      <span style="${faceBoxStyle} ${face0Style}">${face.face[0]}</span>
      <span style="${faceBoxStyle} ${face1Style}">${face.face[1]}</span>
      <span style="${faceBoxStyle} ${face2Style}">${face.face[2]}</span>
      <span style="${faceBoxStyle} ${face3Style}">${face.face[3]}</span>
    
    `;

  const assetObj = face.assets?.[0] ?? null;
  const assetImg = face.empty
    ? `
     <span style="color:#fc7;">Empty</span>
      `
    : `
      <li class="images-item" data-image-name="${assetObj?.key}">
        <span>${assetObj?.key}</span>
      </li>
    `;

  faceItem.innerHTML = `
      ${facesBox}
      <span style="${faceBoxStyle} color:#afa; top: 5px; right: 5px;">${face.weight}</span>
      ${assetImg}
    `;

  return faceItem;
}
