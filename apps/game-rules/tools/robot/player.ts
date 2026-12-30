/**
 * The robot of the tests: the hands of the mayor (libs/engine/game/mayor/hands.ts) as the player of a game of its own.
 * What takes time is played at once, second by second.
 */
import { Hands } from "../../../../libs/engine/game/mayor/act/hands.ts";
import type { Land } from "../../../../libs/engine/game/mayor/place/land.ts";
import type { Sight } from "../../../../libs/engine/game/mayor/see/sight.ts";
import type { Steps } from "../../../../libs/engine/game/mayor/act/steps.ts";
import { newGame, reduce } from "../../../../libs/engine/game/state.ts";
import type { Action, GameEvent, GameState, Rules } from "../../../../libs/engine/game/types.ts";
import { generate } from "./generate.ts";

export { dist } from "../../../../libs/engine/game/mayor/act/hands.ts";

export class Player extends Hands {
  s: GameState;
  /** The refusals met, by kind (to find a mistake of the robot or of the rules). */
  readonly refusals = new Map<string, number>();
  launched = false;
  /** Every action sent, when asked for: played again from a new game, they must give the same game (no gift). */
  log?: Action[];
  /** Looks at the game after each second. */
  watch?: (s: GameState) => void;
  override answer = generate;
  /** Real milliseconds spent in the rules (`engine`) and in `watch`: the rest of a run is the mayor's and the robot's (journal.ts). */
  readonly ms = { engine: 0, watch: 0 };

  constructor(rules: Rules, world: Sight, difficulty: GameState["difficulty"] = "normal", land?: (p: Hands) => Land) {
    super(rules, world, land);
    this.s = newGame(rules, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -90, y: 10 }, world: "robot", wreck: true, difficulty });
  }

  send(a: Action): GameEvent[] {
    this.log?.push(a);
    const t = performance.now(), r = reduce(this.s, a, this.rules, this.world.view);
    this.ms.engine += performance.now() - t;
    this.s = r.state;
    for (const e of r.events) {
      if (e.type === "refused") this.refusals.set(`${e.action}: ${e.reason}`, (this.refusals.get(`${e.action}: ${e.reason}`) ?? 0) + 1);
      if (e.type === "launched") this.launched = true;
    }
    // a growing building asks for its next unit: the generator answers, as the page does (and `grown` is in the log)
    for (const e of r.events) {
      if (e.type === "growFailed") this.quarters.fail(e.id, e.units);
      if (e.type !== "growReady") continue;
      this.send({ type: "grown", id: e.id, answer: generate(this.def(this.s.placed.find((q) => q.id === e.id)!.build), e.ask) });
    }
    return r.events;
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
