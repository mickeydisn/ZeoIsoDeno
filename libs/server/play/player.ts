/**
 * The robot of the tests: the hands of the mayor (libs/engine/game/mayor/hands.ts) as the player of a game of its own.
 * What takes time is played at once, second by second.
 */
import { CopyHands } from "../../engine/game/mayor/act/port.ts";
import type { Hands } from "../../engine/game/mayor/act/hands.ts";
import type { Land } from "../../engine/game/mayor/place/land.ts";
import type { Sight } from "../../engine/game/mayor/see/sight.ts";
import type { Steps } from "../../engine/game/mayor/act/steps.ts";
import { newGame } from "../../engine/game/state.ts";
import type { Action, GameEvent, GameState, Rules } from "../../engine/game/types.ts";
import { generate } from "./generate.ts";

export { dist } from "../../engine/game/common.ts";

export class Player extends CopyHands {
  /** The refusals met, by kind (to find a mistake of the robot or of the rules). */
  readonly refusals = new Map<string, number>();
  launched = false;
  /** Every action sent, when asked for: played again from a new game, they must give the same game (no gift). */
  log?: Action[];
  /** Looks at the game after each second. */
  watch?: (s: GameState) => void;
  override answer = generate;

  constructor(rules: Rules, world: Sight, difficulty: GameState["difficulty"] = "normal", land?: (p: Hands) => Land) {
    super(rules, world, newGame(rules, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -90, y: 10 }, world: "robot", wreck: true, difficulty }), land);
  }

  protected override sent(a: Action, events: GameEvent[]): void {
    this.log?.push(a);
    for (const e of events) {
      if (e.type === "refused") this.refusals.set(`${e.action}: ${e.reason}`, (this.refusals.get(`${e.action}: ${e.reason}`) ?? 0) + 1);
      if (e.type === "launched") this.launched = true;
    }
  }

  /** Does this work now: the seconds it takes go by at once. */
  run<T>(work: Steps<T>): T {
    for (;;) {
      const step = work.next();
      if (step.done) return step.value;
      for (let left = step.value; left > 1e-9; left -= 1) {
        const events = this.send({ type: "tick", dt: Math.min(1, left) });
        this.seen?.(this.s, events);
        const t = performance.now();
        this.watch?.(this.s);
        this.ms.watch += performance.now() - t;
      }
    }
  }
}
