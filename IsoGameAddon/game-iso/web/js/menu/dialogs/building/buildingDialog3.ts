/**
 * Building Configuration Dialogs.
 *
 * Three dialogs matched to the four sub-tools:
 *   - openBuildingDialog()   – grid selector, just selects config
 *   - openJsonDialog(id)     – Full Configuration JSON only
 *   - openAssetDialog(id)    – Assets used in this config only
 */

import { DialogManager } from "@iso-web/js/menu/dialog.ts";
import { fetchFullConfig } from "@iso-web/js/menu/dialogs/building/fetch.ts";

// ============================================================================
// DIALOG 3: ASSETS used in config only
// ============================================================================

export async function openAssetDialog(configId: string): Promise<void> {
  const dialog = DialogManager.getInstance();

  const { body: container } = dialog.setPanel("🎨 Assets in Configuration");

  const assetGrid = document.createElement("div");
  assetGrid.style.cssText =
    "border:1px dashed #444;border-radius:4px;padding:8px;min-height:60px;";
  const fullConfig = await fetchFullConfig(configId);
  if (fullConfig) {
    renderAssetPreviewGrid(assetGrid, JSON.stringify(fullConfig, null, 2));
  } else {
    renderAssetPreviewGrid(assetGrid, "{}");
  }
  container.appendChild(assetGrid);

  dialog.open();
}



// ============================================================================
// RENDER ASSET GRID
// ============================================================================

function renderAssetPreviewGrid(
  container: HTMLElement,
  configJson: string,
): void {
  container.innerHTML =
    "<div style='opacity:0.6;font-size:0.8rem;'>Loading asset previews...</div>";

  try {
    const parsed = JSON.parse(configJson);
    const assetKeys = new Set<string>();

    if (parsed.startTileOptions) {
      for (const tile of parsed.startTileOptions) {
        if (tile.assets) {
          for (const asset of tile.assets) {
            const key = (asset.key || "") + (asset.sufix || "");
            if (key) assetKeys.add(key);
          }
        }
      }
    }
    if (parsed.listTileOptions) {
      for (const tile of parsed.listTileOptions) {
        if (tile.assets) {
          for (const asset of tile.assets) {
            const key = (asset.key || "") + (asset.sufix || "");
            if (key) assetKeys.add(key);
          }
        }
      }
    }

    if (assetKeys.size === 0) {
      container.innerHTML =
        "<div style='opacity:0.5;font-size:0.8rem;'>No specific assets referenced.</div>";
      return;
    }

    container.innerHTML = "";
    const grid = document.createElement("div");
    grid.style.cssText =
      "display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:6px;";

    for (const key of assetKeys) {
      const assetBox = document.createElement("div");
      assetBox.style.cssText =
        "display:flex;flex-direction:column;align-items:center;padding:4px;background:#333;border-radius:4px;";
      const label = document.createElement("span");
      label.textContent = key.length > 20 ? key.slice(0, 18) + ".." : key;
      label.style.cssText =
        "font-size:0.6rem;opacity:0.7;text-align:center;word-break:break-all;";
      assetBox.appendChild(label);
      grid.appendChild(assetBox);
    }

    container.appendChild(grid);
  } catch {
    container.innerHTML =
      "<div style='opacity:0.5;font-size:0.8rem;'>Could not parse config for asset preview.</div>";
  }
}

