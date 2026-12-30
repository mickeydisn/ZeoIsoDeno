/**
 * The mayor on the page: the game is copied to his thread piece by piece at each picture, and what he rehearsed there is
 * done in the game at its times (libs/engine/game/mayor/think.ts). Nothing is done while he has nothing to see to.
 */
import { handsOf } from "@iso-engine/game/cityMayor/orders.ts";
import { AIDE } from "@iso-engine/game/cityMayor/types.ts";
import type { Thought, Timed } from "@iso-engine/game/mayor/think.ts";
import type { Action, GameEvent, GameState, Point, Rules } from "@iso-engine/game/types.ts";
import type { GameLand } from "@iso-engine/generator/map/land.ts";

/** What the page lends the mayor. */
export interface MayorHost {
  state(): GameState | null;
  act(a: Action): GameEvent[];
  /** The player's character, in the game's tiles. */
  body: { at(): Point; put(p: Point): void; lead(p: Point): void };
  /** The player walks or holds a click himself. */
  busy(): boolean;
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

/** Milliseconds of a picture given to the copy, before another try when the thought failed, and before looking again when there was nothing to do. */
const SHARE = 3, RETRY = 30_000, QUIET = 2000;
/** Tiles the character walks in a game second, and game seconds between two saves of what the mayor knows. */
const PACE = 7, MIND_EVERY = 60;
const PIECE = 200, PATHS = 1500;

export interface Part {
  key: string;
  how: "set" | "add";
  value: unknown;
}

/** The state in pieces small enough to be sent one by one. */
export function* partsOf(s: GameState): Generator<Part> {
  for (const [key, value] of Object.entries(s)) {
    // he does not read it, and it is long to send
    if (key === "history") continue;
    const list = Array.isArray(value), size = list ? PIECE : PATHS;
    const all = list ? value : value && typeof value === "object" ? Object.entries(value) : [];
    if (all.length <= size) {
      yield { key, how: "set", value };
      continue;
    }
    yield { key, how: "set", value: list ? [] : {} };
    for (let i = 0; i < all.length; i += size) yield { key, how: "add", value: list ? all.slice(i, i + size) : Object.fromEntries(all.slice(i, i + size) as [string, unknown][]) };
  }
}

export function joinPart(into: Record<string, unknown>, { key, how, value }: Part): void {
  if (how === "set") into[key] = value;
  else if (Array.isArray(value)) (into[key] as unknown[]).push(...value);
  else Object.assign(into[key] as object, value);
}

/** Changes when a building is put up or taken down (the pieces that grow by themselves are not counted). */
const stamp = (s: GameState): number => s.placed.reduce((n, p) => p.part ? n : Math.imul(n, 31) + p.id * 7 + p.x * 131 + p.y | 0, 0);

interface Plan {
  steps: Timed[];
  next: number;
  start: number;
  span: number;
}

export class MayorDrive {
  host?: MayorHost;
  private worker: Worker | null = null;
  private of = "";
  private n = 0;
  private sending: Generator<Part> | null = null;
  private waiting = false;
  private plan: Plan | null = null;
  private fresh = true;
  private notBefore = 0;
  private built = 0;
  private target: Point | null = null;
  private saved = -Infinity;

  constructor(private make: () => Worker, private now: () => number = () => performance.now()) {}

  clear(): void {
    this.worker?.terminate();
    this.worker = null, this.of = "";
    this.drop();
    this.notBefore = 0, this.saved = -Infinity;
  }

  /** What was being thought or done is left: the next question starts again from the game as it is. */
  private drop(): void {
    this.n++;
    this.sending = null, this.waiting = false, this.plan = null, this.target = null, this.fresh = true;
    mayorStatus.thinking = false;
  }

  step(dt: number, s: GameState, rules: Rules, land: GameLand, speed = 1): void {
    const m = s.mayor, host = this.host;
    if (!host || !m || m.mode === "off") return void ((this.plan || this.sending || this.waiting) && this.drop());
    const id = m.config ?? AIDE, own = handsOf(m, rules) === "own";
    // another mayor, game or land: another thread (what a config sets is for good in its thread)
    const of = `${id} ${s.seed} ${s.world.id} ${s.planet ?? ""}`;
    if (of !== this.of) this.clear(), this.of = of;
    if (!own) {
      if (host.busy()) return this.drop(), void host.act({ type: "mayor", mode: "off", taken: true });
      if ((this.plan || this.waiting || this.sending) && stamp(s) !== this.built) this.drop();
      this.walk(dt * speed, host);
    }
    if (this.plan) return this.play(host);
    if (this.waiting) return;
    if (!this.sending) {
      if (this.now() < this.notBefore || own && !m.asked) return;
      this.open(id, rules, land);
      this.worker!.postMessage({ type: "begin" });
      this.sending = partsOf(s);
      this.built = stamp(s);
    }
    mayorStatus.thinking = !own;
    const start = this.now();
    while (this.now() - start < SHARE) {
      const { done, value } = this.sending.next();
      if (!done) {
        this.worker!.postMessage({ type: "part", part: value });
        continue;
      }
      this.sending = null, this.waiting = true;
      this.worker!.postMessage({ type: "ask", n: ++this.n, pos: host.body.at(), fresh: this.fresh });
      break;
    }
    mayorStatus.slice = Math.max(mayorStatus.slice, this.now() - start);
  }

  private open(config: string, rules: Rules, land: GameLand): void {
    if (this.worker) return;
    const start = this.now();
    this.worker = this.make();
    this.worker.onmessage = ({ data }: MessageEvent<Answer>) => this.answered(data);
    this.worker.onerror = (e) => (console.warn("Mayor thread:", e.message), this.drop(), this.notBefore = this.now() + RETRY);
    const { town, mountains, earthworks } = land.opts;
    this.worker.postMessage({ type: "init", config, rules, conf: land.conf, files: land.files, opts: { town, mountains, earthworks } });
    mayorStatus.slice = Math.max(mayorStatus.slice, this.now() - start);
  }

  private answered(a: Answer): void {
    const host = this.host, s = host?.state();
    if (a.n !== this.n || !host || !s) return;
    this.waiting = false, this.fresh = false;
    mayorStatus.thinking = false, mayorStatus.thought.push(a.ms);
    if (a.failed !== undefined) return console.warn("Mayor:", a.failed), this.fresh = true, void (this.notBefore = this.now() + RETRY);
    mayorStatus.lack = a.lack;
    if (a.mind && s.time - this.saved >= MIND_EVERY) this.saved = s.time, host.act({ type: "mayor", mind: a.mind });
    // nothing to do: looked at again a little later
    if (!a.steps.length) this.notBefore = this.now() + QUIET;
    this.plan = { steps: a.steps, next: 0, start: s.time, span: a.span };
  }

  /** The actions that are due, in their order. */
  private play(host: MayorHost): void {
    const plan = this.plan!, start = this.now(), time = host.state()!.time - plan.start;
    while (plan.next < plan.steps.length && plan.steps[plan.next].after <= time) {
      const { action } = plan.steps[plan.next++];
      if (action.type === "move") {
        this.target = { x: action.x, y: action.y };
        continue;
      }
      // the rules measure from where he is: he is there before he does anything
      if (this.target && action.type !== "mayorPlan") host.body.put(this.target), host.act({ type: "move", ...this.target }), this.target = null;
      const refused = host.act(action).find((e) => e.type === "refused");
      if (refused?.type === "refused") {
        // the last gesture is not over (a picture came late): the same a moment later, and all after it
        if (refused.reason === "gesture_busy") return plan.next--, void (plan.start += 0.2);
        const why = `${refused.action}: ${refused.reason}`;
        mayorStatus.refused[why] = (mayorStatus.refused[why] ?? 0) + 1;
        this.drop();
        break;
      }
      mayorStatus.done++;
    }
    this.built = stamp(host.state()!);
    mayorStatus.apply = Math.max(mayorStatus.apply, this.now() - start);
    if (this.plan === plan && plan.next >= plan.steps.length && time >= plan.span) this.plan = null;
  }

  private walk(dt: number, host: MayorHost): void {
    if (!this.target || dt <= 0) return;
    const at = host.body.at(), dx = this.target.x - at.x, dy = this.target.y - at.y, d = Math.hypot(dx, dy), step = PACE * dt;
    if (d <= step) return host.body.lead(this.target), void (this.target = null);
    host.body.lead({ x: at.x + dx * step / d, y: at.y + dy * step / d });
  }
}

type Answer = Thought & { n: number; ms: number; failed?: string };
