/** Voxel Rigger: what undo / redo keeps (the 4 frames and the character), and how it goes back (no DOM, no three.js). */
import type { AppearanceConfig, Pose } from "../../../../libs/3d/character/types.ts";

export interface RigState {
  species: string;
  preset: string;
  frames: Pose[];
  palette: AppearanceConfig["palette"];
  parts: AppearanceConfig["parts"];
  styles: AppearanceConfig["styles"];
  round: AppearanceConfig["round"];
}

export function rigState(cfg: AppearanceConfig, preset: string, frames: Pose[]): RigState {
  const { species, palette, parts, styles, round } = cfg;
  return { species, preset, frames, palette, parts, styles, round };
}

/** Puts the character of `state` back into `cfg` (the frames and the preset are the caller's). */
export function restoreLook(cfg: AppearanceConfig, state: RigState): void {
  const { species, palette, parts, styles, round } = state;
  Object.assign(cfg, { species, palette, parts, styles, round });
}
