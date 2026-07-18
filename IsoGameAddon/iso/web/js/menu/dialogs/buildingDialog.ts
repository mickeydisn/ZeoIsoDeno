/**
 * Building Configuration Dialogs.
 *
 * Three dialogs matched to the four sub-tools:
 *   - openBuildingDialog()   – grid selector, just selects config
 *   - openJsonDialog(id)     – Full Configuration JSON only
 *   - openAssetDialog(id)    – Assets used in this config only
 */

import { DialogManager } from "../dialog.ts";
import { MessageHandler } from "../../../../../../IsoGame/etc/handlers/messageHandler.ts";

// ============================================================================
// TYPES
// ============================================================================

interface BuildingConfigInfo {
  id: string;
  name: string;
  description: string;
  defaultGrowLoop: number;
  defaultEndLoop: number;
}

// ============================================================================
// MODULE STATE
// ============================================================================

let gameWorker: Worker;
let handler: MessageHandler<any, any, any>;

let selectedBuildingId: string = "";
let selectedBuildingName: string = "";
let growSizeValue: number = 20;
let endLoopValue: number = 100;
let cachedFullConfigs: Record<string, object> = {};

// ============================================================================
// INIT – called by the menu tab factory
// ============================================================================

export function initBuildingDialog(gw: Worker, h: MessageHandler<any, any, any>): void {
  gameWorker = gw;
  handler = h;
}

// ============================================================================
// GETTERS for current values
// ============================================================================

export function getSelectedBuildingId(): string {
  return selectedBuildingId;
}

export function getSelectedBuildingName(): string {
  return selectedBuildingName;
}

export function getGrowSizeValue(): number {
  return growSizeValue;
}

// ============================================================================
// FETCH BUILDING CONFIG LIST AND FULL CONFIGS FROM WORKER
// ============================================================================

async function fetchBuildingConfigList(): Promise<BuildingConfigInfo[]> {
  try {
    const response = await handler.sendMessageWithResponse({
      action: "getBuildingConfigList",
    }) as { result?: { configs: BuildingConfigInfo[] } };
    return response?.result?.configs ?? [];
  } catch {
    return [];
  }
}

async function fetchFullConfig(configId: string): Promise<object | null> {
  if (cachedFullConfigs[configId]) return cachedFullConfigs[configId];
  try {
    const response = await handler.sendMessageWithResponse({
      action: "getFullBuildingConfig",
      configId,
    }) as { result?: { config: object } };
    const config = response?.result?.config ?? null;
    if (config) cachedFullConfigs[configId] = config;
    return config;
  } catch {
    return null;
  }
}

// ============================================================================
// SYNTAX HIGHLIGHT
// ============================================================================

function syntaxHighlightJson(json: string): string {
  return json.replace(
    /("(?:[^"\\]|\\.)*")\s*:/g,
    '<span style="color:#7cf;">$1</span>:',
  ).replace(
    /:\s*("(?:[^"\\]|\\.)*")/g,
    ': <span style="color:#afa;">$1</span>',
  ).replace(
    /:\s*(\d+(?:\.\d+)?)/g,
    ': <span style="color:#faa;">$1</span>',
  ).replace(
    /:\s*(true|false|null)/g,
    ': <span style="color:#aaf;">$1</span>',
  );
}

// ============================================================================
// RENDER ASSET GRID
// ============================================================================

function renderAssetPreviewGrid(
  container: HTMLElement,
  configJson: string,
): void {
  container.innerHTML = "<div style='opacity:0.6;font-size:0.8rem;'>Loading asset previews...</div>";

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
      container.innerHTML = "<div style='opacity:0.5;font-size:0.8rem;'>No specific assets referenced.</div>";
      return;
    }

    container.innerHTML = "";
    const grid = document.createElement("div");
    grid.style.cssText =
      "display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:6px;max-height:200px;overflow-y:auto;";

    for (const key of assetKeys) {
      const assetBox = document.createElement("div");
      assetBox.style.cssText =
        "display:flex;flex-direction:column;align-items:center;padding:4px;background:#333;border-radius:4px;";
      const label = document.createElement("span");
      label.textContent = key.length > 20 ? key.slice(0, 18) + ".." : key;
      label.style.cssText = "font-size:0.6rem;opacity:0.7;text-align:center;word-break:break-all;";
      assetBox.appendChild(label);
      grid.appendChild(assetBox);
    }

    container.appendChild(grid);
  } catch {
    container.innerHTML = "<div style='opacity:0.5;font-size:0.8rem;'>Could not parse config for asset preview.</div>";
  }
}

// ============================================================================
// SELECT A BUILDING CONFIG
// ============================================================================

export function selectBuilding(configId: string, configName?: string): void {
  selectedBuildingId = configId;
  if (configName) selectedBuildingName = configName;
  gameWorker.postMessage({ action: "setBuildingConfig", configId });

  // Refresh all name displays across sub-tool cards
  const ids = [
    "building-current-name",
    "building-json-config-name",
    "building-asset-config-name",
    "building-place-name",
  ];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) el.textContent = selectedBuildingName || 'None';
  }
}

// ============================================================================
// DIALOG 1: BUILDING CONFIG SELECTOR (grid)
// ============================================================================

export async function openBuildingDialog(): Promise<void> {
  const dialog = DialogManager.getInstance();
  const configs = await fetchBuildingConfigList();

  if (configs.length === 0) {
    dialog.setContent(`
      <div style="padding:20px;color:#fff;font-family:monospace;text-align:center;">
        <h2>🏡 Select Building</h2>
        <p style="opacity:0.6;">No building configurations available.</p>
        <button onclick="document.getElementById('mainDialog')?.close()" 
          style="padding:8px 16px;border:none;border-radius:4px;background:#555;color:#fff;cursor:pointer;margin-top:12px;">
          Close
        </button>
      </div>
    `);
    dialog.open(true);
    return;
  }

  dialog.setContent(`
    <div style="display:flex;flex-direction:column;gap:12px;padding:16px;color:#fff;font-family:monospace;">
      <h2 style="margin:0;font-size:1.2rem;">🏡 Select Building</h2>
      <div id="building-config-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;"></div>
      <button id="building-dialog-close" style="padding:8px 16px;border:none;border-radius:4px;background:#555;color:#fff;cursor:pointer;align-self:center;width:100px;">Close</button>
    </div>
  `);

  const gridEl = dialog.getElement()?.querySelector("#building-config-grid") as HTMLElement;
  if (!gridEl) return;

  for (const config of configs) {
    const card = document.createElement("div");
    card.style.cssText = `
      display:flex;flex-direction:column;gap:4px;padding:10px;border-radius:6px;
      cursor:pointer;background:${config.id === selectedBuildingId ? '#4a7' : '#333'};
      border:1px solid ${config.id === selectedBuildingId ? '#6c9' : '#555'};
      transition:background 0.2s;
    `;
    card.dataset.configId = config.id;

    const nameEl = document.createElement("strong");
    nameEl.textContent = config.name;
    nameEl.style.cssText = "font-size:0.95rem;";
    card.appendChild(nameEl);

    const descEl = document.createElement("span");
    descEl.textContent = config.description.length > 60
      ? config.description.slice(0, 60) + "…"
      : config.description;
    descEl.style.cssText = "font-size:0.75rem;opacity:0.7;";
    card.appendChild(descEl);

    // Click: simply select the config and close — no detail dialog
    card.addEventListener("click", () => {
      selectBuilding(config.id, config.name);
      dialog.close();
    });

    gridEl.appendChild(card);
  }

  const closeBtn = dialog.getElement()?.querySelector("#building-dialog-close") as HTMLElement;
  closeBtn?.addEventListener("click", () => dialog.close());

  dialog.open(true);
}

// ============================================================================
// DIALOG 2: FULL CONFIGURATION JSON only
// ============================================================================

export async function openJsonDialog(configId: string): Promise<void> {
  const dialog = DialogManager.getInstance();

  const container = document.createElement("div");
  container.style.cssText =
    "display:flex;flex-direction:column;gap:12px;padding:16px;color:#fff;font-family:monospace;max-height:80vh;overflow-y:auto;";

  const header = document.createElement("h2");
  header.textContent = "📄 Full Configuration JSON";
  header.style.cssText = "margin:0;font-size:1.2rem;";
  container.appendChild(header);

  const jsonPreview = document.createElement("pre");
  jsonPreview.style.cssText =
    "background:#1a1a1a;border:1px solid #333;border-radius:4px;padding:8px;overflow:auto;max-height:70vh;font-size:0.75rem;line-height:1.3;text-align:left;";
  const fullConfig = await fetchFullConfig(configId);
  if (fullConfig) {
    jsonPreview.innerHTML = syntaxHighlightJson(JSON.stringify(fullConfig, null, 2));
  } else {
    jsonPreview.textContent = "No config data available.";
  }
  container.appendChild(jsonPreview);

  const closeBtn = document.createElement("button");
  closeBtn.textContent = "Close";
  closeBtn.style.cssText =
    "padding:8px 16px;border:none;border-radius:4px;background:#555;color:#fff;cursor:pointer;align-self:center;width:100px;";
  closeBtn.addEventListener("click", () => dialog.close());
  container.appendChild(closeBtn);

  dialog.setContent("");
  dialog.getElement()?.appendChild(container);
  dialog.open(true);
}

// ============================================================================
// DIALOG 3: ASSETS used in config only
// ============================================================================

export async function openAssetDialog(configId: string): Promise<void> {
  const dialog = DialogManager.getInstance();

  const container = document.createElement("div");
  container.style.cssText =
    "display:flex;flex-direction:column;gap:12px;padding:16px;color:#fff;font-family:monospace;max-height:80vh;overflow-y:auto;";

  const header = document.createElement("h2");
  header.textContent = "🎨 Assets in Configuration";
  header.style.cssText = "margin:0;font-size:1.2rem;";
  container.appendChild(header);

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

  const closeBtn = document.createElement("button");
  closeBtn.textContent = "Close";
  closeBtn.style.cssText =
    "padding:8px 16px;border:none;border-radius:4px;background:#555;color:#fff;cursor:pointer;align-self:center;width:100px;";
  closeBtn.addEventListener("click", () => dialog.close());
  container.appendChild(closeBtn);

  dialog.setContent("");
  dialog.getElement()?.appendChild(container);
  dialog.open(true);
}