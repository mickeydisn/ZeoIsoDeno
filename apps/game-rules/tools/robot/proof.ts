/** "Nothing given": the actions of the robot, played again from a new game, must give the very same game. */
import { serialize } from "../../../../libs/engine/game/save.ts";
import { reduce } from "../../../../libs/engine/game/state.ts";
import type { Action, GameState, Rules } from "../../../../libs/engine/game/types.ts";
import { Player } from "./player.ts";
import type { RobotWorld } from "./world.ts";

export function sameGame(rules: Rules, world: RobotWorld, log: Action[], end: GameState, difficulty?: GameState["difficulty"]): boolean {
  let s = new Player(rules, world, difficulty).s;
  for (const a of log) s = reduce(s, a, rules, world.view).state;
  return serialize(s) === serialize(end);
}
