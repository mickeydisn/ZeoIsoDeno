// ============================================================================
// SELECT A BUILDING CONFIG

import { dialogStateBuilding } from "@game-page/js/menu/dialogs/building/states.ts";
import { msgToWorker } from "@iso-game/protocol/index.ts";

// ============================================================================
const state = dialogStateBuilding;

export function selectBuilding(configId: string, configName?: string): void {
  state.selectedBuildingId = configId;
  if (configName) state.selectedBuildingName = configName;
  if (!state.gameWorker) throw new Error("gameWorker not initialized");
  state.gameWorker.postMessage(msgToWorker.setBuildingConfig({ configId }));

  // Refresh all name displays across sub-tool cards
  const ids = [
    "building-place-name",
  ];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) el.textContent = state.selectedBuildingName || "None";
  }
}
