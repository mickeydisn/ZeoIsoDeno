/** The homes where somebody waits for want of a path: what the player has to join. Pure. */
import type { GameState } from "@iso-engine/game/types.ts";

export const cutHomes = (s: GameState): number[] =>
  [...new Set(s.citizens.filter((z) => z.job === null && z.why?.code === "no_path_home").map((z) => z.home).filter((h): h is number => h !== null))];
