/**
 * Which people Iso game 2 shows: the voxel cast (astronaut and animals), or with `?perso=ancien`
 * in the address the old ones. All that differs between the two is here. Pure.
 */
import { voxLabel } from "../../../../../libs/engine/registry/castLabels.ts";
import { PEOPLE } from "../../../../../libs/engine/asset/isoLife/scale.ts";

export const isVoxel = (search: string): boolean => new URLSearchParams(search).get("perso") !== "ancien";
export const VOXEL = isVoxel(globalThis.location?.search ?? "");

/** The sheets' label for a `man_` label of the game; any other label is kept. */
export const castLabel = (label: string, voxel = VOXEL): string => voxel ? voxLabel(label) : label;

/** Frames of the walk and tiles covered in one turn of it: the feet do not slide (measured by isoCast.strideOf). */
export const WALK = VOXEL ? { frames: 4, stride: 0.41 } : { frames: 6, stride: 0.8 * PEOPLE };
/** The player's trot: it covers four tiles a second, the same turns a second in both casts. */
export const PLAYER_WALK_FPS = VOXEL ? 11 : 16;
/** The walkers of the towns. */
export const TOWN_WALK_FPS = VOXEL ? 12 : 13;
