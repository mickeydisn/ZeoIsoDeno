/**
 * The voxel cast of Iso game 2 (libs/3d/character/isoCast.ts): the label of the voxel figure
 * that stands for one of the old people. One animal a trade, the same for a woman and a man. Pure.
 */
/** The rim baked round the voxel villagers, sheet px (2 sheet px are 1 screen px at zoom 1; thinner than the player's): soft cream. */
export const VILLAGER_RIM = { color: [0xf6, 0xe7, 0xc1] as const, width: 3, alpha: 245 };
/** The rim round the player, drawn by the page: px at zoom 1, never under `least` on screen. */
export const PLAYER_RIM = { color: "#ffffff", width: 2 };
/** Under the player's white rim, baked: a faint dark hair, so he is seen on the snow too. */
export const PLAYER_EDGE = { color: [38, 28, 34] as const, width: 1, alpha: 110 };

export const voxLabel = (label: string): string => label.replace(/^man_astronaut_/, "vox_astronaut_").replace(/^man_([a-z]+)_[fm]_/, "vox_$1_");
