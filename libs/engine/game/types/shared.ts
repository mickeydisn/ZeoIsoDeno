/** Shared primitives of the game types: a point, a stack, a path tile (moved from types.ts). */

/** A path tile in the state: `true` is planks (every path of an older save). */
export type PathTile = true | "earth" | "gravel" | "stone" | "flagstone" | "asphalt" | "rail" | "erail" | "strap" | "belt";
export type PathKind = "earth" | "planks" | "gravel" | "stone" | "flagstone" | "asphalt" | "rail" | "erail" | "strap" | "belt";

export interface Point {
  x: number;
  y: number;
}

/** `n` pieces of the item `id`. */
export interface Stack {
  id: string;
  n: number;
}
