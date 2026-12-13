// ============================================================================
// TYPES
// ============================================================================

import { MessageHandler } from "@iso-game/etc/handlers/messageHandler.ts";

export interface BuildingConfigInfo {
  id: string;
  name: string;
  description: string;
  defaultGrowLoop: number;
  defaultEndLoop: number;
}

// ============================================================================
// MODULE STATE
// ============================================================================
export const dialogStateBuilding = {
  gameWorker: null as Worker | null,
  handler: null as MessageHandler<any, any, any> | null,
  selectedBuildingId: "",
  selectedBuildingName: "",
  growSizeValue: 20,
  endLoopValue: 100,
  cachedFullConfigs: {} as Record<string, object>,
};

// ============================================================================
// INIT – called by the menu tab factory
// ============================================================================

export function initBuildingDialog(
  gw: Worker,
  h: MessageHandler<any, any, any>,
): void {
  dialogStateBuilding.gameWorker = gw;
  dialogStateBuilding.handler = h;
}

// ============================================================================
// GETTERS for current values
// ============================================================================

export function getSelectedBuildingId(): string {
  return dialogStateBuilding.selectedBuildingId;
}

export function getSelectedBuildingName(): string {
  return dialogStateBuilding.selectedBuildingName;
}

export function getGrowSizeValue(): number {
  return dialogStateBuilding.growSizeValue;
}
