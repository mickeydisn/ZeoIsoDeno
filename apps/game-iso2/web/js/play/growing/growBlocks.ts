/**
 * Which pieces a growing building has no room for, and what is in the way, before the player pays. The window that is
 * open asks (`look`); the generator is asked off the page, one piece at a time, for exactly what an order would ask,
 * after the units that wait. Each answer is kept until the building, its order or the ground round it changes. A piece
 * may be bought only once it is in `fits`. A building that found no room to start says why (`start`).
 *
 * The cause is not guessed: the piece is tried again as if one cause were not there, and is said to be stopped by it
 * when it then finds its room. Pure but for `grow`.
 */
import { counted } from "../../../../../../libs/engine/game/growing/free.ts";
import { askGround, askOf, askUnits, fromOf, growCauses, type GrowCause, type GrowGround } from "../../../../../../libs/engine/game/growing/land.ts";
import { waysOf } from "../../../../../../libs/engine/game/quarters/ways.ts";
import type { GrowAnswer, GrowAsk, GrowCell, GrowsDef } from "../../../../../../libs/engine/game/growing/types.ts";
import type { Ctx } from "../../../../../../libs/engine/game/ctx.ts";
import type { GameState, Placed, Rules } from "../../../../../../libs/engine/game/types.ts";
import type { GrowOff } from "../../../../../../iso-game/page/growings.ts";
import { growsOf, merged, unitsOf } from "../../../../../../libs/engine/game/growing/lookup.ts";

type Thing = Exclude<GrowCause, "lane" | "player">;
/** `room`: no single thing is in the way. */
export type BlockedBy = Thing | "room";

export interface BlocksHost {
  state(): GameState | null;
  rules(): Rules | null;
  ground(s: GameState): GrowGround | undefined;
  grow: GrowOff;
  now?: () => number;
}

/** Tiles from the building where something can be in the way of its next piece. */
const NEAR = 4;
/** Ms between two looks at the ground, when neither the building nor its order changed: the window is drawn often. */
const AGAIN = 400;
/** Ms after which an answer that did not come is no longer waited for. */
const LOST = 10_000;

type From = NonNullable<GrowAsk["from"]>;
/** What a list of units became: the building with the last one, or what stopped that one. `null`: not known (no config). */
type Tried = { from: From } | { no: BlockedBy } | null;

export class GrowBlocks {
  /** The kinds without room, as last known: a verdict stays until the next one, so nothing flickers. */
  why: ReadonlyMap<string, BlockedBy> = new Map();
  /** The kinds that have room on the ground as it is now; in neither: not known yet. */
  fits: ReadonlySet<string> = new Set();
  /** What stops the first pieces of the building; null: nothing, or not known. */
  start: BlockedBy | null = null;
  /** Grows with each change of `why`, `fits` or `start`, for who draws it. */
  version = 0;
  private id: number | null = null;
  private key = "";
  /** The building and its order at the last look at the ground, and when. */
  private seen = { stamp: "", at: 0 };
  private base: { g: GrowsDef; ask: Omit<GrowAsk, "units" | "from">; from: From; causes: Map<string, GrowCause[]> } | null = null;
  /** By the units after what stands, "a,b,c". */
  private tried = new Map<string, Tried>();
  private queue: string[] = [];
  private kinds: string[] = [];
  private startKey = "";
  /** When the ask on its way left. */
  private asked: number | null = null;
  private turn = 0;
  private now: () => number;

  constructor(private host: BlocksHost) {
    this.now = host.now ?? (() => performance.now());
  }

  /** The window shut, or shows another building. */
  clear(): void {
    this.id = this.base = null, this.key = this.startKey = "", this.kinds = [], this.tried.clear();
    if (this.why.size || this.fits.size || this.start) this.why = new Map(), this.fits = new Set(), this.start = null, this.version++;
  }

  /** The window shows `p`, whose `kinds` could be ordered now. Asks only what is not known yet. */
  look(p: Placed, kinds: string[]): void {
    const s = this.host.state(), rules = this.host.rules(), g = rules && growsOf(rules, p), grow = p.grow;
    if (!s || !rules || !g || !grow || grow.redo || grow.cut) return this.clear();
    if (p.id !== this.id) this.clear();
    if (!grow.grown.length) return this.lookStart(s, rules, g, p);
    if (this.startKey) this.clear();
    this.id = p.id;
    this.queue = unitsOf(grow.order?.units ?? []), this.kinds = kinds;
    const stamp = JSON.stringify([grow.cuts, grow.grown.length, this.queue, kinds]), at = this.now();
    if (this.base && stamp === this.seen.stamp && at - this.seen.at < AGAIN) return this.step();
    this.seen = { stamp, at };
    // the player will have walked away
    const { causes: all, ...place } = askGround(s, rules, this.host.ground(s), p);
    const causes = new Map([...all].map(([k, why]) => [k, why.filter((w) => w !== "player")] as const).filter(([, why]) => why.length));
    const ask = { config: g.config, seed: grow.seed, blocked: [...causes.keys()], ...place };
    const key = JSON.stringify([grow.cuts, grow.grown.length, grow.done, ask.blocked, ask.roads, ask.land, ask.flag, [...causes.values()]]);
    if (key !== this.key) {
      this.key = key, this.tried.clear();
      // a yes of the ground of before is no yes: the reasons stay until the new ones
      if (this.fits.size) this.fits = new Set(), this.version++;
      this.base = { g, ask, from: fromOf(grow), causes };
    }
    this.step();
  }

  /** The start, tried as the rules ask it; without room, once more for each cause, until one explains it. */
  private lookStart(s: GameState, rules: Rules, g: GrowsDef, p: Placed): void {
    this.id = p.id;
    const at = this.now();
    if (this.asked !== null && at - this.asked < LOST) return;
    const ground = this.host.ground(s), ask = askOf({ s, rules, view: ground && { growLand: () => ground } } as unknown as Ctx, p);
    const key = JSON.stringify([ask.blocked, ask.roads, ask.land, ask.flag]);
    if (key === this.startKey) return;
    this.startKey = key;
    const causes = growCauses(s, rules, ground, p.id, null);
    const left = [...new Set([...causes.values()].flat())].filter((w): w is Thing => w !== "lane" && w !== "player");
    const end = (why: BlockedBy | null) => {
      if (why !== this.start) this.start = why, this.version++;
    };
    const send = (blocked: string[], roads: boolean, got: (a: GrowAnswer) => void, slope = true) => {
      const turn = ++this.turn, { roads: ways, land, ...rest } = ask;
      this.asked = this.now();
      this.host.grow({ ...rest, ...(roads && ways ? { roads: ways } : {}), ...(slope && land ? { land } : {}), blocked }, (a) => {
        if (turn !== this.turn) return;
        this.asked = null;
        // the window shut or shows another building since: this answer is not for it
        if (this.startKey === key) got(a);
      });
    };
    send(ask.blocked, true, (a) => {
      if (a.ok || a.why === "config") return end(null);
      const next = (): void => {
        const cause = left.shift();
        if (!cause) return end("room");
        const still = [...causes].filter(([, why]) => why.some((w) => w !== cause && w !== "player")).map(([k]) => k);
        send(still, cause !== "path", (b) => b.ok ? end(cause) : next(), cause !== "steep");
      };
      next();
    });
  }

  /** The next thing to ask, or the verdicts when all is known. */
  private step(): void {
    if (!this.base || this.asked !== null && this.now() - this.asked < LOST) return;
    // the units that wait come first; one without room leaves the order
    let from = this.base.from, path = "";
    for (const kind of this.queue) {
      const at = path ? `${path},${kind}` : kind, t = this.tried.get(at);
      if (t === undefined) return this.try(at, kind, from);
      if (t && "from" in t) from = t.from;
      path = at;
    }
    const why = new Map<string, BlockedBy>(), fits = new Set<string>();
    let next: (() => void) | null = null;
    for (const kind of this.kinds) {
      const at = path ? `${path},${kind}` : kind, t = this.tried.get(at);
      if (t === undefined) {
        next ??= () => this.try(at, kind, from);
        // what was said before holds until it is known
        const old = this.why.get(kind);
        if (old) why.set(kind, old);
      } else if (t && "no" in t) why.set(kind, t.no);
      else if (t) fits.add(kind);
    }
    if (JSON.stringify([[...why], [...fits]]) !== JSON.stringify([[...this.why], [...this.fits]])) this.why = why, this.fits = fits, this.version++;
    next?.();
  }

  /** Asks for one unit; without room, once more for each cause near, until one of them explains it. */
  private try(at: string, kind: string, from: From): void {
    const base = this.base!, units = askUnits(base.g, [kind]);
    const end = (t: Tried) => (this.tried.set(at, t), this.step());
    // the free ways grow with the units that come before
    const ways = base.ask.ways && { ways: waysOf(base.g, counted(base.g, from.done)) };
    const send = (blocked: string[], got: (a: GrowAnswer) => void, roads = true, slope = true) => {
      const turn = ++this.turn, { roads: lanes, land, ...ask } = base.ask;
      this.asked = this.now();
      this.host.grow({ ...ask, ...ways, ...(roads && lanes ? { roads: lanes } : {}), ...(slope && land ? { land } : {}), blocked, from, units }, (a) => {
        if (turn !== this.turn) return;
        this.asked = null;
        // the ground changed meanwhile, or the window shut: on with what is asked now
        if (this.base !== base) return this.step();
        got(a);
      });
    };
    const fits = (a: GrowAnswer): a is GrowAnswer & { ok: true } => a.ok && a.steps.length > 0;
    send(base.ask.blocked, (a) => {
      if (fits(a)) return end({ from: { names: a.names, grown: a.grown, closed: a.closed, ...(a.relief ? { relief: a.relief } : {}), done: merged([...unitsOf(from.done), kind]) } });
      if (!a.ok && a.why === "config") return end(null);
      const left = suspects(base.causes, [...from.grown, ...from.closed ?? []]);
      const next = (): void => {
        const cause = left.shift();
        if (!cause) return end({ no: "room" });
        const still = [...base.causes].filter(([, why]) => why.some((w) => w !== cause)).map(([k]) => k);
        send(still, (b) => fits(b) ? end({ no: cause }) : next(), cause !== "path", cause !== "steep");
      };
      next();
    });
  }
}

/** The causes that alone forbid tiles near the building, the one that forbids most first. */
function suspects(causes: Map<string, GrowCause[]>, cells: GrowCell[]): Thing[] {
  const count = new Map<Thing, number>();
  for (const [k, [why, ...more]] of causes) {
    if (more.length || why === "lane" || why === "player") continue;
    const [x, y] = k.split(",").map(Number);
    if (cells.some((c) => Math.abs(c[0] - x) <= NEAR && Math.abs(c[1] - y) <= NEAR)) count.set(why, (count.get(why) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1]).map(([why]) => why);
}
