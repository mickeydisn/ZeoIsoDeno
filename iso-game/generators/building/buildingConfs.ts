/**
 * The building configs the game can place: the JSON files of
 * iso-config/generator-building/ flagged `"game": true` (the format and the
 * editor are @iso-engine/generator/building). The game worker has no disk, so
 * it fetches them from the server once at start (`loadBuildingConfs`); tests
 * and the server call `setBuildingConfs`.
 */
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { log } from "@iso-engine/core/log.ts";

export interface BuildingConfigInfo {
  id: string;
  name: string;
  description: string;
  defaultGrowLoop: number;
  defaultEndLoop: number;
}

const confs = new Map<string, BuildingConfig>();

/** Replaces the known configs by the `game` ones among `list`. */
export function setBuildingConfs(list: BuildingConfig[]): void {
  confs.clear();
  for (const raw of list) {
    if (!raw.game) continue;
    const cfg = normalizeConfig(structuredClone(raw));
    confs.set(cfg.id, cfg);
  }
}

/** Fetches every config from the building editor's API. Keeps the old ones when the server cannot answer. */
export async function loadBuildingConfs(baseUrl: string): Promise<void> {
  try {
    const get = async (path: string) => {
      const response = await fetch(
        `${baseUrl}/generator-building/api/configs${path}`,
      );
      if (!response.ok) throw new Error(`status ${response.status}`);
      return await response.json();
    };
    const names = await get("") as string[];
    const list = await Promise.all(
      names.map((name) => get(`/${name}`) as Promise<BuildingConfig>),
    );
    setBuildingConfs(list);
  } catch (e) {
    log.warn("[Building] building configs not loaded:", e);
  }
}

export function getBuildingConfig(id: string): BuildingConfig | undefined {
  return confs.get(id);
}

export function hasBuildingConfig(id: string): boolean {
  return confs.has(id);
}

export function getBuildingConfigList(): BuildingConfigInfo[] {
  return [...confs.values()].map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description ?? "",
    defaultGrowLoop: c.growLoopCount,
    defaultEndLoop: c.endLoopMax,
  }));
}
