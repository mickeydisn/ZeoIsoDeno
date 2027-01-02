/**
 * All that the mayor knows: the city as it stands (see/city.ts), what it saw lately, what the age still asks for, what
 * it foresees, and what it remembers of its own acts. Everybody reads it; nothing here says what to do.
 */
import { itemAge } from "../../sites/levels.ts";
import { groupSize } from "../../towns/settlers.ts";
import { holdsAge, STORE_STACK } from "../../goods/stacks.ts";
import type { ObjectiveDef, Placed, Point, Stack, UnlockDef } from "../../types.ts";
import { Hands } from "../act/hands.ts";
import { City } from "../see/city.ts";
import { Daily, type DailyNote } from "./daily.ts";
import { forecast, Gauge, goalsOf, makersOf } from "./forecast.ts";
import { HABITS, STOCKS } from "./habits.ts";
import { ageWorkOf } from "../../rules/ageBands.ts";
import { Demand } from "./demand.ts";
import { Posts } from "./posts.ts";
import { Trades } from "./trades.ts";
import { capOf, keepOf } from "./keep.ts";
import { Hauls } from "./hauls.ts";
import { Lessons, type LessonsNote } from "./lessons.ts";
import { Memory, type MemoryNote, type Try } from "./memory.ts";
import type { Outlook } from "./outlook.ts";
import { type Bill, billOf } from "./plan.ts";
import { dist } from "../../common.ts";
import { patches } from "../see/atlas.ts";
import { workWithoutHomes } from "./lodging.ts";

/** What the mayor lacked at its last decision, in words, and the thing itself. `hand`: for a piece made by hand. */
export interface Lack {
  what: string;
  item?: string;
  hand?: boolean;
  /** The quarter it is for. */
  at?: number;
}

/** Kept with a game that is taken up again. */
export interface Mind {
  daily: DailyNote;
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
  readonly memory: Memory = new Memory(() => this.p.s.time, () => this.ground(), (item) => this.stock(item), (cost) => cost.every((c) => this.p.have(c.id) >= c.n));
  private grounded = { at: -1, is: "" };
  /** The researches that open an ore which will lack (act/unstick.ts). */
  prepared: UnlockDef[] = [];
  readonly lessons = new Lessons(() => this.p.s);
  /** What was made lately, what the carriers took, what cost the people the most time. */
  readonly gauge = new Gauge();
  readonly hauls: Hauls;
  readonly daily: Daily;
  readonly demand = new Demand(this);
  readonly posts = new Posts(this);
  /** What the outposts of the villages can bring. */
  readonly trades = new Trades(this);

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
  /** The stacks the storages by age give each thing (act/places.ts); empty without the setting. */
  given = new Map<string, number>();

  /** Does no storage of the quarters have a place for this thing (an open pile takes anything, but it is soon full)? */
  unplaced = (item: string): boolean => !this.p.depots().some((d) => this.p.def(d.build).grows && holdsAge(this.p.rules, d, item));

  /**
   * May a storage be built for this thing? With the places shared out, only when its age has lacked them for a while, or
   * when none of its blocks stands: the other blocks of its age do not take it.
   */
  placesShort = (item: string): boolean => {
    if (!STOCKS.on || !ageWorkOf(this.p.rules) || this.unplaced(item)) return true;
    const since = this.memory.stocks.short[itemAge(this.p.rules, item)];
    return since !== undefined && this.p.s.time - since >= STOCKS.lasting;
  };

  /** The last quarter that found no place, and what it is for. */
  homeless: { trade: string; item?: string } | null = null;
  /** The quest in hand, and since when. */
  private quest: { id?: string; since: number } = { since: 0 };
  /** Since when there are more people than wanted: a moment of it does not count. */
  private idleFrom = 0;

  /** Only what the great work takes, the quests left aside; from age 2: the quests of age 1 make the first tools. */
  get path(): boolean {
    return this.toPath && this.p.s.age >= 2;
  }

  constructor(p: Hands, private readonly toPath = false) {
    super(p);
    this.hauls = new Hauls(p);
    this.daily = new Daily(p, () => this.bill ? this.raws() : []);
    if (ageWorkOf(p.rules)) p.enough = (item) => !!this.bill && this.full(item);
    p.seen = (s, events) => (this.gauge.look(s), this.hauls.look(s, events), this.daily.look(s));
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
    const { p } = this, group = groupSize(p.rules), over = this.free() >= group && this.people() - this.demand.wanted() >= group;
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

  /** The quarter of work where the most live too far: the next homes are rather there. */
  farthest(): Placed | undefined {
    return workWithoutHomes(this.p);
  }

  // ---------- with the game ----------

  get mind(): Mind {
    const { land } = this.p;
    return structuredClone({ daily: this.daily.note, memory: this.memory.note, tries: this.memory.tries, lessons: this.lessons.note, camp: land.camp, wide: land.wide });
  }
  set mind(m: Mind) {
    const { land } = this.p, { daily, memory, tries, lessons, camp, wide } = structuredClone(m);
    this.daily.note = { ...this.daily.note, ...daily };
    if (camp) land.camp = camp;
    land.wide = wide ?? 0;
    this.memory.tries = tries ?? {};
    if (memory) this.memory.note = memory;
    if (lessons) this.lessons.note = lessons;
  }
}
