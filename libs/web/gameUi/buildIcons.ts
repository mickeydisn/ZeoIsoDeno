/// <reference lib="dom" />
/**
 * The icons of the buildings (quick bar, build menu): the painted picture `build_<id>` when there is one, else the
 * photo the drawing of the game takes of its own model. The screen does not know how the world is drawn: the page
 * says it once with `useBuildModels` (3D: apps/game-3d/web/buildPhoto.ts; the iso page can give its sprites).
 */
import type { BuildDef } from "@iso-engine/game/types.ts";
import { hasPicture, iconUrl } from "./icons.ts";

export interface BuildModels {
  /** Whether the world can draw this building: without it, it is not offered. */
  has(def: BuildDef): boolean;
  /** Its picture, as an image address, or null. */
  photo(def: BuildDef): string | null;
  /** Its pictures come before the painted icons: the menu shows what will stand on the map. */
  readonly first?: boolean;
}

let models: BuildModels = { has: () => true, photo: () => null };

export function useBuildModels(m: BuildModels): void {
  models = m;
}

/** Whether the building can be placed in the world shown. */
export const canPlace = (def: BuildDef): boolean => models.has(def);

/** The icon of a building of the rules, or of the trail tool, as an image address. */
export function buildIconUrl(def: BuildDef | "path"): string {
  if (def === "path") return iconUrl("ui_path");
  const seen = models.first ? models.photo(def) : null;
  if (seen) return seen;
  if (hasPicture(`build_${def.id}`)) return iconUrl(`build_${def.id}`);
  return models.photo(def) ?? iconUrl("ui_build");
}
