/** Where a quarter goes: by the plan, in a block of streets, or in a free box. */
import type { CityPlan } from "../cityPlan.ts";
import type { Islets } from "../islets.ts";
import { Mines } from "./mine.ts";
import { key } from "./ground.ts";
import type { Spot } from "./ground.ts";
import type { BuildDef, Point } from "../../../types.ts";
import { familyOf, gap, ofTown } from "../../../cityMayor/plan/town.ts";
import { type Box } from "../../../streets/plots.ts";
import { digsOre, QUARTERS, SPREAD, WIDEST, SQUEEZE, TRIALS, ANSWERS, ALL_TRIALS, ALL_ANSWERS, VITAL, BY_STREET, LINK } from "../landConfig.ts";
import { dist } from "../../../common.ts";

export abstract class Search extends Mines {
  abstract readonly plan: CityPlan;
  abstract readonly islets: Islets;

  /**
   * A quarter: flat and free ground for all its box, near the fire; the camp of the pickers beside its trees and rocks.
   * No box left: farther out, then a little of another quarter's land is taken (it grows less there) rather than none at all.
   */
  protected growSpot(def: BuildDef, from: Point, held: { cells: Set<string>; boxes: Box[] }, outpost: boolean, asked?: string): Spot | null {
    const stamp = this.ground();
    if (this.waits.get(def.id) === stamp) return null;
    this.search = { failed: 0, answers: 0, best: undefined };
    this.limit = { trials: TRIALS, answers: ANSWERS, more: 0 };
    this.starts = new Map();
    // the place of the last search, while it still holds: seeking again can take many seconds, and a plan thrown away
    // (a refused action) would ask for the same one each time
    const plain = !this.lit && !def.grows!.kinds.some((k) => k.near === "ore"), pull = this.plan.pull;
    const id = `${def.id} ${from.x},${from.y} ${outpost} ${asked} ${pull?.x},${pull?.y}`, last = plain ? this.found.get(id) : undefined;
    if (last && this.holds(def, last, held)) {
      this.starts = undefined;
      return last;
    }
    let spot = this.seek(def, from, held, outpost, asked);
    // no luck near: every place in turn, the nearest first, and farther than usual
    if (!spot && this.search.best && !VITAL.includes(familyOf(def.id))) {
      this.limit = { trials: ALL_TRIALS, answers: ALL_ANSWERS, more: SPREAD };
      spot = this.seek(def, from, held, outpost, asked);
    }
    // not one place even to try: the city is full, it goes a little farther out
    while (!spot && !this.search.best && !outpost && from === this.camp && !digsOre(def) && this.wide < WIDEST) {
      this.wide++;
      spot = this.seek(def, from, held, outpost, asked);
    }
    this.starts = undefined;
    const { failed, best } = this.search;
    if (spot || !best) {
      if (spot) this.stuck.delete(def.id);
      if (spot && plain) this.found.set(id, spot);
      return spot;
    }
    // no place surely holds its medium size: the best one all the same for what cannot wait
    if (VITAL.includes(familyOf(def.id))) return { x: best.x, y: best.y, cells: [best], road: [] };
    // nowhere at its medium size, even farther out: rather small than not at all, where it grows the most
    const most = this.search.most;
    if (most && !this.lit && !digsOre(def) && most.units >= def.grows!.sizes![0]) {
      this.stuck.delete(def.id);
      return { x: most.x, y: most.y, cells: [{ x: most.x, y: most.y }], road: [] };
    }
    this.waits.set(def.id, stamp);
    this.stuck.set(def.id, `je ne sais pas quoi faire : aucune place où ${def.id} atteint sa taille moyenne (${failed} essayées, ${most?.units ?? 0} unités au mieux)`);
    return null;
  }

  /** Is a place found before still free for this quarter, its way too? */
  protected holds(def: BuildDef, spot: Spot, held: { cells: Set<string>; boxes: Box[] }): boolean {
    const free = (c: Point) => !held.cells.has(key(c.x, c.y));
    return !this.bad.has(`${def.id} ${spot.x},${spot.y}`) && spot.cells.every(free) && spot.road.every(free) && !this.overOre(def, spot) &&
      this.allowed(def, spot, held.cells) && this.stands(def, spot, false) && this.reachesMedium(def, spot);
  }

  protected found = new Map<string, Spot>();

  /** The quarters that wait for a place, with the cause. */
  readonly stuck = new Map<string, string>();

  protected waits = new Map<string, string>();

  /** The start nearest to one of these poles with a tile in its reach. */
  protected byPole(def: BuildDef, held: { cells: Set<string>; boxes: Box[] }): Spot | null {
    const { poles, radius } = this.lit!, land = this.p.world.view.growLand!(this.p.s), far = radius + 4;
    const list = poles.flatMap((at) => Array.from({ length: (2 * far + 1) ** 2 }, (_, i) => ({ x: Math.round(at.x) - far + i % (2 * far + 1), y: Math.round(at.y) - far + Math.floor(i / (2 * far + 1)), at })));
    this.search.failed = 0;
    for (const t of list.sort((a, b) => dist(a, a.at) - dist(b, b.at))) {
      // the trials of this search are used up: no tile farther could be taken (the start is dear to ask)
      if (this.spent()) break;
      if (this.bad.has(`${def.id} ${t.x},${t.y}`) || this.overOre(def, t) || !this.allowed(def, t, held.cells)) continue;
      const start = this.startOf(def, t, land);
      if (!start?.some((c) => dist(c, t.at) < radius) || !this.stands(def, t, false, held, start) || !this.reachesMedium(def, t)) continue;
      return { x: t.x, y: t.y, cells: [{ x: t.x, y: t.y }], road: [] };
    }
    return null;
  }

  protected seek(def: BuildDef, from: Point, held: { cells: Set<string>; boxes: Box[] }, outpost: boolean, asked?: string): Spot | null {
    if (this.lit) return this.byPole(def, held);
    // a mine has no choice: its deposit is where it is
    if (def.grows!.kinds.some((k) => k.near === "ore")) return this.mineSpot(def, held, outpost, asked ?? "stone");
    // the pickers stand by what they take, the street comes to them
    if (def.id.startsWith("grow_harvest") && !outpost && from === this.camp) {
      const spot = this.boxSpot(def, from, held, outpost, asked, 0, QUARTERS);
      if (spot) return spot;
    }
    const town = ofTown(def.id) && !outpost && from === this.camp;
    const touches = (t: Point) => this.townLands().some((o) => gap(o, this.planned(def, t, false)) <= LINK);
    const islet = outpost || from !== this.camp ? null : this.islets.find(def);
    if (islet && (!town || touches(islet)) && !this.round(islet)) return { ...islet, cells: [islet], road: [] };
    const planned = outpost || from !== this.camp ? null : this.plan.quarter(def, asked);
    const along = planned && { ...planned, cells: [planned], road: [] };
    // one far round the water is compared with the free ground instead
    if (along && (!town || touches(along)) && !this.round(along)) {
      // a street far out is worth less than free ground against the town
      const boxed = town ? this.boxSpot(def, from, held, outpost, asked, 0, QUARTERS) : null;
      return boxed && this.scattered(def, boxed) + BY_STREET < this.scattered(def, along) ? boxed : along;
    }
    // the places refused out of town do not count against those of the town
    this.search.failed = 0;
    const far = QUARTERS + this.spread() + this.limit.more, at = (reach: number, lap: number) => this.boxSpot(def, from, held, outpost, asked, lap, reach);
    const boxed = at(QUARTERS, 0) ?? (far > QUARTERS ? at(far, 0) : null) ?? at(far, SQUEEZE);
    // out of town along a road only when that is the nearer of the two
    return along && (!boxed || this.scattered(def, along) < this.scattered(def, boxed)) ? along : boxed;
  }
}
