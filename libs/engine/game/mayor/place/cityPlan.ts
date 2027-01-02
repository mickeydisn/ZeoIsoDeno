/**
 * Where the quarters of the robot go, from the first home on: the plan of the mayor (../../cityMayor/plan/decide.ts), whose streets
 * bend with the land and whose quarters stand along them. The robot decides what comes and pays for it, the plan where.
 */
import { choose, middle } from "../../cityMayor/plan/decide.ts";
import { cityNow, keepFree, offSeams, type PlanAsk } from "../../cityMayor/plan/ground.ts";
import { joinLine } from "../../cityMayor/day/join.ts";
import { type MayorOrder, newMayor, type Section, type Skipped } from "../../cityMayor/types.ts";
import { bridgeLimit } from "../../research/effects.ts";
import { bridgeCost } from "../../roads/paths.ts";
import { streetTiles } from "../../streets/route.ts";
import type { BuildDef, GameState, Placed, Point } from "../../types.ts";
import type { Hands } from "../act/hands.ts";
import { EWSN } from "../../../core/sides.ts";

/** Streets laid at most before a quarter finds its place; pieces of old paths made wide after it. */
const STREETS = 3, MENDS = 4;
/** Plans read again at most when the rules refuse all their places. */
const TRIES = 3;
/** The side of the square of the camp. */
const SIDE = 5;

/** A tile without a path counts as this many. */
const OFF_PATHS = 2;
/** The paths begin this near to a place at most. */
const NEAR = 8;

/** The tiles of path, each with the length of the walk to it from the paths near `at`. */
function walksFrom(s: GameState, at: Point): (Point & { d: number })[] {
  const out: (Point & { d: number })[] = [], seen = new Set<string>();
  const add = (x: number, y: number, d: number) => {
    const k = `${x},${y}`;
    if (!s.paths[k] || seen.has(k)) return;
    seen.add(k);
    out.push({ x, y, d });
  };
  for (let dx = -NEAR; dx <= NEAR; dx++) for (let dy = -NEAR; dy <= NEAR; dy++) add(at.x + dx, at.y + dy, 0);
  for (const t of out) for (const [dx, dy] of EWSN) add(t.x + dx, t.y + dy, t.d + 1);
  return out;
}

export class CityPlan {
  private skipped: Skipped[] = [];
  /** The last place given: asked again just before the quarter is put up. */
  private last?: { id: string; item?: string; pull?: Point; at: Point };
  /** The tiles of street the mayor took away (rearrange.ts). */
  closed: () => readonly string[] = () => [];
  /** The next quarter comes rather there than near the centre. */
  pull?: Point;

  /** `ok`: may this quarter be founded there? `shut`: the ground that is not for the city. */
  constructor(private p: Hands, private ok: (def: BuildDef, at: Point) => boolean, private shut: () => (x: number, y: number) => boolean) {}

  /** The place of a quarter; a street is laid only when those that stand have no plot left. Null: no place along the streets. */
  quarter(def: BuildDef, item?: string): Point | null {
    const { last } = this;
    if (last?.id === def.id && last.item === item && last.pull === this.pull && this.ok(def, last.at)) return last.at;
    for (let n = 0, tries = 0; n < STREETS && tries < TRIES;) {
      const sections = this.read({ do: "quarter", build: def.id }, item);
      if (!sections.length) return null;
      if (!sections[0].quarter) {
        n++;
        if (!sections.some((s) => this.lay(s))) tries++;
        continue;
      }
      for (const s of this.nearest(sections)) {
        if (this.ok(def, s.quarter!)) {
          this.last = { id: def.id, item, pull: this.pull, at: { x: s.quarter!.x, y: s.quarter!.y } };
          return this.last.at;
        }
        this.skip(s);
      }
      tries++;
    }
    return null;
  }

  /** The places in the order of the walk along the paths that stand, from the pull or the centre: a river makes a near place far. */
  private nearest(sections: Section[]): Section[] {
    const from = this.pull ?? this.p.land.camp, walks = walksFrom(this.p.s, from);
    const walk = ({ x, y }: Point) => {
      let best = OFF_PATHS * Math.hypot(x - from.x, y - from.y);
      for (const w of walks) best = Math.min(best, w.d + OFF_PATHS * Math.hypot(w.x - x, w.y - y));
      return best;
    };
    return sections.filter((s) => s.quarter).map((s) => ({ s, d: walk(s.quarter!) })).sort((a, b) => a.d - b.d).map(({ s }) => s);
  }

  /** What the planner offers, for an order or for the city it makes alone (wish/city.ts). */
  next(want: MayorOrder | { do: "auto" }): Section[] {
    return this.read(want);
  }

  /** The old paths made two wide, and a street to what has none. */
  mend(): void {
    for (let n = 0; n < MENDS && this.street({ do: "mend" }); n++);
  }

  /** The street from a quarter to the one it stands along; false: it is far from all. */
  join(q: Placed): boolean {
    const line = q.grow?.grown.length ? joinLine(this.p.s, q, this.p.world.view) : null;
    return !!line && this.path(streetTiles(line));
  }

  private street(want: MayorOrder): boolean {
    return this.read(want).some((s) => !s.quarter && this.lay(s));
  }

  /** What the plan offers for this order. `item`: only the patches of what is wanted count. */
  private read(want: PlanAsk["want"], item?: string): Section[] {
    const all = this.city(want);
    if (!all) return [];
    const needs = item && all.needs.some((n) => n.item === item) ? all.needs.filter((n) => n.item === item) : all.needs, ask = { ...all, want, needs };
    return choose(want.do === "quarter" ? offSeams(ask) : ask, this.skipped);
  }

  /** The city as it stands, read once for each state of the game. */
  private city(want: PlanAsk["want"]): PlanAsk | null {
    const auto = want.do === "auto";
    if (this.seen.s !== this.p.s || this.seen.pull !== this.pull || this.seen.auto !== auto) this.seen = { s: this.p.s, pull: this.pull, auto, ask: this.look(want) };
    return this.seen.ask;
  }
  private seen: { s?: GameState; pull?: Point; auto?: boolean; ask: PlanAsk | null } = { ask: null };

  private look(want: PlanAsk["want"]): PlanAsk | null {
    const { p } = this, { camp } = p.land, mayor = { ...newMayor(p.s.mayor?.seed ?? 1), ...(want.do === "auto" ? { mode: "auto" as const } : { mode: "orders" as const, orders: [want] }) };
    // the square of the camp is the centre: it is there from the start and never moves
    const cells = Array.from({ length: SIDE * SIDE }, (_, i) => ({ x: camp.x + i % SIDE, y: camp.y + Math.floor(i / SIDE) }));
    const ask: PlanAsk | null = cityNow({ ...p.s, mayor }, p.rules, p.world.view, cells);
    if (!ask) return null;
    keepFree(ask.land, this.shut());
    // the streets nearest to the centre first: the city fills before it spreads
    // (the planner's own city keeps its way of spreading)
    ask.pull = this.pull ?? (want.do === "auto" ? p.s.mayor?.pull : camp);
    ask.compact = want.do !== "auto";
    return ask;
  }

  lay(s: Section): boolean {
    const closed = new Set(this.closed()), fresh = s.roads.flat().filter((t) => !this.p.s.paths[`${t.x},${t.y}`]);
    // taken away because nobody walked there: not laid again
    const vain = fresh.filter((t) => closed.has(`${t.x},${t.y}`)).length > fresh.length / 2, done = !vain && this.path(s.roads.flatMap((road) => s.width === 2 ? streetTiles(road) : road));
    if (!done) this.skip(s);
    return done;
  }

  private path(tiles: Point[]): boolean {
    const { p } = this, taken = new Set(p.s.placed.flatMap((q) => q.cells.map((c) => `${c.x},${c.y}`)));
    const open = tiles.filter((t) => !taken.has(`${t.x},${t.y}`) && !p.s.paths[`${t.x},${t.y}`]);
    // the bridge of a planned street, when the research is done and the wood is in the bag
    const wet = p.world.view.water!(open), price = bridgeCost(p.s, p.rules);
    const bridged = price !== undefined && wet.length <= bridgeLimit(p.s, p.rules) && p.held("wood") >= wet.length * price;
    const free = bridged ? open : open.filter((t) => !p.world.water(t.x, t.y));
    if (!free.length) return false;
    const before = p.s.paths;
    p.send({ type: "path", tiles: free, on: true });
    return p.s.paths !== before;
  }

  skip(s: Section): void {
    this.skipped = [...this.skipped, { ...middle(s), what: s.what, ...(s.quarter ? { build: s.quarter.build } : {}), why: "refused" }].slice(-40);
  }
}
