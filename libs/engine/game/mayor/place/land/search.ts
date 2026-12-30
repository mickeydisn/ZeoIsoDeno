/** Where a quarter goes: by the plan, in a block of streets, or in a free box. */
import type { CityPlan } from "../cityPlan.ts";
import type { Islets } from "../islets.ts";
import { Boxes } from "./box.ts";
import type { Spot } from "./ground.ts";
import { revealed } from "../../../land/fog.ts";
import type { BuildDef, Point } from "../../../types.ts";
import { familyOf, gap, ofTown } from "../../../cityMayor/plan/town.ts";
import { type Box } from "../../../streets/plots.ts";
import { digsOre, DEPOSITS, QUARTERS, SPREAD, WIDEST, SQUEEZE, CROWDED, TRIALS, ANSWERS, ALL_TRIALS, ALL_ANSWERS, VITAL, BY_STREET, LINK } from "../landConfig.ts";
import { dist } from "../../../common.ts";

export abstract class Search extends Boxes {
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
    const { failed, best } = this.search;
    if (spot || !best) {
      if (spot) this.stuck.delete(def.id);
      return spot;
    }
    // no place surely holds its medium size: the best one all the same for what cannot wait
    if (VITAL.includes(familyOf(def.id))) return { x: best.x, y: best.y, cells: [best], road: [] };
    this.waits.set(def.id, stamp);
    this.stuck.set(def.id, `je ne sais pas quoi faire : aucune place où ${def.id} atteint sa taille moyenne (${failed} essayées)`);
    return null;
  }

  /** The quarters that wait for a place, with the cause. */
  readonly stuck = new Map<string, string>();

  protected waits = new Map<string, string>();

  /** The start nearest to one of these poles with a tile in its reach. */
  protected byPole(def: BuildDef, held: { cells: Set<string>; boxes: Box[] }): Spot | null {
    const { poles, radius } = this.lit!, land = this.p.world.view.growLand!(this.p.s), far = radius + 4;
    const list = poles.flatMap((at) => Array.from({ length: (2 * far + 1) ** 2 }, (_, i) => ({ x: Math.round(at.x) - far + i % (2 * far + 1), y: Math.round(at.y) - far + Math.floor(i / (2 * far + 1)), at })));
    this.search.failed = 0;
    for (const t of list.sort((a, b) => dist(a, a.at) - dist(b, b.at))) {
      if (this.bad.has(`${def.id} ${t.x},${t.y}`) || this.overOre(def, t) || !this.allowed(def, t, held.cells)) continue;
      if (!this.startOf(def, t, land)?.some((c) => dist(c, t.at) < radius) || !this.stands(def, t, false, held) || !this.reachesMedium(def, t)) continue;
      return { x: t.x, y: t.y, cells: [{ x: t.x, y: t.y }], road: [] };
    }
    return null;
  }

  protected seek(def: BuildDef, from: Point, held: { cells: Set<string>; boxes: Box[] }, outpost: boolean, asked?: string): Spot | null {
    if (this.lit) return this.byPole(def, held);
    // the pickers stand by what they take, the street comes to them
    if (def.id.startsWith("grow_harvest") && !outpost && from === this.camp) {
      const spot = this.boxSpot(def, from, held, outpost, asked, 0, QUARTERS);
      if (spot) return spot;
    }
    const town = ofTown(def.id) && !outpost && from === this.camp;
    const touches = (t: Point) => this.townLands().some((o) => gap(o, this.planned(def, t, false)) <= LINK);
    const islet = outpost || from !== this.camp ? null : this.islets.find(def);
    if (islet && (!town || touches(islet)) && !this.round(islet)) return { ...islet, cells: [islet], road: [] };
    const planned = outpost || from !== this.camp || def.grows!.kinds.some((k) => k.near === "ore") ? null : this.plan.quarter(def, asked);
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
    // a mine has no choice: its deposit is where it is
    const mines = def.grows!.kinds.some((k) => k.near === "ore"), item = asked ?? "stone";
    let boxed = at(QUARTERS, 0) ?? (far > QUARTERS && !mines ? at(far, 0) : null) ?? at(far, mines ? CROWDED : SQUEEZE);
    // no room by this deposit: the next one, farther, with its road (one still in the fog is seen first: `hidden`)
    for (let k = 0; mines && !boxed && k < DEPOSITS; k++) {
      const ore = this.source(item, true);
      if (!ore || !revealed(this.p.s, this.p.rules, ore.x, ore.y)) break;
      this.shut.set(item, [...this.shut.get(item) ?? [], ore]);
      this.far.delete(`${item} seam`);
      boxed = at(QUARTERS, 0) ?? at(far, CROWDED);
    }
    // out of town along a road only when that is the nearer of the two
    return along && (!boxed || this.scattered(def, along) < this.scattered(def, boxed)) ? along : boxed;
  }
}
