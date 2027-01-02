/** Where the mayor goes: to his next gesture, beside what he advises, or to see what he ordered from afar. */
import type { MayorState } from "@iso-engine/game/cityMayor/types.ts";
import { loadHabits } from "@iso-engine/game/mayor/know/habits.ts";
import type { Timed } from "@iso-engine/game/mayor/think.ts";
import { graphOf } from "@iso-engine/game/state.ts";
import type { Action, GameState, Point, Rules } from "@iso-engine/game/types.ts";
import type { GameLand } from "@iso-engine/generator/map/land.ts";
import { MayorBody, rounded, straightened } from "./mayorBody.ts";
import type { MayorHost } from "./mayorPlans.ts";
import { destination, townWay } from "./mayorWay.ts";
import { beside, byHand, standFor } from "./mayorTrips.ts";

/** What he rehearsed, done step by step. */
export interface Plan {
  steps: Timed[];
  next: number;
  start: number;
  span: number;
  /** Where he is for the next gesture, as he rehearsed it. */
  spot: Point;
}

/** Tiles a second, always the same: between a walk and the player's run; how often the game is told where he stands (ms). */
const PACE = 5, TELL = 500;
/** Places of his far orders he still goes to see, and the time he stays there (ms). */
const VISITS = 3, LOOKS = 1800;
/** Tiles: nearer than this he is there; further, he steps there (he is never put down half a tile away). */
const THERE = 0.1;
/** Tiles: a way longer than this is a trip: told, kept in the history, and not waited out at its end. */
const TRIP = 3;

const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
/** He acts himself: alone, or because the player asked. */
export const busy = (m: MayorState): boolean => m.mode === "auto" || m.mode === "advice" && (!!m.doing || m.orders.length > 0);

/**
 * Where he must walk to: beside his next gesture, among the steps to come, those thought ahead too. A long way has no
 * gesture yet: the end of it as far as he rehearsed it, so he sets off at once and does not wait for the gesture.
 */
function nextStop(plan: Plan, ready: Pick<Plan, "steps"> | null, s: GameState): { at: Point; action?: Action } | null {
  let { spot } = plan, moves = false;
  for (const { action } of [...plan.steps.slice(plan.next), ...ready?.steps ?? []]) {
    if (action.type === "move") spot = { x: action.x, y: action.y }, moves = true;
    else if (byHand(action, s, spot)) return { at: standFor(action, spot), action };
  }
  return moves ? { at: spot } : null;
}

export class MayorWalk {
  readonly body = new MayorBody();
  /** The longest way found (ms), for the trials. */
  slowest = 0;
  /** Where he goes now, what he was sent beside, and the places he will go and see. */
  private goal: Point | null = null;
  private advice: Point | null = null;
  private visits: Point[] = [];
  private stays = 0;
  /** He set off on a trip since the last thing he did. */
  private walked = false;
  /** Where his trip goes, in words; the game second it began. */
  to = "";
  private since: number | null = null;
  private told = { at: 0, x: NaN, y: NaN };

  constructor(private host: () => MayorHost) {}

  clear(): void {
    this.visits = [], this.goal = this.advice = null, this.stays = 0, this.since = null;
  }

  visit(at: Point | undefined): void {
    if (!at || this.visits.some((v) => apart(v, at) < 6)) return;
    this.visits = [...this.visits, at].slice(-VISITS);
  }

  /** Come to the end of a way, he does what he came for at once: the time he rehearsed the trip in is not waited out. */
  hurry(plan: Plan, s: GameState, now: number): void {
    if (!this.walked || this.body.walking) return;
    let { spot } = plan;
    for (const { action, after } of plan.steps.slice(plan.next)) {
      if (action.type === "move") {
        spot = { x: action.x, y: action.y };
        continue;
      }
      if (!byHand(action, s, spot) || apart(this.body.at(now), standFor(action, spot)) > THERE) return;
      this.walked = false;
      plan.start -= Math.max(0, after - (s.time - plan.start));
      return;
    }
  }

  /** The rules measure from where he is: he stands there before he does anything. */
  arrived(spot: Point, now: number): boolean {
    const at = this.body.at(now);
    if (this.body.walking || apart(at, spot) > THERE) return false;
    this.body.put(spot);
    this.tell(now, true);
    return true;
  }

  /** The game knows where he is: the fog lifts round him, and a save keeps his place. */
  tell(now: number, atOnce = false): void {
    if (!atOnce && now - this.told.at < TELL) return;
    const { x, y } = this.body.at(now);
    if (x === this.told.x && y === this.told.y) return;
    this.told = { at: now, x, y };
    this.host().act({ type: "move", x, y, who: "mayor" });
  }

  step(s: GameState, plan: Plan | null, rules: Rules, land: GameLand, now: number, ready: Pick<Plan, "steps"> | null = null): void {
    const { body } = this, m = s.mayor;
    if (!m?.self) return;
    body.pace = PACE;
    this.trip(s, now);
    const at = body.at(now), go = (to: Point, action?: Action) => this.go(s, rules, land, to, now, action), stop = plan && nextStop(plan, ready, s);
    if (stop) {
      this.advice = null;
      if (apart(at, stop.at) > THERE || body.walking) go(stop.at, stop.action);
      return;
    }
    const to = m.mode === "advice" && !busy(m) ? m.task?.at : undefined;
    if (to) {
      this.visits = [];
      if (this.advice && apart(this.advice, to) < 0.1) return;
      this.advice = to;
      if (apart(at, to) > 5) go(beside(s, to, at));
      return;
    }
    if (body.walking || now < this.stays) return;
    const next = this.visits.shift();
    if (!next) return;
    this.advice = null;
    if (apart(at, next) > 4) go(beside(s, next, at));
    this.stays = now + body.left(now) / body.pace * 1000 + LOOKS;
    body.act("work", this.stays - now, now, next);
  }

  /** A trip ended is a line of the history: where to, and how many game seconds (for the analyses of the saves). */
  private trip(s: GameState, now: number): void {
    if (this.since === null || this.body.walking) return;
    const seconds = Math.round(s.time - this.since), to = this.to || "sur place";
    this.since = null;
    if (seconds > 0) this.host().act({ type: "mayor", trip: { to, seconds } });
    this.tell(now, true);
  }

  private go(s: GameState, rules: Rules, land: GameLand, to: Point, now: number, action?: Action): void {
    if (this.goal && this.body.walking && apart(this.goal, to) < 0.01) return;
    const start = performance.now(), at = this.body.at(now);
    loadHabits(rules);
    const way = townWay({ s, rules, events: [], view: land.view, graph: graphOf(s) }, at, to);
    // closed in by walls, the way stops before them: he ends where he is needed all the same
    const deck = (p: Point) => this.host().deck(p);
    this.body.go(rounded(at, straightened(at, way.at(-1) === to ? way : [...way, to], deck), deck), now);
    this.goal = to, this.stays = 0;
    if (this.body.left(now) <= TRIP) return;
    this.walked = true, this.since ??= s.time, this.to = destination(s, rules, to, action);
    this.slowest = Math.max(this.slowest, performance.now() - start);
  }
}
