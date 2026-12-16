/**
 * Animation folders of img/asset-opti: the Row Composer exports a group of
 * the "anim" layout as a folder named after the group, lowercase, with one
 * PNG per animation (one row of the group): "Perso-Move" ->
 * perso-move/anim-1.png, anim-2.png... The Asset Manager lists such a folder
 * as one item, and its config reads it as a folder group (`src` the folder,
 * each image its `file`: assetOptiConfig.ts). Pure: browser and server.
 */
import { safeFileName } from "../core/path.ts";

const ANIM_FILE = /^anim-(\d+)\.png$/i;

/** Folder of the animations of composer group `group`: "Perso-Move" -> "perso-move". */
export const animFolderName = (group: string): string => safeFileName(group, "group").toLowerCase();

/** File of the animation at `index` (0-based): "anim-1.png". */
export const animFileName = (index: number): string => `anim-${index + 1}.png`;

/** 0-based index of an animation file ("anim-3.png" -> 2), or -1 for another name. */
export function animFileIndex(name: string): number {
  const m = ANIM_FILE.exec(name);
  return m && Number(m[1]) >= 1 ? Number(m[1]) - 1 : -1;
}

export const isAnimFileName = (name: string): boolean => animFileIndex(name) >= 0;

/** True when a folder of these PNG names is an animation folder: every one is anim-<n>.png. */
export const isAnimFolder = (pngNames: readonly string[]): boolean =>
  pngNames.length > 0 && pngNames.every(isAnimFileName);
