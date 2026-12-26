/**
 * The voxel cast of Iso game 2 (libs/3d/character/isoCast.ts): the label of the voxel figure
 * that stands for one of the old people. One animal a trade, the same for a woman and a man. Pure.
 */
/** How much taller than an inhabitant (P, scale.ts) the voxel cast stands, sheet px (2 are 1 screen px at zoom 1). */
export const CAST_TALLER = 9;
/** The rim baked round the voxel villagers, sheet px: a soft dark grey. */
export const VILLAGER_RIM = { color: [0x2a, 0x2a, 0x32] as const, width: 2, alpha: 140 };
/** The rim round the player, drawn by the page: px at zoom 1, as thin as the one of the villagers. */
export const PLAYER_RIM = { color: "#ffffff", width: 1 };
/** Under the player's white rim, baked: a faint dark hair, so he is seen on the snow too. */
export const PLAYER_EDGE = { color: [38, 28, 34] as const, width: 1, alpha: 110 };

export const voxLabel = (label: string): string => label.replace(/^man_astronaut_/, "vox_astronaut_").replace(/^man_([a-z]+)_[fm]_/, "vox_$1_");
