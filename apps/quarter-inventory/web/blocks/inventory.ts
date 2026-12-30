/**
 * What the inventory shows, computed from the game rules and the building configs: the quarters, their blocks (each
 * once), the shapes and tiles of the cut ones and the others seen from their four turns. Nothing here names a block: a kind added to the code shows up by itself.
 * No DOM: the pictures are made by main.ts from these layouts. This file only gathers the parts.
 */
export { GROUPS, OLD_SORTS, type Configs, type Quarter, quartersOf, type Sort, SORTS, typeName } from "./quarters.ts";
export { turnedLayout } from "./laid.ts";
export { type Block, blocksOfQuarter, type Gift } from "./blocks.ts";
export * from "./entries.ts";
export * from "./cut.ts";
export * from "./placing.ts";
