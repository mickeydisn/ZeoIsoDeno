/** The ground of the city: what is taken, what is kept for the quarters, what stands on a tile. */
import { newGraphIndex, routeSpan } from "../../../roads/graph.ts";
import { courtOf, opensOn } from "../../../people/courts.ts";
import { growStamp, levelsOf } from "../../../quarters/ground.ts";
import { withFarm } from "../../../day/nourriture.ts";
import { givesItem, harvestRuleFor } from "../../../rules/lookup.ts";
import { footprintOf } from "../../../sites/footprints.ts";
import { campRefusal } from "../../../quarters/room.ts";
import { revealed } from "../../../land/fog.ts";
import type { BuildDef, Placed, Point } from "../../../types.ts";
import { likely, livingLand, ofTown } from "../../../cityMayor/plan/town.ts";
import { boundsOf, claimFor } from "../../../cityMayor/plan/ground.ts";
import { offStreets, reservedOf } from "../../../cityMayor/plan/room.ts";
import type { Hands } from "../../act/hands.ts";
import { monoTaken } from "../../../mono/look.ts";
import { PLAZA } from "../square.ts";
import { type Box, box, landAt, within } from "../../../streets/plots.ts";
import { BOXES, BIG, HAMLET, CITY, digsOre, STREETS, SPREAD } from "../landConfig.ts";
import { GROW_GAP, type GrowGround, startAsk } from "../../../growing/land.ts";
import type { GrowAnswer } from "../../../growing/types.ts";
import { dist } from "../../../common.ts";
import { EWSN } from "../../../../core/sides.ts";

export const key = (x: number, y: number) => `${x},${y}`;
export const SIDES = EWSN;
export const boxOf = (id: string, at: Point, out = false): Box => {
  const b = out ? HAMLET : BOXES[id] ?? BIG;
  return box(at.x + b.x0, at.x + b.x1, at.y + b.y0, at.y + b.y1);
};

export interface Spot extends Point {
  cells: Point[];
  road: Point[];
}

export class Ground {
  constructor(protected p: Hands) {}

  /** The middle of the city: where the first fire burns; a planet may have its own landing (colony.ts). */
  camp: Point = { x: 2, y: 2 };

  /** Places the rules refused. */
  readonly bad = new Set<string>();

  protected sizes = new Map<string, { w: number; h: number }>();

  /** Far from the city? A piece stands where its quarter starts, however far that one has grown. */
  isOutpost = (q: Point & { part?: Placed["part"] }): boolean => dist((q.part && this.p.at(q.part!.of)) ?? q, this.camp) > CITY + this.spread();

  /** How many times the city was let go farther out, because it was full. */
  wide = 0;

  protected spread = (): number => (Math.max(0, this.p.s.age - 3) + this.wide) * SPREAD;

  size(def: BuildDef) {
    let s = this.sizes.get(def.id);
    if (!s) {
      s = footprintOf(def.building) ?? { w: 3, h: 3 }; // a look without a model of its own
      this.sizes.set(def.id, s);
    }
    return s;
  }

  /** So far that no street goes there: only a train. */
  beyond = (q: Point & { part?: Placed["part"] }): boolean => dist((q.part && this.p.at(q.part!.of)) ?? q, this.camp) > STREETS;

  /** Does a path or a court join these two? */
  meets = (a: Placed, b: Placed): boolean => routeSpan(this.p.s, a.id, b.id, this.p.rules, this.p.world.view, newGraphIndex()) !== null;

  /** The deposits of `item`: what a mine digs, not the loose rocks. */
  /** A mine found its deposit on the other side of the water: a bridge is worth its research. */
  overWater = false;

  /** Would this quarter stand over a deposit? What lies under it could not be dug any more. */
  protected overOre(def: BuildDef, at: Point): boolean {
    if (digsOre(def)) return false;
    const own = this.planned(def, at, false);
    this.ores ??= [...new Set(this.p.rules.builds.filter(digsOre).flatMap((b) => b.grows!.kinds.flatMap((k) => k.near === "ore" ? this.p.def(k.gives!.work!.build).extractor?.item ?? [] : [])))].flatMap((item) => this.seams(item));
    return this.ores.some((q) => within(own, q.x, q.y));
  }

  protected seams = (item: string): readonly Point[] => {
    const { p } = this, all = p.world.of(item), was = this.seen.get(item);
    // (where they are never changes, but the page may know more of the land later)
    if (was && was.all === all && was.n === all.length) return was.list;
    const list = all.filter((t) => p.world.view.amount?.(t.x, t.y) !== undefined);
    this.seen.set(item, { all, n: all.length, list });
    this.ores = undefined;
    return list;
  };

  protected seen = new Map<string, { all: readonly Point[]; n: number; list: Point[] }>();

  /** All the deposits a quarter of mines digs. */
  protected ores?: readonly Point[];

  /** The plants giving `item` around, those the fields have grown included (as the rules count them). */
  standing(mid: Point, radius: number, item: string): number {
    const { p } = this, view = withFarm(p.world.view, p.s)!;
    return view.near!(mid.x, mid.y, radius).filter((q) => givesItem(harvestRuleFor(p.rules, q.sheet, q.label), item) && p.s.harvested[key(q.x, q.y)] !== null).length;
  }

  protected plaza = (b: Box): Box => box(this.camp.x + b.x0, this.camp.x + b.x1, this.camp.y + b.y0, this.camp.y + b.y1);

  /** The tiles under the buildings, and the boxes the quarters keep. */
  protected held(): { cells: Set<string>; boxes: Box[] } {
    const cells = new Set<string>(monoTaken(this.p.s)), boxes: Box[] = [];
    for (const q of this.p.s.placed) {
      for (const c of q.cells) cells.add(key(c.x, c.y));
      if (q.grow) boxes.push(boxOf(q.build, q, this.isOutpost(q)));
    }
    return { cells, boxes };
  }

  /** The land the city counts for a quarter that stands: far out all of it, else what it is likely to take and has grown on. */
  protected living = (q: Placed): Box => this.isOutpost(q) ? boxOf(q.build, q, true) : livingLand({ build: q.build, x: q.x, y: q.y, side: q.grow!.gate, grown: boundsOf(this.p.s, q) });

  /** The land planned for a new one. */
  protected planned(def: BuildDef, at: Point, outpost: boolean): Box {
    return outpost ? boxOf(def.id, at, true) : landAt(likely(def.id, BOXES[def.id] ?? BIG), at);
  }

  /** What the quarters of the city, but `but`, still lack of their medium size. */
  protected claims = (but?: number) => this.p.s.placed.filter((q) => q.grow && !q.part && q.id !== but && !this.isOutpost(q)).map((q) => claimFor(this.p.s, this.p.rules, q));

  /** May a quarter whose start is `c` grow on this tile? */
  protected growable(cells: Set<string>): (x: number, y: number, c: Point) => boolean {
    const { s, world } = this.p, land = world.view.growLand!(s), street = (k: string) => !!s.paths[k];
    return (x, y, c) => !cells.has(key(x, y)) && offStreets(street, x, y) && !land.water(x, y) && Math.abs(land.level(x, y) - land.level(c.x, c.y)) <= GROW_GAP;
  }

  /** The ground kept for them: streets, short cuts and lone buildings go round it. */
  reserved(but?: number): ReadonlySet<string> {
    const { paths } = this.p.s, stamp = `${this.stamp()} ${but}`;
    if (this.saved.paths !== paths || this.saved.stamp !== stamp) this.saved = { paths, stamp, tiles: reservedOf(this.claims(but), this.growable(this.held().cells)) };
    return this.saved.tiles;
  }

  protected saved = { paths: {} as object, stamp: "", tiles: new Set<string>() as ReadonlySet<string> };

  protected unbridged = (x: number, y: number): boolean => this.p.world.water(x, y) && !this.p.s.paths[key(x, y)];

  protected townLands = (): Box[] => [this.plaza(PLAZA), ...this.p.s.placed.filter((q) => q.grow && !q.part && ofTown(q.build) && !this.isOutpost(q)).map((q) => this.living(q))];

  /** May a quarter be founded on this tile? */
  protected allowed(def: BuildDef, t: Point, taken: Set<string>): boolean {
    const { s, rules, world: { view } } = this.p;
    return !taken.has(key(t.x, t.y)) && !view.blocked!([t]) && revealed(s, rules, t.x, t.y) && !campRefusal(s, rules, view, def, [t]);
  }

  /** The starts already asked in the search under way (search.ts): the ground does not move meanwhile. */
  protected starts?: Map<string, GrowAnswer>;

  /** What the generator answers for the start of a quarter at `t`. */
  protected startAt(def: BuildDef, t: Point, land: GrowGround): GrowAnswer {
    const { p } = this, k = `${def.id} ${t.x},${t.y}`;
    const a = this.starts?.get(k) ?? p.answer!(def, startAsk(p.s, p.rules, land, def.id, 0, [t])!);
    this.starts?.set(k, a);
    return a;
  }

  /** The tiles the start of a quarter takes at `t`, or null: no room. Nobody to ask the generator at once: its first tile. */
  protected startOf(def: BuildDef, t: Point, land: GrowGround): Point[] | null {
    if (!this.p.answer) return [t];
    const answer = this.startAt(def, t, land);
    return answer.ok ? [...answer.grown, ...answer.closed].map((c) => ({ x: t.x + c[0], y: t.y + c[1] })) : null;
  }

  /** Is this tile on the land kept for a quarter? */
  kept = (t: Point) => this.held().boxes.some((b) => within(b, t.x, t.y));

  /** The free dry tiles that touch these cells. */
  protected around(cells: Point[], taken: Set<string>): Point[] {
    const out = new Map<string, Point>();
    for (const c of cells) {
      for (const [dx, dy] of SIDES) {
        const t = { x: c.x + dx, y: c.y + dy }, k = key(t.x, t.y);
        if (!taken.has(k) && !this.p.world.water(t.x, t.y)) out.set(k, t);
      }
    }
    return [...out.values()];
  }

  /** The tiles from which a path enters: beside a quarter, those at a level its courts open on. */
  protected gates(q: Placed, taken: Set<string>): Point[] {
    const list = this.around(q.cells, taken);
    if (!q.grow?.grown.length || !courtOf(q).size) return list;
    const court = courtOf(q), levels = levelsOf(q), at = this.p.world.view.growLand!(this.p.s).level;
    const good = list.filter((t) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => {
      const k = key(t.x + dx, t.y + dy);
      return court.has(k) && opensOn(at(t.x, t.y), levels.get(k)!);
    })));
    return good.length ? good : list;
  }

  /** All the quarters as they stand, for what is kept from them: worked out once for each list of buildings. */
  protected stamp(): string {
    const { placed } = this.p.s;
    if (this.stamped.placed !== placed) this.stamped = { placed, stamp: `${placed.length} ${growStamp(placed)}` };
    return this.stamped.stamp;
  }

  protected stamped = { placed: [] as readonly Placed[], stamp: "" };
}
