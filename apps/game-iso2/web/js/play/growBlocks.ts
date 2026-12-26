/**
 * Which pieces a growing building has no room for, and what is in the way, before the player pays. The window that is
 * open asks (`look`); the generator is asked off the page, one piece at a time, for exactly what an order would ask,
 * after the units that wait. Each answer is kept until the building, its order or the ground round it changes.
 *
 * The cause is not guessed: the piece is tried again as if one cause were not there, and is said to be stopped by it
 * when it then finds its room. Pure but for `grow`.
 */
import { askUnits, growCauses, type GrowCause, type GrowGround, growsOf, merged, roadsOf, unitsOf } from "../../../../../libs/engine/game/growing.ts";
import type { GrowAnswer, GrowAsk, GrowCell, GrowsDef } from "../../../../../libs/engine/game/growTypes.ts";
import type { GameState, Placed, Rules } from "../../../../../libs/engine/game/types.ts";
import type { GrowOff } from "./growings.ts";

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
  /** Grows with each change of `why`, for who draws it. */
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
  /** When the ask on its way left. */
  private asked: number | null = null;
  private turn = 0;
  private now: () => number;

  constructor(private host: BlocksHost) {
    this.now = host.now ?? (() => performance.now());
  }

  /** The window shut, or shows another building. */
  clear(): void {
    this.id = this.base = null, this.key = "", this.kinds = [], this.tried.clear();
    if (this.why.size) this.why = new Map(), this.version++;
  }

  /** The window shows `p`, whose `kinds` could be ordered now. Asks only what is not known yet. */
  look(p: Placed, kinds: string[]): void {
    const s = this.host.state(), rules = this.host.rules(), g = rules && growsOf(rules, p), grow = p.grow;
    if (!s || !g || !grow?.grown.length || grow.redo || grow.cut) return this.clear();
    if (p.id !== this.id) this.clear();
    this.id = p.id;
    this.queue = unitsOf(grow.order?.units ?? []), this.kinds = kinds;
    const stamp = JSON.stringify([grow.cuts, grow.grown.length, this.queue, kinds]), at = this.now();
    if (this.base && stamp === this.seen.stamp && at - this.seen.at < AGAIN) return this.step();
    this.seen = { stamp, at };
    // the player will have walked away
    const causes = new Map([...growCauses(s, rules, this.host.ground(s), p.id)].map(([k, why]) => [k, why.filter((w) => w !== "player")] as const).filter(([, why]) => why.length));
    const ask = { config: g.config, seed: grow.seed, blocked: [...causes.keys()], ...roadsOf(s, p, g.reach), reach: g.reach };
    const key = JSON.stringify([grow.cuts, grow.grown.length, grow.done, ask.blocked, ask.roads, [...causes.values()]]);
    if (key !== this.key) {
      this.key = key, this.tried.clear();
      this.base = { g, ask, from: { names: grow.names, grown: grow.grown, closed: grow.closed, done: grow.done }, causes };
    }
    this.step();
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
    const why = new Map<string, BlockedBy>();
    let next: (() => void) | null = null;
    for (const kind of this.kinds) {
      const at = path ? `${path},${kind}` : kind, t = this.tried.get(at);
      if (t === undefined) {
        next ??= () => this.try(at, kind, from);
        // what was said before holds until it is known
        const old = this.why.get(kind);
        if (old) why.set(kind, old);
      } else if (t && "no" in t) why.set(kind, t.no);
    }
    if (JSON.stringify([...why]) !== JSON.stringify([...this.why])) this.why = why, this.version++;
    next?.();
  }

  /** Asks for one unit; without room, once more for each cause near, until one of them explains it. */
  private try(at: string, kind: string, from: From): void {
    const base = this.base!, units = askUnits(base.g, [kind]);
    const end = (t: Tried) => (this.tried.set(at, t), this.step());
    const send = (blocked: string[], got: (a: GrowAnswer) => void, roads = true) => {
      const turn = ++this.turn, { roads: ways, ...ask } = base.ask;
      this.asked = this.now();
      this.host.grow({ ...ask, ...(roads && ways ? { roads: ways } : {}), blocked, from, units }, (a) => {
        if (turn !== this.turn) return;
        this.asked = null;
        // the ground changed meanwhile, or the window shut: on with what is asked now
        if (this.base !== base) return this.step();
        got(a);
      });
    };
    const fits = (a: GrowAnswer): a is GrowAnswer & { ok: true } => a.ok && a.steps.length > 0;
    send(base.ask.blocked, (a) => {
      if (fits(a)) return end({ from: { names: a.names, grown: a.grown, closed: a.closed, done: merged([...unitsOf(from.done), kind]) } });
      if (!a.ok && a.why === "config") return end(null);
      const left = suspects(base.causes, [...from.grown, ...from.closed ?? []]);
      const next = (): void => {
        const cause = left.shift();
        if (!cause) return end({ no: "room" });
        const still = [...base.causes].filter(([, why]) => why.some((w) => w !== cause)).map(([k]) => k);
        send(still, (b) => fits(b) ? end({ no: cause }) : next(), cause !== "path");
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
