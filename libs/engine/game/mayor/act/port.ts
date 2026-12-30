/**
 * Hands on a game of their own: each action goes through the rules at once, and a growing building is answered at once.
 * The robot of the tests plays with them (libs/server/play/player.ts), and the thread of the mayor rehearses with them.
 */
import { reduce } from "../../state.ts";
import type { Action, GameEvent, GameState, Rules } from "../../types.ts";
import type { Land } from "../place/land.ts";
import type { Sight } from "../see/sight.ts";
import { Hands } from "./hands.ts";

export abstract class CopyHands extends Hands {
  abstract override answer: NonNullable<Hands["answer"]>;
  /** Real milliseconds spent in the rules. */
  readonly ms = { engine: 0, watch: 0 };

  constructor(rules: Rules, world: Sight, public s: GameState, land?: (p: Hands) => Land) {
    super(rules, world, land);
  }

  send(a: Action): GameEvent[] {
    a = { ...a, who: "mayor" };
    const t = performance.now(), before = this.s, r = reduce(this.s, a, this.rules, this.world.view);
    this.ms.engine += performance.now() - t;
    this.s = r.state;
    this.sent(a, r.events, before);
    // a growing building asks for its next unit: the generator answers, as the page does (and `grown` is in the log)
    for (const e of r.events) {
      if (e.type === "growFailed") this.quarters.fail(e.id, e.units);
      if (e.type !== "growReady") continue;
      this.send({ type: "grown", id: e.id, answer: this.answer(this.def(this.s.placed.find((q) => q.id === e.id)!.build), e.ask) });
    }
    return r.events;
  }

  /** Told of each action, before what it starts is answered. */
  protected sent(_a: Action, _events: GameEvent[], _before: GameState): void {}
}
