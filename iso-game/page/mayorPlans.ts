/**
 * The mayor on the page: the game is copied to his thread piece by piece at each picture, and what he rehearsed there is
 * done in the game at its times (libs/engine/game/mayor/think.ts), once he walked to where it is done. When he advises,
 * he only says his next task and waits beside it.
 */
import type { MayorAction, MayorState } from "@iso-engine/game/cityMayor/types.ts";
import type { Thought, Timed } from "@iso-engine/game/mayor/think.ts";
import type { Action, GameEvent, GameState, Point, Rules } from "@iso-engine/game/types.ts";
import type { GameLand } from "@iso-engine/generator/map/land.ts";
import type { VillageSite } from "@iso-engine/generator/map/lands/villageSite.ts";
import { type Part, partsOf } from "./mayorParts.ts";
import { busy, MayorWalk, type Plan } from "./mayorWalk.ts";
import { byHand, gestureFor, placeOf, standFor, worthALook } from "./mayorTrips.ts";

/** What the page lends the mayor. */
export interface MayorHost {
  state(): GameState | null;
  act(a: Action): GameEvent[];
  /** How much a bridge raises who is there. */
  deck(p: Point): number;
}

/** For the panel, and for the browser trials. */
export const mayorStatus = {
  thinking: false,
  lack: "",
  done: 0,
  refused: {} as Record<string, number>,
  /** Milliseconds: each round of thought; the longest slice of the copy and the longest answer applied on the page. */
  thought: [] as number[],
  slice: 0,
  apply: 0,
};

/** The mayor of a player's game: the whole one (`settings.mayors`). */
export const IN_GAME = "builder";
/** Milliseconds of a picture given to the copy, before another try when the thought failed, and before looking again when there was nothing to do. */
const SHARE = 3, RETRY = 30_000, QUIET = 2000, AGAIN = 500;
/** Milliseconds before an advice is thought again: the town changed, or not. And the longest he tries what he was asked. */
const CHANGED = 6000, SAME = 90_000, TRIES = 300_000;
/** Game seconds between two saves of what he knows. */
const MIND_EVERY = 60;
/** Milliseconds his hands go on making, told again while they do. */
const MAKES = 400;
/** Game seconds before the end of what he does, at speed 1: the next is asked, so he does not stand while it is thought. */
const EARLY = 6;

/** Changes when a building is put up or taken down (the pieces that grow by themselves are not counted). */
const stamp = (s: GameState): number => s.placed.reduce((n, p) => p.part ? n : Math.imul(n, 31) + p.id * 7 + p.x * 131 + p.y | 0, 0);

type Answer = Thought & { n: number; ms: number; failed?: string };

export class MayorDrive {
  host?: MayorHost;
  readonly walk = new MayorWalk(() => this.host!);
  private worker: Worker | null = null;
  private of = "";
  private n = 0;
  private sending: Generator<Part> | null = null;
  private waiting = false;
  private from: Point = { x: 0, y: 0 };
  private plan: Plan | null = null;
  /** What he will do after this plan, already thought; the steps not done yet when the game was copied for it. */
  private ready: Pick<Plan, "steps" | "span"> | null = null;
  private todo: Timed[] = [];
  private rest = 0;
  private fresh = true;
  private notBefore = 0;
  private built = 0;
  private saved = -Infinity;
  /** The advice of the moment: when it was thought, on which town; since when he does it. */
  private advised = { at: -Infinity, built: 0 };
  private tries = 0;

  constructor(private make: () => Worker, private now: () => number = () => performance.now()) {}

  clear(): void {
    this.worker?.terminate();
    this.worker = null, this.of = "", this.settled = [];
    this.drop();
    this.notBefore = 0, this.saved = -Infinity, this.walk.clear(), this.advised.at = -Infinity;
  }

  /** What was being thought or done is left: the next question starts again from the game as it is. */
  private drop(): void {
    this.n++;
    this.sending = null, this.waiting = false, this.plan = this.ready = null, this.fresh = true, this.tries = 0;
    mayorStatus.thinking = false;
  }

  private tell(a: Omit<Extract<MayorAction, { type: "mayor" }>, "type">): void {
    this.host!.act({ type: "mayor", ...a });
  }

  step(s: GameState, rules: Rules, land: GameLand, speed = 1): void {
    const m = s.mayor, host = this.host, now = this.now();
    if (!host || !m || m.mode === "off") return void ((this.plan || this.sending || this.waiting || this.of) && this.clear());
    // the aide and the mayor on orders are of the simulations (and of games of before)
    if (m.config !== IN_GAME || m.mode === "orders" || !m.self) return this.clear(), this.tell({ config: IN_GAME, mode: m.mode === "auto" ? "auto" : "advice" });
    // another game or land: another thread (what a config sets is for good in its thread)
    const of = `${s.seed} ${s.world.id} ${s.planet ?? ""}`;
    if (of !== this.of) this.clear(), this.of = of, this.walk.body.put(m.self.at);
    this.walk.body.step(now, speed);
    this.walk.tell(now);
    this.think(s, m, rules, land, now, speed);
    if (this.plan) this.play(host, rules, now), this.built = stamp(host.state()!);
    this.walk.step(host.state()!, this.plan, rules, land, now, this.ready);
    // what he makes by hand is seen as long as it lasts
    const { body } = this.walk;
    if (speed > 0 && host.state()!.mayor?.self?.queue.length && !body.walking && !body.doing(now)) body.act("work", MAKES, now);
    // a new way is set off on in this very picture: he is never shown standing between two
    this.walk.body.step(now, speed);
  }

  // ---------- his thread ----------

  /** The villages his thread knows: the page alone finds their ground, and they take more of it as they grow. */
  private settled: readonly VillageSite[] = [];
  private news(land: GameLand): boolean {
    const now = [...land.villages.values()];
    return now.length !== this.settled.length || now.some((v, i) => v !== this.settled[i]);
  }

  private think(s: GameState, m: MayorState, rules: Rules, land: GameLand, now: number, speed: number): void {
    // thought before a village came there: a plant he was going to is gone
    const lost = (p: Pick<Plan, "steps"> | null, from = 0) => !!p?.steps.slice(from).some(({ action: a }) => a.type === "harvest" && land.inVillage(a.x, a.y));
    if (this.worker && this.news(land) && (this.waiting || this.sending || lost(this.plan, this.plan?.next) || lost(this.ready))) this.drop();
    const works = busy(m);
    if (!works && this.plan) this.drop();
    if (works && m.mode === "advice") {
      this.tries ||= now;
      if (m.doing && now - this.tries > TRIES) return this.drop(), this.tell({ doing: false, task: null });
    }
    if ((this.plan || (this.waiting || this.sending) && works) && stamp(s) !== this.built) this.drop();
    if (this.waiting || this.ready) return;
    if (!this.sending) {
      // (alone and with no order: what he does next follows from what he does)
      const plan = this.plan, early = !!plan && m.mode === "auto" && !m.orders.length && plan.span - (s.time - plan.start) < EARLY * Math.max(1, speed);
      if (plan && !early || now < this.notBefore || !works && !this.stale(s, m, now)) return;
      this.open(rules, land);
      if (this.news(land)) this.worker!.postMessage({ type: "villages", sites: this.settled = [...land.villages.values()] });
      this.worker!.postMessage({ type: "begin" });
      this.sending = partsOf(s);
      const done = plan ? s.time - plan.start : 0;
      this.todo = plan ? plan.steps.slice(plan.next).map(({ action, after }) => ({ action, after: Math.max(0, after - done) })) : [];
      this.rest = plan ? Math.max(0, plan.span - done) : 0;
      this.from = { ...m.self!.at };
      this.built = stamp(s);
    }
    mayorStatus.thinking = true;
    const start = this.now();
    while (this.now() - start < SHARE) {
      const { done, value } = this.sending.next();
      if (!done) {
        this.worker!.postMessage({ type: "part", part: value });
        continue;
      }
      this.sending = null, this.waiting = true;
      this.worker!.postMessage({ type: "ask", n: ++this.n, fresh: this.fresh, todo: this.todo, rest: this.rest });
      break;
    }
    mayorStatus.slice = Math.max(mayorStatus.slice, this.now() - start);
  }

  /** Is his advice to be thought again? */
  private stale(s: GameState, m: MayorState, now: number): boolean {
    const old = now - this.advised.at;
    return !m.task && old > QUIET || old > SAME || old > CHANGED && stamp(s) !== this.advised.built;
  }

  private open(rules: Rules, land: GameLand): void {
    if (this.worker) return;
    const start = this.now();
    this.worker = this.make();
    this.worker.onmessage = ({ data }: MessageEvent<Answer>) => this.answered(data);
    this.worker.onerror = (e) => (console.warn("Mayor thread:", e.message), this.drop(), this.notBefore = this.now() + RETRY);
    const { town, mountains, earthworks } = land.opts;
    this.worker.postMessage({ type: "init", config: IN_GAME, rules, conf: land.conf, files: land.files, opts: { town, mountains, earthworks } });
    mayorStatus.slice = Math.max(mayorStatus.slice, this.now() - start);
  }

  private answered(a: Answer): void {
    const host = this.host, s = host?.state(), now = this.now();
    if (a.n !== this.n || !host || !s?.mayor) return;
    this.waiting = false, this.fresh = false;
    mayorStatus.thinking = false, mayorStatus.thought.push(a.ms);
    if (a.failed !== undefined) return console.warn("Mayor:", a.failed), this.fresh = true, void (this.notBefore = now + RETRY);
    mayorStatus.lack = a.lack;
    if (a.mind && s.time - this.saved >= MIND_EVERY) this.saved = s.time, this.tell({ mind: a.mind });
    if (a.next) this.tell({ next: a.next });
    if (a.advice !== undefined) {
      // the player changed his mode, or asked him to go: that is thought anew
      if (busy(s.mayor)) return;
      this.advised = { at: now, built: this.built };
      for (const { action } of a.steps) host.act(action);
      this.fresh = true;
      if (a.advice || !s.mayor.task) this.tell({ task: a.advice });
      if (!a.advice) this.notBefore = now + RETRY / 3;
      return;
    }
    // asked for a thing he finds no way to do: he says something else
    if (!a.steps.length && s.mayor.doing) return this.drop(), this.tell({ doing: false, task: null });
    // nothing to do: looked at again a little later
    if (!a.steps.length) this.notBefore = now + QUIET;
    if (this.plan) this.ready = a.steps.length ? { steps: a.steps, span: a.span } : null;
    else this.plan = { steps: a.steps, next: 0, start: s.time, span: a.span, spot: this.from };
  }

  // ---------- what he does ----------

  /** The actions that are due, in their order. */
  private play(host: MayorHost, rules: Rules, now: number): void {
    const plan = this.plan!, start = this.now();
    this.walk.hurry(plan, host.state()!, now);
    const time = host.state()!.time - plan.start;
    // many at once are shared out over the next steps: the page never waits for him
    while (plan.next < plan.steps.length && plan.steps[plan.next].after <= time && this.now() - start < SHARE) {
      const s = host.state()!, step = plan.steps[plan.next], { action } = step;
      // (told once: a step may wait for him to come)
      if (step.task && s.mayor?.mode === "auto") this.tell({ task: step.task }), step.task = undefined;
      if (action.type === "move") {
        plan.spot = { x: action.x, y: action.y }, plan.next++;
        continue;
      }
      const hand = byHand(action, s, plan.spot);
      if (hand && !this.walk.arrived(standFor(action, plan.spot), now)) return void (plan.start += Math.max(0, time - plan.steps[plan.next].after));
      plan.next++;
      // (looked at before: a plant is gone once picked)
      const at = hand ? placeOf(action, s) : undefined;
      const refused = host.act({ ...action, who: "mayor" }).find((e) => e.type === "refused");
      if (refused?.type === "refused") {
        // the last gesture is not over (a picture came late): the same a moment later, and all after it
        if (refused.reason === "gesture_busy") return plan.next--, void (plan.start += 0.2);
        const why = `${refused.action}: ${refused.reason}`;
        mayorStatus.refused[why] = (mayorStatus.refused[why] ?? 0) + 1;
        this.drop();
        this.notBefore = now + AGAIN;
        break;
      }
      mayorStatus.done++;
      if (hand) this.walk.body.act(gestureFor(action, s, rules), 900, now, at);
      else if (worthALook(action)) this.walk.visit(placeOf(action, s));
    }
    mayorStatus.apply = Math.max(mayorStatus.apply, this.now() - start);
    if (this.plan !== plan || plan.next < plan.steps.length || time < plan.span) return;
    this.plan = this.ready && { ...this.ready, next: 0, start: host.state()!.time, spot: plan.spot };
    // thought ahead and not answered yet: it starts where this one ends
    this.from = plan.spot, this.ready = null;
  }
}
