// ============================================================================
// SELECT A BUILDING CONFIG

import { dialogStateBuilding } from "@iso-web/js/menu/dialogs/building/states.ts";

// ============================================================================
const state = dialogStateBuilding;

export function selectBuilding(configId: string, configName?: string): void {
  state.selectedBuildingId = configId;
  if (configName) state.selectedBuildingName = configName;
  if (!state.gameWorker) throw new Error("gameWorker not initialized");
  state.gameWorker.postMessage({ action: "setBuildingConfig", configId });

  // Refresh all name displays across sub-tool cards
  const ids = [
    "building-current-name",
    "building-json-config-name",
    "building-asset-config-name",
    "building-place-name",
  ];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) el.textContent = state.selectedBuildingName || "None";
  }
}
