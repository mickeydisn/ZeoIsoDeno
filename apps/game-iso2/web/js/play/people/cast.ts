/** The people Iso game 2 shows: the voxel cast (astronaut and animals) under the game's `man_` labels. Pure. */
import type { SceneBeam, SceneDir } from "../../../../../../iso-game/protocol/scene.ts";
import { PLAYER_RIM, voxLabel } from "../../../../../../libs/engine/registry/castLabels.ts";

/** The sheets' label for a `man_` label of the game; any other label is kept. */
export const castLabel = voxLabel;

/**
 * The rim that makes the player stand out: a white one, drawn by the page, as thin as the dark grey one baked in the
 * villagers' sheets (libs/engine/registry/castLabels.ts).
 */
export const playerRim = (): { outline: string; outlineWidth: number } => ({ outline: PLAYER_RIM.color, outlineWidth: PLAYER_RIM.width });
export { VILLAGER_RIM } from "../../../../../../libs/engine/registry/castLabels.ts";

/** Frames of the walk and tiles covered in one turn of it: the feet do not slide (measured by isoCast.strideOf). */
export const WALK = { frames: 6, stride: 0.53, most: 24 };
/** What the player and the mayor carry at night: a small soft light, at the height of the hand. */
export const LANTERN: SceneBeam = { yaw: 0, ahead: 0, up: 1.5, r: 2, color: "#ffb866" };

/** The player covers four tiles a second, more than a step can. */
export const PLAYER_WALK_FPS = 16;
/** The walkers of the towns. */
export const TOWN_WALK_FPS = 13;
/** Where the goods picture goes over what is carried, by the way one is seen to face (screen px at zoom 1); null: behind the body. */
const ON_CRATE: Partial<Record<SceneDir, [number, number]>> = { E: [11, -25], SE: [9, -21], S: [2, -18], SW: [-7, -19], W: [-11, -23] };
export const goodsAt = (seen: SceneDir): [number, number] | null => ON_CRATE[seen] ?? null;
