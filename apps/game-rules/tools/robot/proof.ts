/**
 * "Nothing given": the actions of the robot, played again from a new game, give the very same game. The replay
 * also measures the empty moments: the longest times without a useful action and without a news.
 */
import { reduce } from "../../../../libs/engine/game/state.ts";
import type { Action, GameState, Rules } from "../../../../libs/engine/game/types.ts";
import { Player } from "./player.ts";
import type { RobotWorld } from "./world.ts";

/** A stretch of game without anything, in seconds, and the age it started in. */
export interface Gap {
  from: number;
  seconds: number;
  age: number;
}

const NEWS = new Set(["built", "objectiveDone", "unlocked", "citizenArrived", "ageUp", "outingDone", "visitDone"]);

export function replay(rules: Rules, world: RobotWorld, log: Action[], difficulty?: GameState["difficulty"]) {
  let s = new Player(rules, world, difficulty).s;
  /** Without an action of the hands (walking and time passing are not one); without a news. */
  const idle: Gap[] = [], dull: Gap[] = [];
  let acted = { t: s.time, age: s.age }, news = { ...acted };
  const note = (list: Gap[], since: typeof acted) => {
    if (s.time - since.t > 30) list.push({ from: since.t, seconds: s.time - since.t, age: since.age });
    return { t: s.time, age: s.age };
  };
  for (const a of log) {
    const r = reduce(s, a, rules, world.view);
    s = r.state;
    if (a.type !== "tick" && a.type !== "move") acted = note(idle, acted);
    if (r.events.some((e) => NEWS.has(e.type))) news = note(dull, news);
  }
  return { state: s, idle, dull };
}

export const worst = (gaps: Gap[], n = 5) => [...gaps].sort((a, b) => b.seconds - a.seconds).slice(0, n);
