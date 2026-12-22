import {
  BuildingConfigInfo,
  dialogStateBuilding,
} from "@game-page/js/menu/dialogs/building/states.ts";

// ============================================================================
// FETCH BUILDING CONFIG LIST AND FULL CONFIGS FROM WORKER
const state = dialogStateBuilding;

export async function fetchBuildingConfigList(): Promise<BuildingConfigInfo[]> {
  try {
    if (!state.handler) throw new Error("Handler not initialized");
    const response = await state.handler.sendMessageWithResponse({
      action: "getBuildingConfigList",
    }) as { result?: { configs: BuildingConfigInfo[] } };
    return response?.result?.configs ?? [];
  } catch {
    return [];
  }
}

export async function fetchFullConfig(
  configId: string,
): Promise<object | null> {
  if (state.cachedFullConfigs[configId]) {
    return state.cachedFullConfigs[configId];
  }
  try {
    if (!state.handler) throw new Error("Handler not initialized");
    const response = await state.handler.sendMessageWithResponse({
      action: "getFullBuildingConfig",
      configId,
    }) as { result?: { config: object } };
    const config = response?.result?.config ?? null;
    if (config) state.cachedFullConfigs[configId] = config;
    return config;
  } catch {
    return null;
  }
}
