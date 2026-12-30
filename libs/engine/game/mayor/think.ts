/**
 * The mayor in a thread of its own: it is given the game, rehearses on it what he does next, and tells the actions with
 * the game seconds they come after. A mayor with his own hands only answers the question of the rules. Pure.
 */
import { handsOf } from "../cityMayor/orders.ts";
import { choose } from "../cityMayor/plan/decide.ts";
import { cityNow } from "../cityMayor/plan/ground.ts";
import { AIDE } from "../cityMayor/types.ts";
import type { Action, GameEvent, GameState, Point, Rules } from "../types.ts";
import { idlePeople } from "./act/idle.ts";
import { CopyHands } from "./act/port.ts";
import type { Steps } from "./act/steps.ts";
import { loadHabits } from "./know/habits.ts";
import type { Mind } from "./brain.ts";
import { Mayor, mayorConfig } from "./mayor.ts";
import type { Sight } from "./see/sight.ts";

/** Game seconds rehearsed for one answer. */
const AHEAD = 10;

export interface Timed {
  after: number;
  action: Action;
}

export interface Thought {
  steps: Timed[];
  /** Game seconds these steps cover. */
  span: number;
  mind?: Mind;
  /** What he lacked at his last decision, in words. */
  lack: string;
}

class Rehearsal extends CopyHands {
  override answer!: CopyHands["answer"];
  log: Timed[] = [];
  now = 0;

  protected override sent(action: Action, events: GameEvent[], before: GameState): void {
    // the time goes by in the page too, which answers its growing buildings itself; a refusal changes nothing
    if (action.type !== "tick" && action.type !== "grown" && !(this.s === before && events.some((e) => e.type === "refused"))) this.log.push({ after: this.now, action });
  }
}

export class Thinker {
  private hands?: Rehearsal;
  private mayor?: Mayor;
  private life?: Steps;
  private left = 0;
  private lack = "";
  private known?: Set<string>;

  /** `world`: asked once, for a mayor with the player's hands; `look`: the view of the game for a state. */
  constructor(private rules: Rules, private id: string, private world: (s: GameState) => Sight, private look: (s: GameState) => Sight["view"], private grow: CopyHands["answer"]) {}

  /** `pos`: where the player's character stands; `fresh`: what was in mind is dropped, the game is not as it was thought. */
  think(s: GameState, pos: Point, fresh: boolean): Thought {
    loadHabits(this.rules);
    // an older save may hold buildings the rules have no more: the mayor does not see them
    this.known ??= new Set(this.rules.builds.map((b) => b.id));
    if (s.placed.some((p) => !this.known!.has(p.build))) s = { ...s, placed: s.placed.filter((p) => this.known!.has(p.build)) };
    const m = s.mayor, view = this.look(s);
    if (!m || m.mode === "off" || (m.config ?? AIDE) !== this.id) return { steps: [], span: 0, lack: "" };
    if (handsOf(m, this.rules) === "own") {
      const ask = m.asked ? cityNow(s, this.rules, view) : null;
      return { steps: ask ? [{ after: 0, action: { type: "mayorPlan", n: m.asks, sections: choose(ask, m.skipped) } }] : [], span: 0, lack: "" };
    }
    if (!this.hands) {
      this.hands = new Rehearsal(this.rules, { ...this.world(s), view }, s);
      this.hands.answer = this.grow;
      this.mayor = new Mayor(mayorConfig(this.rules, this.id), this.hands);
      if (m.mind) this.mayor.mind = m.mind;
    }
    const p = this.hands;
    this.hands.world.view = view;
    p.s = s;
    if (fresh || !this.life) this.life = this.living(), this.left = 0, p.pos = { ...pos };
    p.log = [], p.now = 0;
    // (a mayor on orders with none waiting does nothing)
    for (let turns = 0; p.now < AHEAD && turns < 200 && !(p.s.mayor!.mode === "orders" && !p.s.mayor!.orders.length); turns++) {
      if (this.left <= 1e-9) {
        const step = this.life.next();
        this.left = step.done ? 0 : step.value;
      }
      while (this.left > 1e-9 && p.now < AHEAD) {
        const dt = Math.min(1, this.left);
        const events = p.send({ type: "tick", dt });
        p.seen?.(p.s, events);
        this.left -= dt, p.now += dt, turns = 0;
      }
    }
    return { steps: p.log, span: p.now, mind: this.mayor!.mind, lack: this.lack };
  }

  private *living(): Steps {
    const p = this.hands!, mayor = this.mayor!;
    for (;;) {
      yield* idlePeople(p, !mayor.crowded());
      const before = p.s.time;
      this.lack = yield* mayor.step();
      if (p.s.time === before) yield* p.wait(1);
    }
  }
}
