/**
 * "Nothing given": the actions of the robot, played again from a new game, give the very same game. The replay
 * also measures the empty moments: the longest times without a useful action and without a news.
 */
import { reduce } from "../../../../libs/engine/game/state.ts";
import type { Action, GameState, Rules } from "../../../../libs/engine/game/types.ts";
import { Player } from "../../../../libs/server/play/player.ts";
import type { RobotWorld } from "../../../../libs/server/play/world.ts";

/** A stretch of game without anything, in seconds, and the age it started in. */
export interface Gap {
  from: number;
  seconds: number;
  age: number;
}

const NEWS = new Set(["built", "objectiveDone", "unlocked", "citizenArrived", "ageUp", "outingDone", "visitDone"]);

/** Where a replay done in pieces stands: the actions already played and what they gave. */
export interface ReplayMark {
  next: number;
  state: GameState;
  idle: Gap[];
  dull: Gap[];
  acted: { t: number; age: number };
  news: { t: number; age: number };
}

export interface ReplayOptions {
  difficulty?: GameState["difficulty"];
  from?: ReplayMark;
  /** Asked now and then: true stops there (`next` below the length of the log). */
  stop?: () => boolean;
}

export function replay(rules: Rules, world: RobotWorld, log: Action[], o: ReplayOptions = {}): ReplayMark {
  let s = o.from?.state ?? new Player(rules, world, o.difficulty).s;
  /** Without an action of the hands (walking and time passing are not one); without a news. */
  const idle: Gap[] = o.from?.idle ?? [], dull: Gap[] = o.from?.dull ?? [];
  let acted = o.from?.acted ?? { t: s.time, age: s.age }, news = o.from?.news ?? { ...acted };
  let next = o.from?.next ?? 0;
  const note = (list: Gap[], since: typeof acted) => {
    if (s.time - since.t > 30) list.push({ from: since.t, seconds: s.time - since.t, age: since.age });
    return { t: s.time, age: s.age };
  };
  for (; next < log.length; next++) {
    if (next % 500 === 0 && next !== o.from?.next && o.stop?.()) break;
    const a = log[next];
    const r = reduce(s, a, rules, world.view);
    s = r.state;
    if (a.type !== "tick" && a.type !== "move") acted = note(idle, acted);
    if (r.events.some((e) => NEWS.has(e.type))) news = note(dull, news);
  }
  return { next, state: s, idle, dull, acted, news };
}

export const worst = (gaps: Gap[], n = 5) => [...gaps].sort((a, b) => b.seconds - a.seconds).slice(0, n);
