/**
 * All that the mayor knows: the city as it stands (see/city.ts), what it saw lately, what the age still asks for, what
 * it foresees, and what it remembers of its own acts. Everybody reads it; nothing here says what to do.
 */
import { groupSize } from "../../towns/settlers.ts";
import { STORE_STACK } from "../../goods/stacks.ts";
import type { BuildConfSet, ObjectiveDef, Placed, Point, Stack, UnlockDef } from "../../types.ts";
import type { Hands } from "../act/hands.ts";
import { City } from "../see/city.ts";
import { Daily, type DailyNote } from "./daily.ts";
import { Dry } from "./dry.ts";
import { forecast, Gauge, goalsOf } from "./forecast.ts";
import { HABITS } from "./habits.ts";
import { Hauls } from "./hauls.ts";
import { Lessons, type LessonsNote } from "./lessons.ts";
import { Memory, type MemoryNote, type Try } from "./memory.ts";
import type { Outlook } from "./outlook.ts";
import { type Bill, billOf } from "./plan.ts";
import { dist } from "../../common.ts";

/** Seconds between two counts of what is left to make. */
const COUNTED = 20;
/** A group leaves for a village when more than this many have had no work for that many seconds. */
const LEAVERS = 12, LEAVE_AFTER = 600;
/** Tiles from a post to the reserves it brings to, and seconds before one more is founded for the same post. */
export const STORE_NEAR = 45, BY_POST = 3600;

/** What the mayor lacked at its last decision, in words, and the thing itself. `hand`: for a piece made by hand. */
export interface Lack {
  what: string;
  item?: string;
  hand?: boolean;
}

/** Kept with a game that is taken up again. */
export interface Mind {
  daily: DailyNote;
  porters: number;
  /** What it remembers of its own acts, and what was done for each thing that lacked. */
  memory?: MemoryNote;
  tries?: Record<string, Try[]>;
  /** What came of its acts. */
  lessons?: LessonsNote;
  /** The middle of the city, when it was chosen away from the start (site.ts). */
  camp?: Point;
  /** How many times the city was let go farther out (land.ts). */
  wide?: number;
}

export class Knowledge extends City {
  readonly memory = new Memory(() => this.p.s.time);
  readonly lessons = new Lessons(() => this.p.s);
  /** What was made lately, what the carriers took, what cost the people the most time. */
  readonly gauge = new Gauge();
  readonly hauls: Hauls;
  readonly daily: Daily;
  /** The workshops that wait while the reserves hold what they eat. */
  readonly dry: Dry = new Dry(this);
  /** Called once the needs of a review are known. */
  reviewed?: () => void;

  /** What is left to make in this age, its quests, and what the mayor foresees. */
  bill!: Bill;
  goals: ObjectiveDef[] = [];
  outlook: Outlook | null = null;
  private billed = -1e9;
  /** What the wishes of the last round asked for, and the researches they wait for (`first`: those that feed a hungry city). */
  asked: Stack[] = [];
  studies: { list: UnlockDef[]; first: UnlockDef[] } = { list: [], first: [] };
  /** What the first thing wanted lacked. */
  lacking: Lack | null = null;
  /** The last quarter that found no place, and what it is for. */
  homeless: { trade: string; item?: string } | null = null;
  /** Carriers wanted for each workshop (act/crews.ts sets it at each review). */
  porters = HABITS.act.porters;
  /** The quest in hand, and since when. */
  private quest: { id?: string; since: number } = { since: 0 };
  /** Since when many are without work: a moment of it between two tasks does not count. */
  private idleFrom = 0;

  constructor(p: Hands) {
    super(p);
    this.hauls = new Hauls(p);
    this.daily = new Daily(p, () => this.bill ? this.raws() : [], () => this.reviewed?.());
    p.seen = (s, events) => (this.gauge.look(s), this.hauls.look(s, events), this.daily.look(s));
  }

  // ---------- its settings ----------

  /** Settings that nobody changes for a while (act/unstick.ts). */
  readonly holds = new Map<number, { set: BuildConfSet; until: number }>();

  /** Sets a building; what is held for now comes before what is asked. */
  setting(id: number, set: BuildConfSet): void {
    const hold = this.holds.get(id);
    if (hold && hold.until <= this.p.s.time) this.holds.delete(id);
    const all = { ...set, ...(this.holds.get(id)?.set ?? {}) };
    if (Object.keys(all).length) this.p.send({ type: "configure", id, set: all });
  }

  // ---------- the count ----------

  /** The count is done again at the next look. */
  stale = (): void => void (this.billed = -1e9);

  /** What is left, and what holds it back. */
  look(): void {
    const { p } = this;
    this.dry.look();
    if (p.s.time - this.billed <= COUNTED) return;
    this.goals = goalsOf(this);
    this.bill = billOf(p, this.asked, this.studies.list, this.goals);
    this.billed = p.s.time;
    p.quarters.wanted = new Set([...this.bill.missing.values()].map((d) => d.id));
    this.outlook = forecast(this, this.goals);
  }

  /** Seconds the quest in hand has lasted. */
  told(): number {
    const id = this.goals[0]?.id;
    if (id !== this.quest.id) this.quest = { id, since: this.p.s.time };
    return this.p.s.time - this.quest.since;
  }

  /** The raw things still to take that the land has. */
  raws(): string[] {
    const { p } = this;
    return [...this.bill.need.keys()].filter((i) => p.world.of(i).length > 0 && p.land.source(i) && !p.rules.unlocks.some((u) => u.effects.ores?.includes(i) && !p.s.unlocks.includes(u.id)));
  }

  // ---------- its people ----------

  /** For long, more people without a post than the city keeps at hand: a group may leave for a village. */
  crowded = (): boolean => {
    const { p } = this, free = this.free();
    if (free <= LEAVERS) this.idleFrom = p.s.time;
    return free > LEAVERS && p.s.time - this.idleFrom >= LEAVE_AFTER && free - groupSize(p.rules) >= HABITS.lever.fewFree;
  };

  /** No more people while the food would not last, nor while many have had no work for long (looked at each round: `crowded` keeps the time). */
  full = (): boolean => {
    const crowd = this.crowded() && this.free() > this.people() * HABITS.know.idleMost;
    return crowd || this.daily.larder().share > HABITS.know.unfedMost;
  };

  // ---------- its reserves ----------

  /** Is there too little of this raw thing in the reserves? Under half of what the graph says to keep (ideal.ts), between a floor and twice that floor. */
  low = (item: string): boolean => {
    const floor = 60 + 25 * this.age;
    return this.hauls.ready(item) < Math.min(2 * floor, Math.max(floor, (this.outlook?.keep.get(item) ?? 0) / 2));
  };

  /** Does what is dug find no place about the mines? They stop as soon as the first pile is full. */
  crammed(item: string): boolean {
    const { p } = this, posts = p.s.placed.filter((q) => q.built && !p.land.isOutpost(q) && p.def(q.build).extractor?.item === item && !!p.def(q.build).extractor!.restPerMin);
    if (!posts.length || !this.low(item)) return false;
    const depots = this.reserves();
    return posts.every((at) => !this.memory.rests(`store by ${at.id}`, BY_POST) && depots.filter((d) => dist(d, at) < STORE_NEAR).reduce((n, d) => n + p.roomOf(item, [d]), 0) < STORE_STACK / 3);
  }

  /** Where the people walk the longest to work: the next homes are rather there. */
  farthest(): Point | undefined {
    const need = this.daily.note.needs.find((n) => n.kind === "far");
    return need && this.p.s.placed.find((q: Placed) => q.id === need.id && !this.p.land.isOutpost(q));
  }

  // ---------- with the game ----------

  get mind(): Mind {
    const { land } = this.p;
    return structuredClone({ daily: this.daily.note, porters: this.porters, memory: this.memory.note, tries: this.memory.tries, lessons: this.lessons.note, camp: land.camp, wide: land.wide });
  }
  set mind(m: Mind) {
    const { land } = this.p, { daily, porters, memory, tries, lessons, camp, wide } = structuredClone(m);
    this.daily.note = { ...this.daily.note, ...daily };
    this.porters = porters;
    if (camp) land.camp = camp;
    land.wide = wide ?? 0;
    this.memory.tries = tries ?? {};
    if (memory) this.memory.note = memory;
    if (lessons) this.lessons.note = lessons;
  }
}
