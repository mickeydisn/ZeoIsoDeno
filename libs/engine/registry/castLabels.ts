/**
 * The voxel cast of Iso game 2 (libs/3d/character/isoCast.ts): the label of the voxel figure
 * that stands for one of the old people. One animal a trade, the same for a woman and a man. Pure.
 */
export const voxLabel = (label: string): string => label.replace(/^man_astronaut_/, "vox_astronaut_").replace(/^man_([a-z]+)_[fm]_/, "vox_$1_");
