/** What the rules ask of the two who have hands, the player and the mayor of a game (self.ts): where they are, what they hold. Pure. */
import { count, remove } from "../goods/inventory.ts";
import type { GameState, Point } from "../types.ts";

/** Those who see and are seen: the player, and the mayor while he is out. */
export const bodies = (s: GameState): Point[] => [...(s.player ? [s.player] : []), ...(s.mayor?.self && s.mayor.mode !== "off" ? [s.mayor.self.at] : [])];

/** Pieces of `item` in his bag. */
export const mayorHolds = (s: GameState, item: string): number => s.mayor?.self ? count(s.mayor.self.bag, item) : 0;

/** Takes one piece out of the player's bag, else out of the mayor's. */
export function takeOne(s: GameState, item: string): void {
  if (count(s.inventory, item) >= 1 || !s.mayor?.self) s.inventory = remove(s.inventory, item, 1)!;
  else s.mayor.self.bag = remove(s.mayor.self.bag, item, 1)!;
}
