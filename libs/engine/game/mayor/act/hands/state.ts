/** What the hands are in: the game, their time and their walk, what the city has. */
import type { Rules } from "../../../types.ts";
import type { Sight } from "../../see/sight.ts";
import type { Quarters } from "../../place/quarters.ts";
import { difficultyOf } from "../../../day/difficulty.ts";
import type { GrowAnswer, GrowAsk } from "../../../growing/types.ts";
import { centerOf } from "../../../roads/graph.ts";
import { count, room } from "../../../goods/inventory.ts";
import type { Action, BuildDef, Citizen, Job, GameEvent, GameState, Inventory, Placed, Point, Stack } from "../../../types.ts";
import { capacityOf } from "../../../sites/levels.ts";
import { roomFor } from "../../../goods/stacks.ts";
import { depotRoom } from "../../../goods/piles.ts";
import type { Reason } from "../../../cityMayor/task.ts";
import { Land } from "../../place/land.ts";
import { indexOf } from "../../see/index.ts";
import type { Steps } from "../steps.ts";
import { dist } from "../../../common.ts";

/** The pace of the page's player (iso-game/3d/player.ts), in tiles per second: 4.2 walking, 7.1 running. These hands run on the long ways only, a little slower than the best. */
export const WALK = 4.2;
const RUN = 6;

export abstract class State {
  abstract readonly quarters: Quarters;
  abstract readonly rules: Rules;
  abstract readonly world: Sight;
  abstract readonly land: Land;

  abstract s: GameState;

  /** One action, by the rules: what it gave, refusals included. */
  abstract send(a: Action): GameEvent[];

  /** What the generator answers to a growing building, when it can be asked at once (the page asks it aside). */
  answer?(def: BuildDef, ask: GrowAsk): GrowAnswer;

  /** Why the hands do what they do now: told with the task, no decision reads it (cityMayor/task.ts). */
  reason?: Reason;

  /** Told what happened on a far trip (the log of the robot). */
  note?(text: string): void;

  pos: Point = { x: 0, y: 0 };

  /** Game seconds spent, by kind of work. */
  readonly spent: Record<string, number> = {};

  protected doing = "other";

  /** The mayor looks at the game after each second (daily.ts). */
  seen?: (s: GameState, events: GameEvent[]) => void;

  /** The bag these hands fill, and what they are crafting. */
  get bag(): Inventory {
    return this.s.inventory;
  }

  get crafts(): readonly Job[] {
    return this.s.queue;
  }

  // ---------- time ----------

  /** Counts the time of `work` under a name (what is done all day). */
  *as<T>(name: string, work: () => Steps<T>): Steps<T> {
    const before = this.doing;
    this.doing = name;
    try {
      return yield* work();
    } finally {
      this.doing = before;
    }
  }

  *wait(seconds: number): Steps {
    this.spent[this.doing] = (this.spent[this.doing] ?? 0) + seconds;
    yield seconds;
  }

  *walkTo(target: Point | Placed, reach = 1.5): Steps {
    // the rules measure from the middle: from the corner of a warehouse everything was "too far", again and again
    const to = "cells" in target ? centerOf(target) : target;
    while (dist(this.pos, to) > reach + 0.02) {
      const d = dist(this.pos, to), speed = d > 25 ? RUN : WALK, step = Math.min(speed, d - reach);
      this.pos = { x: this.pos.x + (to.x - this.pos.x) * step / d, y: this.pos.y + (to.y - this.pos.y) * step / d };
      this.send({ type: "move", ...this.pos });
      yield* this.wait(Math.min(1, step / speed));
    }
  }

  // ---------- what there is ----------

  protected defs = new Map<string, BuildDef>();

  def = (id: string): BuildDef => {
    if (!this.defs.size) for (const b of this.rules.builds) this.defs.set(b.id, b);
    return this.defs.get(id)!;
  };

  /** The building of this number, the pieces of this quarter, the people of this post (see/index.ts). */
  at = (id: number | null | undefined): Placed | undefined => id == null ? undefined : indexOf(this.s).placed.get(id);

  parts = (id: number): readonly Placed[] => indexOf(this.s).parts.get(id) ?? [];

  crew = (id: number): readonly Citizen[] => indexOf(this.s).crews.get(id) ?? [];

  all = (id: string) => this.s.placed.filter((p) => p.build === id);

  /** The carters of a mine or a harvest serve their quarter alone: they are no relays of the city. */
  role = (role: string) => this.s.placed.filter((p) => p.built && this.def(p.build).role === role && !this.def(p.build).carry);

  /** The reserves of the city, or those within `r` tiles of a place. */
  depots = (at?: Point, r = 30) => this.role("depot").filter((p) => at ? dist(p, at) <= r : !this.land.isOutpost(p) && this.land.linked(p));

  /** On the way to a hamlet: what the bag holds is for it (the rules pay a line from the bag first). */
  travels = false;

  held = (item: string) => count(this.bag, item);

  static in = (list: Stack[], item: string) => list.find((x) => x.id === item)?.n ?? 0;

  stored = (item: string, from = this.depots()) => from.reduce((n, p) => n + State.in(p.store, item), 0);

  /** In the bag, the reserves and the workshops of the camp. */
  have = (item: string) => this.held(item) + this.stored(item) + this.shelved(item);

  /** In the workshops that made it: it is there, but somebody has to bring it. */
  shelved = (item: string) => this.made(item).reduce((n, p) => n + State.in(p.store, item), 0);

  /** On the heaps of the by-products (only the carriers take from them). */
  heaped = (item: string) => this.s.placed.reduce((n, p) => n + State.in(p.by ?? [], item), 0);

  made = (item: string) => this.s.placed.filter((p) => p.built && this.def(p.build).workshop && State.in(p.store, item) > 0);

  /** Free places, all ages together; `roomOf` says what one item finds. */
  space = (from = this.depots()) => from.reduce((n, p) => n + Math.max(0, depotRoom(p, this.def(p.build))), 0);

  capacity = (from = this.depots()) => from.reduce((n, p) => n + capacityOf(this.def(p.build), p), 0);

  /** Places for this item: a storage of an age holds the things of that age only. */
  roomOf = (item: string, from = this.depots()) => from.reduce((n, p) => n + roomFor(this.rules, p, item), 0);

  bagRoom = (item: string) => room(this.bag, this.rules.items, item);

  cost = (def: BuildDef): Stack[] => {
    const f = difficultyOf(this.s, this.rules).cost;
    return (def.stages?.length ? def.stages[0].cost : def.cost).map((s) => ({ id: s.id, n: Math.max(1, Math.round(s.n * f)) }));
  };
}
