/**
 * The mayor in a thread of its own: it is given the game, rehearses on it what he does next, and tells the actions with
 * the game seconds they come after, and the tasks they make (../cityMayor/task.ts). When he only advises, he rehearses
 * with the player's own bag until he comes to a task: nothing of it is done. Pure.
 */
import { seenBy } from "../cityMayor/self.ts";
import { sameTask, SMALL, SPOKEN, type Task, taskDone, taskOf } from "../cityMayor/task.ts";
import { reduce } from "../state.ts";
import type { Action, GameEvent, GameState, Rules } from "../types.ts";
import { idlePeople } from "./act/idle.ts";
import { CopyHands } from "./act/port.ts";
import type { Steps } from "./act/steps.ts";
import { loadHabits } from "./know/habits.ts";
import type { Mind } from "./brain.ts";
import { Mayor, mayorConfig } from "./mayor.ts";
import type { Sight } from "./see/sight.ts";

/** Game seconds rehearsed for one answer, and those looked ahead at most. Every budget is in game time, never in computing
 * time: the same town gives the same answer on any machine (he thinks in a thread of his own). */
const AHEAD = 10, FAR = 240;
/** Tasks looked ahead for the log of the panel, and the game seconds between two looks of a mayor who works alone. */
const COMING = 4, AGAIN = 30;

/** What his own hands do: all he does beside the one thing he is asked for. */
const GESTURES: ReadonlySet<Action["type"]> = new Set(["move", "harvest", "craft", "cancel", "take", "deposit", "siteBring", "riseBring", "work", "equip", "stock"]);

/** A street is laid piece by piece: one task for all that comes within `MORE` seconds. */
const PIECES: ReadonlySet<Task["do"]> = new Set(["street", "clearStreet", "pave"]), MORE = 3;

type Asked = Omit<Task, "was">;

export interface Timed {
  after: number;
  action: Action;
  /** The task that begins with this action. */
  task?: Asked;
}

export interface Thought {
  steps: Timed[];
  /** Game seconds these steps cover. */
  span: number;
  mind?: Mind;
  /** What he lacked at his last decision, in words. */
  lack: string;
  /** What he advises; null: nothing for now. */
  advice?: Asked | null;
  /** The tasks he sees coming, when they were looked for. */
  next?: Asked[];
}

class Rehearsal extends CopyHands {
  override answer!: CopyHands["answer"];
  log: Timed[] = [];
  now = 0;
  /** The first task he came to; his gestures by hand put together, and the first step not yet told as a task. */
  first?: Asked;
  firstBy: Action[] = [];
  /** Another task came after it. */
  second = false;
  small = new Map<string, Asked>();
  /** Every task come to, the gestures by hand left out: what is ahead of him. */
  coming: Asked[] = [];
  private from = 0;

  begin(): void {
    this.log = [], this.now = 0, this.from = 0, this.first = undefined, this.firstBy = [], this.second = false;
    this.small.clear(), this.coming = [];
  }

  protected override sent(action: Action, events: GameEvent[], before: GameState): void {
    // the time goes by in the page too, which answers its growing buildings itself; a refusal changes nothing
    if (action.type === "tick" || action.type === "grown" || this.s === before && events.some((e) => e.type === "refused")) return;
    this.log.push({ after: this.now, action });
    if (action.type === "move" || events.some((e) => e.type === "refused")) return;
    const found = taskOf(action, events, before, this.rules);
    if (!found) return;
    // the game lays the tiles it can, and says nothing of the others
    const tiles = found.tiles?.filter((k) => k in this.s.paths === (found.do !== "clearStreet"));
    if (tiles && !tiles.length) return;
    const task = { ...found, ...(tiles ? { tiles, n: Math.ceil(tiles.length * 0.8) } : {}), ...(this.reason ? { reason: this.reason } : {}) };
    if (SMALL.has(task.do)) {
      const key = `${task.do} ${task.what ?? task.item ?? task.id}`, had = this.small.get(key);
      if (had) had.n += task.do === "help" ? 0 : task.n;
      else this.small.set(key, task);
      return;
    }
    const last = this.coming.at(-1);
    if (!last || !(sameTask(last, task) || PIECES.has(task.do) && task.do === last.do && task.item === last.item)) this.coming.push(task);
    if (!this.first) this.first = task, this.firstBy = [action];
    else if (!this.second && PIECES.has(task.do) && task.do === this.first.do && task.item === this.first.item) {
      const all = [...new Set([...this.first.tiles ?? [], ...task.tiles ?? []])];
      this.first = { ...this.first, n: Math.ceil(all.length * 0.8), tiles: all }, this.firstBy.push(action);
    } else this.second = true;
    // what his hands did until an order is told for itself
    const own = SPOKEN.has(task.do) ? this.byHand : undefined;
    if (own) this.log[this.from].task = own;
    this.log[own ? this.log.length - 1 : this.from].task = task;
    this.from = this.log.length;
    this.small.clear();
  }

  /** What his gestures come to, when no larger task is seen after them: the longest. */
  get byHand(): Asked | undefined {
    return [...this.small.values()].sort((a, b) => b.n - a.n)[0];
  }

  /** The steps, those of the end told as the task they make by hand. */
  told(): Timed[] {
    const last = this.log[this.from];
    if (last && this.byHand) last.task = this.byHand;
    return this.log;
  }
}

export class Thinker {
  private hands?: Rehearsal;
  private mayor?: Mayor;
  private life?: Steps;
  private left = 0;
  private lack = "";
  private known?: Set<string>;
  /** What he last advised, and the actions that do it. */
  private advised?: { task: Asked; actions: Action[] };
  /** Game time of the last look ahead. */
  private looked = -Infinity;

  /** `world`: asked for each pair of hands; `look`: the view of the game for a state. */
  constructor(private rules: Rules, private id: string, private world: (s: GameState) => Sight, private look: (s: GameState) => Sight["view"], private grow: CopyHands["answer"]) {}

  /**
   * `fresh`: what was in mind is dropped, the game is not as it was thought. `todo`: the steps he has not done yet; asked
   * before their end, he thinks from the town as it will be once they are done, and does not stand waiting. `rest`: the
   * seconds left until that end, the wait after the last step too (else he would wait it twice).
   */
  think(s: GameState, fresh: boolean, todo: readonly Timed[] = [], rest = 0): Thought {
    loadHabits(this.rules);
    // an older save may hold buildings the rules have no more: the mayor does not see them
    this.known ??= new Set(this.rules.builds.map((b) => b.id));
    if (s.placed.some((p) => !this.known!.has(p.build))) s = { ...s, placed: s.placed.filter((p) => this.known!.has(p.build)) };
    const m = s.mayor, view = this.look(s);
    if (!m || m.mode === "off" || m.config !== this.id) return { steps: [], span: 0, lack: "" };
    if (m.mode === "advice" && !m.doing && !m.orders.length) return this.advise(s, view);
    const at = seenBy(this.once(s, view, todo, rest));
    if (!this.hands) [this.hands, this.mayor] = this.make(at, view, m.mind);
    // alone, what comes after is looked for now and then, for the panel (a rehearsal of its own)
    const next = at.atlas && m.mode === "auto" && !m.orders.length && (s.time - this.looked >= AGAIN || s.time < this.looked) ? this.foresee(at, view) : undefined;
    const p = this.hands, mayor = this.mayor!, wanted = m.doing ? m.task : undefined, ordered = !m.doing && m.orders.length > 0;
    p.world.view = view;
    p.s = at;
    if (wanted) {
      const steps = this.atOnce(at, view, wanted);
      if (steps) return { steps, span: 0, lack: "" };
    }
    if (fresh || !this.life) this.life = this.living(p, mayor), this.left = 0, p.pos = { ...p.s.player ?? p.pos };
    // the land is explored in one go: he does not stand there for the seconds it is rehearsed in
    const atlas = p.s.atlas ? undefined : (this.live(p, () => !!p.s.atlas), p.s.atlas);
    if (atlas) p.s = { ...at, atlas }, this.left = 0;
    p.begin();
    // (asked for one thing only, he does no more)
    const over = () => ordered && !p.s.mayor!.orders.length || !!wanted && taskDone(p.s, this.rules, wanted);
    // never left on the road: a trip is told with what he does at its end, so that he walks it in one go
    const afoot = () => p.log.at(-1)?.action.type === "move";
    this.live(p, () => p.now >= AHEAD && !afoot() || p.now >= FAR || over());
    const steps = atlas ? [{ after: 0, action: { type: "atlas" as const, atlas } }, ...p.told()] : p.told();
    // asked for one thing, he changes nothing else in the town
    return { steps: wanted ? steps.filter((x) => GESTURES.has(x.action.type) || x.task && sameTask(x.task, wanted)) : steps, span: p.now, mind: mayor.mind, lack: this.lack, ...(next ? { next } : {}) };
  }

  private foresee(s: GameState, view: Sight["view"]): Asked[] {
    const { life, left, lack } = this, { self: _, ...mayor } = s.mayor!;
    this.looked = s.time;
    const [p, mind] = this.make({ ...s, mayor }, view, mayor.mind && structuredClone(mayor.mind));
    p.pos = { ...s.player ?? p.pos };
    this.life = this.living(p, mind), this.left = 0;
    p.begin();
    this.live(p, () => p.coming.length >= COMING || p.now >= FAR * 2);
    this.life = life, this.left = left, this.lack = lack;
    return p.coming.slice(0, COMING);
  }

  private once(s: GameState, view: Sight["view"], todo: readonly Timed[], rest: number): GameState {
    let next = s, time = 0;
    for (const { after, action } of todo) {
      if (after > time) next = reduce(next, { type: "tick", dt: after - time }, this.rules, view).state, time = after;
      next = reduce(next, { ...action, who: "mayor" }, this.rules, view).state;
    }
    return rest > time ? reduce(next, { type: "tick", dt: rest - time }, this.rules, view).state : next;
  }

  /** What he advised, by the actions he saw it in: no other when the town takes them as they are. */
  private atOnce(s: GameState, view: Sight["view"], wanted: Task): Timed[] | null {
    const { advised } = this, { at } = wanted;
    this.advised = undefined;
    if (!advised || !sameTask(wanted, advised.task) || advised.actions.some((a) => GESTURES.has(a.type))) return null;
    let next = at ? { ...s, player: at } : s;
    for (const action of advised.actions) {
      const { state, events } = reduce(next, { ...action, who: "mayor" }, this.rules, view);
      if (events.some((e) => e.type === "refused")) return null;
      next = state;
    }
    return [...at ? [{ after: 0, action: { type: "move" as const, ...at } }] : [], ...advised.actions.map((action) => ({ after: 0, action }))];
  }

  /** What he would do next, rehearsed with hands of the moment: neither the town nor what he knows is changed by it. */
  private advise(s: GameState, view: Sight["view"]): Thought {
    const { self, ...mayor } = s.mayor!, own = { ...s, mayor };
    const [p, mind] = this.make(own, view, mayor.mind && structuredClone(mayor.mind));
    p.pos = { ...s.player ?? self?.at ?? p.pos };
    this.life = this.living(p, mind), this.left = 0;
    p.begin();
    // the land is explored first, a piece each second: that is no advice, and is kept
    this.live(p, () => !!p.s.atlas);
    const start = p.now;
    this.live(p, () => !!p.first || p.now - start >= FAR);
    const steps = p.log.filter((x) => x.action.type === "atlas").slice(0, 1).map((x) => ({ after: 0, action: x.action }));
    const found = p.now;
    if (p.first && PIECES.has(p.first.do)) this.live(p, () => p.second || p.now - found >= MORE);
    const at = p.now;
    this.live(p, () => p.coming.length >= COMING || p.now - at >= FAR);
    this.life = undefined;
    this.advised = p.first && { task: p.first, actions: p.firstBy };
    return { steps, span: 0, lack: this.lack, advice: p.first ?? p.byHand ?? null, next: p.coming.slice(0, COMING) };
  }

  private make(s: GameState, view: Sight["view"], mind?: Mind): [Rehearsal, Mayor] {
    const hands = new Rehearsal(this.rules, { ...this.world(s), view }, s);
    hands.answer = this.grow;
    const mayor = new Mayor(mayorConfig(this.rules, this.id), hands);
    if (mind) mayor.mind = mind;
    return [hands, mayor];
  }

  /** Lets him live until `over`. */
  private live(p: Rehearsal, over: () => boolean): void {
    for (let turns = 0; !over() && turns < 200; turns++) {
      if (this.left <= 1e-9) {
        const step = this.life!.next();
        this.left = step.done ? 0 : step.value;
      }
      while (this.left > 1e-9 && !over()) {
        const dt = Math.min(1, this.left);
        const events = p.send({ type: "tick", dt });
        p.seen?.(p.s, events);
        this.left -= dt, p.now += dt, turns = 0;
      }
    }
  }

  private *living(p: Rehearsal, mayor: Mayor): Steps {
    for (;;) {
      p.reason = { topic: "idle" };
      yield* idlePeople(p, !mayor.crowded());
      const before = p.s.time;
      this.lack = yield* mayor.step();
      if (p.s.time === before) yield* p.wait(1);
    }
  }
}
