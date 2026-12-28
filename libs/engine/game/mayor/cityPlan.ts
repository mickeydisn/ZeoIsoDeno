/**
 * Where the quarters of the robot go, from the first home on: the plan of the mayor (../cityMayor/decide.ts), whose streets
 * bend with the land and whose quarters stand along them. The robot decides what comes and pays for it, the plan where.
 */
import { choose, middle } from "../cityMayor/decide.ts";
import { cityNow, keepFree, offSeams, type PlanAsk } from "../cityMayor/ground.ts";
import { joinLine } from "../cityMayor/join.ts";
import { type MayorOrder, newMayor, type Section, type Skipped } from "../cityMayor/types.ts";
import { streetTiles } from "../streets/route.ts";
import type { BuildDef, GameState, Placed, Point } from "../types.ts";
import type { Hands } from "./hands.ts";

/** Streets laid at most before a quarter finds its place; pieces of old paths made wide after it. */
const STREETS = 6, MENDS = 4;
/** Plans read again at most when the rules refuse all their places. */
const TRIES = 3;
/** The side of the square of the camp. */
const SIDE = 5;

export class CityPlan {
  private skipped: Skipped[] = [];
  /** The last place given: asked again just before the quarter is put up. */
  private last?: { id: string; item?: string; at: Point };

  /** `ok`: may this quarter be founded there? `shut`: the ground that is not for the city. */
  constructor(private p: Hands, private ok: (def: BuildDef, at: Point) => boolean, private shut: () => (x: number, y: number) => boolean) {}

  /** The place of a quarter; a street is laid only when those that stand have no plot left. Null: no place along the streets. */
  quarter(def: BuildDef, item?: string): Point | null {
    const { p } = this;
    const { last } = this;
    if (last?.id === def.id && last.item === item && this.ok(def, last.at)) return last.at;
    for (let n = 0, tries = 0; n < STREETS && tries < TRIES;) {
      const sections = this.read({ do: "quarter", build: def.id }, item);
      if (!sections.length) return null;
      if (!sections[0].quarter) {
        n++;
        if (!sections.some((s) => this.lay(s))) tries++;
        continue;
      }
      for (const s of sections) {
        if (this.ok(def, s.quarter!)) {
          this.last = { id: def.id, item, at: { x: s.quarter!.x, y: s.quarter!.y } };
          return this.last.at;
        }
        this.skip(s);
      }
      tries++;
    }
    return null;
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
  private read(want: MayorOrder, item?: string): Section[] {
    const all = this.city(want);
    if (!all) return [];
    const needs = item && all.needs.some((n) => n.item === item) ? all.needs.filter((n) => n.item === item) : all.needs, ask = { ...all, want, needs };
    return choose(want.do === "quarter" ? offSeams(ask) : ask, this.skipped);
  }

  /** The city as it stands, read once for each state of the game. */
  private city(want: MayorOrder): PlanAsk | null {
    if (this.seen.s !== this.p.s) this.seen = { s: this.p.s, ask: this.look(want) };
    return this.seen.ask;
  }
  private seen: { s?: GameState; ask: PlanAsk | null } = { ask: null };

  private look(want: MayorOrder): PlanAsk | null {
    const { p } = this, { camp } = p.land, mayor = { ...newMayor(p.s.mayor?.seed ?? 1), mode: "orders" as const, orders: [want] };
    // the square of the camp is the centre: it is there from the start and never moves
    const cells = Array.from({ length: SIDE * SIDE }, (_, i) => ({ x: camp.x + i % SIDE, y: camp.y + Math.floor(i / SIDE) }));
    const ask: PlanAsk | null = cityNow({ ...p.s, mayor }, p.rules, p.world.view, cells);
    if (!ask) return null;
    keepFree(ask.land, this.shut());
    // the streets nearest to the centre first: the city fills before it spreads
    ask.pull = camp;
    return ask;
  }

  private lay(s: Section): boolean {
    const done = this.path(s.roads.flatMap((road) => s.width === 2 ? streetTiles(road) : road));
    if (!done) this.skip(s);
    return done;
  }

  private path(tiles: Point[]): boolean {
    const { p } = this, taken = new Set(p.s.placed.flatMap((q) => q.cells.map((c) => `${c.x},${c.y}`)));
    const free = tiles.filter((t) => !taken.has(`${t.x},${t.y}`) && !p.s.paths[`${t.x},${t.y}`] && !p.world.water(t.x, t.y));
    if (!free.length) return false;
    const before = p.s.paths;
    p.send({ type: "path", tiles: free, on: true });
    return p.s.paths !== before;
  }

  private skip(s: Section): void {
    this.skipped = [...this.skipped, { ...middle(s), what: s.what, ...(s.quarter ? { build: s.quarter.build } : {}), why: "refused" }].slice(-40);
  }
}
