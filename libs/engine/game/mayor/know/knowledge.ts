/**
 * All that the mayor knows: the city as it stands (see/city.ts), what it saw lately, what the age still asks for, what
 * it foresees, and what it remembers of its own acts. Everybody reads it; nothing here says what to do.
 */
import { groupSize } from "../../towns/settlers.ts";
import { STORE_STACK } from "../../goods/stacks.ts";
import type { BuildConfSet, ObjectiveDef, Placed, Point, Stack, UnlockDef } from "../../types.ts";
import { Hands } from "../act/hands.ts";
import { City } from "../see/city.ts";
import { Daily, type DailyNote } from "./daily.ts";
import { forecast, Gauge, goalsOf, makersOf } from "./forecast.ts";
import { HABITS } from "./habits.ts";
import { Demand } from "./demand.ts";
import { capOf, keepOf } from "./keep.ts";
import { Hauls } from "./hauls.ts";
import { Lessons, type LessonsNote } from "./lessons.ts";
import { Memory, type MemoryNote, type Try } from "./memory.ts";
import type { Outlook } from "./outlook.ts";
import { type Bill, billOf } from "./plan.ts";
import { dist } from "../../common.ts";
import { patches } from "../see/atlas.ts";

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
  readonly memory: Memory = new Memory(() => this.p.s.time, () => this.ground(), (item) => this.stock(item));
  private grounded = { at: -1, is: "" };
  /** The researches that open an ore which will lack (act/unstick.ts). */
  prepared: UnlockDef[] = [];
  readonly lessons = new Lessons(() => this.p.s);
  /** What was made lately, what the carriers took, what cost the people the most time. */
  readonly gauge = new Gauge();
  readonly hauls: Hauls;
  readonly daily: Daily;
  readonly demand = new Demand(this);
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
  /** Why the act looked for last gave nothing, when it says so (lever/means.ts, lever/needs.ts). */
  noted?: { code: string; detail: string };
  /** What the first thing wanted lacked. */
  lacking: Lack | null = null;
  /** The price of the line of trains last planned, until it is built (know/reserve.ts). */
  planned?: Stack[];
  /** The last quarter that found no place, and what it is for. */
  homeless: { trade: string; item?: string } | null = null;
  /** Carriers wanted for each workshop (act/crews.ts sets it at each review). */
  porters = HABITS.act.porters;
  /** The quest in hand, and since when. */
  private quest: { id?: string; since: number } = { since: 0 };
  /** Since when there are more people than wanted: a moment of it does not count. */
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
    if (p.s.time - this.billed <= HABITS.every.count) return;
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
    return [...this.bill.need.keys()].filter((i) => this.wild(i) && p.land.source(i) && !p.rules.unlocks.some((u) => u.effects.ores?.includes(i) && !p.s.unlocks.includes(u.id)));
  }

  /** What a place refused depends on: the age, the researches, how far the city may go, and how much has grown. */
  private ground(): string {
    const { s, land } = this.p;
    if (this.grounded.at !== s.time) {
      const blocks = s.placed.reduce((n, q) => n + 1 + (q.grow?.done.reduce((k, u) => k + u.n, 0) ?? 0), 0);
      this.grounded = { at: s.time, is: `${s.age} ${s.unlocks.length} ${land.wide} ${Math.floor(blocks / HABITS.know.groundStep)}` };
    }
    return this.grounded.is;
  }

  /** What a thing waited for in vain depends on. */
  private stock(item: string): string {
    const { p } = this;
    return `${p.s.unlocks.length} ${item && makersOf(this, item).filter((q) => q.built).length} ${item && Math.floor(p.have(item) / STORE_STACK)}`;
  }

  /** Is there some of it on the land: about the city, or a patch of the atlas? */
  wild = (item: string): boolean => this.p.world.of(item).length > 0 || patches(this.p.s, item, this.p.land.camp).some((t) => !t.study);

  // ---------- its people ----------

  /** For long, a group more than the city wants or has places for, and as many without a post: it may leave for a village. */
  crowded = (): boolean => {
    const { p } = this, group = groupSize(p.rules), over = this.free() >= group && this.people() - Math.max(this.demand.wanted(), this.demand.seats()) >= group;
    if (!over) this.idleFrom = p.s.time;
    return over && p.s.time - this.idleFrom >= HABITS.know.leaveAfter;
  };

  // ---------- its reserves (keep.ts) ----------

  keep = (item: string): number => keepOf(this, item);
  /** Under half of what is kept. */
  low = (item: string): boolean => this.hauls.ready(item) < this.keep(item) / 2;
  /** Enough: every producer of it stops. */
  full = (item: string): boolean => this.p.have(item) + (this.low(item) ? 0 : this.riding(item)) >= capOf(this, item);
  /** In the wagons and the hands, on its way to a reserve: what far posts sent counts before it arrives. */
  private riding = (item: string): number =>
    (this.p.s.mono?.trains ?? []).reduce((n, t) => n + Hands.in(t.cargo, item), 0) + this.p.s.citizens.reduce((n, z) => n + (z.carry?.id === item ? z.carry.n : 0), 0);
  /** Places still wanted so that what is kept finds room. */
  roomShort = (item: string): number => this.keep(item) - this.p.have(item) - this.p.roomOf(item);

  /** Does what is dug find no place about the mines? They stop as soon as the first pile is full. */
  crammed(item: string): boolean {
    const { p } = this, posts = p.s.placed.filter((q) => q.built && !p.land.isOutpost(q) && p.def(q.build).extractor?.item === item && !!p.def(q.build).extractor!.restPerMin);
    if (!posts.length || !this.low(item)) return false;
    const depots = this.reserves();
    return posts.every((at) => !this.memory.rests(`store by ${at.id}`, HABITS.every.storeByPost) && depots.filter((d) => dist(d, at) < HABITS.lever.storeNear).reduce((n, d) => n + p.roomOf(item, [d]), 0) < STORE_STACK / 3);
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
