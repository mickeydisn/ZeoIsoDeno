/**
 * The building configs the game can place: the JSON files of
 * iso-config/generator-building/ flagged `"game": true` (the format and the
 * editor are @iso-engine/generator/building). The game worker has no disk, so
 * it fetches them from the server once at start (`loadBuildingConfs`); tests
 * and the server call `setBuildingConfs`.
 */
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { buildingSizes } from "@iso-engine/generator/building/assets/model.ts";
import { log } from "@iso-engine/core/log.ts";

export interface BuildingConfigInfo {
  id: string;
  name: string;
  description: string;
  defaultGrowLoop: number;
  defaultEndLoop: number;
  /** The config's sizes (grow steps in all; none: one, the phases' own). */
  sizes: { name: string; grow: number }[];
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
    sizes: buildingSizes(c),
  }));
}

/** The grow steps of one of config `id`'s sizes, chosen by `roll` (0..1); undefined: unknown config. */
export function rollBuildingGrow(id: string, roll: number): number | undefined {
  const cfg = confs.get(id);
  if (!cfg) return undefined;
  const sizes = buildingSizes(cfg);
  return sizes[Math.min(sizes.length - 1, Math.floor(Math.max(0, roll) * sizes.length))].grow;
}
