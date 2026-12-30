/**
 * The rules of « Ma belle ville »: turn after turn a few cards are dealt, one is built. What a town is worth is what its
 * blocks make, as much more as its bonuses say, less for what its people lack, and its beauty over it. The bonuses, their
 * caps, the places, the decor and the rest are those of the game (settings.quarters). Pure, the same for the same seed.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import type { DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import type { BonusOn, KindRole } from "@iso-engine/game/quarters/types.ts";
import type { Level } from "../beasts/hero.ts";
import type { Piece, TownBook } from "./book.ts";
import { TURNS } from "./towns.ts";

/** What is needed to win: as much of what a hurried builder reaches; the cards of a hand; the times one may ask for others. */
const LEVEL: Record<Level, { wants: number; cards: number; again: number }> = { easy: { wants: 0.85, cards: 4, again: 3 }, normal: { wants: 1, cards: 3, again: 2 }, hard: { wants: 1.12, cards: 3, again: 1 } };
/** Points of a block that is the first of its kind, of two trades that go well together, of a wish and of each one after it. */
const FRESH = 30, PAIR = 60, WISH = 100, MORE = 40;
/** Taken off for each decoration, or rest, that is missing, percent. */
export const LACKS = { decor: 10, rest: 15 };
/** The places there are round the first court. */
const PLACES = 4;
/** One card in so many brings two. */
const GOLD = 7;
/** Hurried builders asked, for the points to reach. */
const TRIED = 24;

export interface Card { id: string; two: boolean }
/** What the council would like: so many more of one kind of thing. */
export interface Wish { says: string; is: (p: Piece) => boolean; had: number; n: number; worth: number }
/** The town as it stands, in numbers. */
export interface Sum {
  score: number;
  /** What the blocks make by themselves; what the bonuses add, percent; what is lacking, percent; the beauty. */
  makes: number;
  bonus: number;
  lack: number;
  beauty: number;
  /** Each bonus, with what counts of it. */
  bonuses: { on: BonusOn; n: number; full: boolean }[];
  /** How many of each are there, and are needed; `null`: this town has none to deal. */
  decor: { had: number; needs: number } | null;
  rest: { had: number; needs: number } | null;
  /** Places taken; `max` Infinity: it has no court to deal, all may come. */
  places: { used: number; max: number };
  beds: number;
  capacity: number;
  hands: number;
  /** Kinds there are, of all those there may be. */
  kinds: number;
  pairs: [string, string][];
}
export type TownEvent = "built" | "gold" | "wish" | "bonus" | "end";

const ROLE_WISH: Partial<Record<KindRole, [string, string]>> = { decor: ["décor", "décors"], rest: ["lieu de repos", "lieux de repos"], court: ["cour", "cours"], bonus: ["bonus", "bonus"] };

export class Town {
  built: string[] = [];
  hand: Card[] = [];
  /** What was won beside: the wishes. */
  extra = 0;
  wishes = 0;
  wish: Wish | null = null;
  again: number;
  readonly turns: number;
  /** The points to win. */
  readonly wants: number;
  events: TownEvent[] = [];
  now: Sum;
  private by: Map<string, Piece>;
  private rng: () => number;

  constructor(readonly book: TownBook, readonly level: Level, readonly size: DungeonSize, readonly seed: number, wants?: number) {
    this.by = new Map(book.pieces.map((p) => [p.id, p])), this.rng = subRng(seed, "town cards");
    this.turns = TURNS[size], this.again = LEVEL[level].again;
    this.now = this.sum();
    this.wants = wants ?? wantsOf(book, level, size, seed);
    this.asks(), this.deal();
  }
  get turn(): number {
    return this.taken;
  }
  private taken = 0;
  get over(): boolean {
    return this.taken >= this.turns;
  }
  get won(): boolean {
    return this.over && this.now.score >= this.wants;
  }
  piece = (id: string): Piece => this.by.get(id)!;

  sum(built: readonly string[] = this.built): Sum {
    const { book, by } = this, { rules } = book, all = built.map((id) => by.get(id)!), has = (role: KindRole) => book.pieces.some((p) => p.role === role), n = (role: KindRole) => all.filter((p) => p.role === role).length;
    const makers = all.filter((p) => !p.role), branches = [...new Set(makers.flatMap((p) => p.branch ?? []))], much = new Map<string, number>();
    for (const p of makers) if (p.branch) much.set(p.branch, (much.get(p.branch) ?? 0) + 1);
    const main = branches.reduce<string | undefined>((a, b) => !a || much.get(b)! > much.get(a)! ? b : a, undefined);
    const gifts = all.flatMap((p) => p.bonus), cap = (on: BonusOn) => on === "food" ? rules.food : rules.bonus;
    const serves = (b: Piece["bonus"][number], p: Piece) => !b.for || (p.branch ? b.for.includes(p.branch) || (b.for.includes("main") && p.branch === main) : b.for.includes("main"));
    let makes = 0, more = 0;
    for (const p of makers) {
      const got = new Map<BonusOn, number>();
      for (const b of gifts) if (serves(b, p)) got.set(b.on, Math.min(cap(b.on), (got.get(b.on) ?? 0) + b.n));
      makes += p.worth, more += p.worth * [...got.values()].reduce((a, b) => a + b, 0) / 100;
    }
    const totals = new Map<BonusOn, number>();
    for (const b of gifts) totals.set(b.on, (totals.get(b.on) ?? 0) + b.n);
    // (what lies about needs nothing for itself)
    const blocks = all.filter((p) => p.role !== "decor" && p.role !== "rest").length;
    const need = (role: "decor" | "rest", per: number) => has(role) ? { had: n(role), needs: Math.floor(blocks / per) } : null;
    const decor = need("decor", rules.decorPer), rest = need("rest", rules.restPer), missing = (o: typeof decor) => o ? Math.max(0, o.needs - o.had) : 0;
    const lack = Math.min(rules.lack, missing(decor) * LACKS.decor + missing(rest) * LACKS.rest), pairs = book.pairs.filter((p) => p.every((b) => much.has(b)));
    const kinds = new Set(built).size, beauty = all.reduce((s, p) => s + (p.role ? p.worth : 0), 0) + kinds * FRESH + pairs.length * PAIR + this.extra;
    return {
      score: Math.round((makes + more) * (1 - lack / 100) + beauty), makes, bonus: makes ? Math.round(more / makes * 100) : 0, lack, beauty,
      bonuses: [...totals].map(([on, n]) => ({ on, n: Math.min(n, cap(on)), full: n >= cap(on) })), decor, rest,
      places: { used: makers.length, max: has("court") ? PLACES + all.reduce((s, p) => s + p.places, 0) : Infinity },
      beds: all.reduce((s, p) => s + p.beds, 0), capacity: all.reduce((s, p) => s + p.capacity, 0), hands: all.reduce((s, p) => s + p.hands, 0), kinds, pairs,
    };
  }
  private units = ({ id, two }: Card): string[] => two ? [id, id] : [id];
  /** The points a card brings at once. */
  gain = (c: Card): number => this.sum([...this.built, ...this.units(c)]).score - this.now.score;

  private may(p: Piece, n: number): boolean {
    const { built, now } = this, count = built.filter((id) => id === p.id).length;
    return count + n <= p.most && (p.role || now.places.used + n <= now.places.max) && (!p.asks.length || p.asks.some((a) => built.includes(a))) as boolean;
  }
  /** A new hand; what is urgent comes more often, and a court when there is no place left. */
  private deal(): void {
    const { rng, now, wish } = this, can = this.book.pieces.filter((p) => this.may(p, 1)), hand: Card[] = [];
    const left = now.places.max - now.places.used, short = (o: Sum["decor"], per: number) => !!o && o.had * per <= now.places.used + 2;
    const heft = (p: Piece) => (p.role === "court" ? left < 2 ? 4 : left < 4 ? 1.6 : 0.5 : p.role === "decor" ? short(now.decor, this.book.rules.decorPer) ? 1.5 : 0.35 : p.role === "rest" ? short(now.rest, this.book.rules.restPer) ? 1.4 : 0.4 : p.role === "monument" ? this.taken > this.turns / 2 ? 2.5 : 0.3 : p.role ? 1.1 : 1.3) * (wish?.is(p) ? 2 : 1) * (this.built.includes(p.id) ? 0.75 : 1);
    const draw = (from: Piece[]) => {
      if (!from.length) return;
      let at = rng() * from.reduce((s, p) => s + heft(p), 0);
      const p = from.find((p) => (at -= heft(p)) <= 0) ?? from.at(-1)!;
      hand.push({ id: p.id, two: rng() < 1 / GOLD && this.may(p, 2) }), can.splice(can.indexOf(p), 1);
    };
    // when all is full, the only way on is there; else something that makes, always
    draw(can.filter((p) => left < 1 ? p.role === "court" : !p.role));
    while (hand.length < LEVEL[this.level].cards && can.length) draw(can);
    this.hand = hand.sort(() => rng() - 0.5);
  }
  /** What the council asks for next: something it can have. */
  private asks(): void {
    const { rng, book, built, now } = this, left = this.turns - this.taken, all: Omit<Wish, "had" | "worth">[] = [];
    if (left < 3) return void (this.wish = null);
    for (const [role, [one, more]] of Object.entries(ROLE_WISH) as [KindRole, [string, string]][]) {
      const kinds = book.pieces.filter((p) => p.role === role && this.may(p, 1)), n = role === "bonus" || left < 6 ? 1 : 2;
      if (kinds.length) all.push({ says: `Pose ${n > 1 ? `${n} ${more}` : `${/^cour/.test(one) ? "une" : "un"} ${one}`}`, is: (p) => p.role === role, n });
    }
    for (const p of book.pieces) if (!p.role && !built.includes(p.id) && this.may(p, 1) && now.places.used < now.places.max) all.push({ says: `Construis : ${p.name}`, is: (o) => o.id === p.id, n: 1 });
    for (const [id, name] of Object.entries(book.branches)) if (book.pieces.filter((p) => p.branch === id).length > 1) all.push({ says: `2 blocs « ${name} »`, is: (p) => p.branch === id, n: 2 });
    // (not twice the same)
    const fresh = all.filter((w) => w.says !== this.wish?.says), w = fresh[Math.floor(rng() * fresh.length)];
    this.wish = w ? { ...w, had: 0, worth: WISH + MORE * this.wishes } : null;
  }

  /** The card `i` is built. */
  pick(i: number): Card | null {
    const c = this.hand[i];
    if (!c || this.over) return null;
    const p = this.piece(c.id), units = this.units(c), was = this.now.bonus;
    this.built.push(...units), this.taken++;
    this.events.push(c.two ? "gold" : "built");
    if (this.wish?.is(p) && (this.wish.had += units.length) >= this.wish.n) {
      this.extra += this.wish.worth, this.wishes++, this.again++, this.events.push("wish");
      this.now = this.sum(), this.asks();
    }
    this.now = this.sum();
    if (this.now.bonus >= was + 5) this.events.push("bonus");
    if (this.over) this.hand = [], this.events.push("end");
    else this.deal();
    return c;
  }
  /** Other cards. */
  redeal(): boolean {
    if (!this.again || this.over) return false;
    return this.again--, this.deal(), true;
  }
  /** What found no room is taken back, and its turn with it. */
  undo(ids: readonly string[]): void {
    for (const id of ids) this.built.splice(this.built.lastIndexOf(id), 1);
    this.taken--, this.now = this.sum(), this.deal();
  }
}

/** What hurried builders reach there, each taking what pays at once: as much of the middle one as the level says. */
export function wantsOf(book: TownBook, level: Level, size: DungeonSize, seed: number): number {
  const got: number[] = [];
  for (let i = 0; i < TRIED; i++) {
    const t = new Town(book, "normal", size, seed * 31 + i, 0);
    while (!t.over) t.pick(quickest(t));
    got.push(t.now.score);
  }
  return Math.round(got.sort((a, b) => a - b)[TRIED >> 1] * LEVEL[level].wants / 50) * 50;
}
/** The card that pays the most at once. */
export const quickest = (t: Town): number => t.hand.map((c, i) => [t.gain(c), i]).reduce((a, b) => b[0] > a[0] ? b : a)[1];
