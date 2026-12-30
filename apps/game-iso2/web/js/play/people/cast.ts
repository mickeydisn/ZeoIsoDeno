/**
 * Which people Iso game 2 shows: the voxel cast (astronaut and animals), or with `?perso=ancien`
 * in the address the old ones. All that differs between the two is here. Pure.
 */
import type { SceneDir } from "../../../../../../iso-game/protocol/scene.ts";
import { PLAYER_RIM, voxLabel } from "../../../../../../libs/engine/registry/castLabels.ts";
import { PEOPLE } from "../../../../../../libs/engine/asset/isoLife/scale.ts";

export const isVoxel = (search: string): boolean => new URLSearchParams(search).get("perso") !== "ancien";
export const VOXEL = isVoxel(globalThis.location?.search ?? "");

/** The sheets' label for a `man_` label of the game; any other label is kept. */
export const castLabel = (label: string, voxel = VOXEL): string => voxel ? voxLabel(label) : label;

/**
 * The rims that make people stand out. The voxel cast: a white one round the player, drawn by the page, as thin as
 * the dark grey one baked in the villagers' sheets (libs/engine/registry/castLabels.ts). The old cast: its dark line.
 */
export const playerRim = (voxel = VOXEL): { outline: string; outlineWidth?: number } =>
  voxel ? { outline: PLAYER_RIM.color, outlineWidth: PLAYER_RIM.width } : { outline: "#22303a" };
export { VILLAGER_RIM } from "../../../../../../libs/engine/registry/castLabels.ts";

/** Frames of the walk and tiles covered in one turn of it: the feet do not slide (measured by isoCast.strideOf). */
export const WALK = VOXEL ? { frames: 6, stride: 0.53, most: 24 } : { frames: 6, stride: 0.8 * PEOPLE, most: 20 };
/** The player covers four tiles a second, more than a step can: the same turns a second in both casts. */
export const PLAYER_WALK_FPS = 16;
/** The walkers of the towns. */
export const TOWN_WALK_FPS = 13;
/** Where the goods picture goes over what is carried, by the way one is seen to face (screen px at zoom 1); null: behind the body. */
const ON_CRATE: Partial<Record<SceneDir, [number, number]>> = { E: [11, -25], SE: [9, -21], S: [2, -18], SW: [-7, -19], W: [-11, -23] };
export const goodsAt = (seen: SceneDir, voxel = VOXEL): [number, number] | null => voxel ? ON_CRATE[seen] ?? null : [0, -4];
