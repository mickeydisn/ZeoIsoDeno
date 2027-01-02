/** The free box a new quarter takes, the best one first. */
import { Trial } from "./trial.ts";
import { key } from "./ground.ts";
import type { Spot } from "./ground.ts";
import type { BuildDef, Point } from "../../../types.ts";
import { crowded, misfit, ofTown } from "../../../cityMayor/plan/town.ts";
import { TUNE } from "../../../cityMayor/tune.ts";
import { claimOf, leavesRoom } from "../../../cityMayor/plan/room.ts";
import { PLAZA } from "../square.ts";
import { goesRound } from "../walkFar.ts";
import { type Box, box, cross, within } from "../../../streets/plots.ts";
import { dist } from "../../../common.ts";

export class Boxes extends Trial {
  /** Does a new quarter there, and those about it, still find their medium size (../../cityMayor/plan/room.ts)? */
  protected roomFor(def: BuildDef, cells: Set<string>): (at: Point) => boolean {
    const claims = this.claims(), open = this.growable(cells);
    return (at) => leavesRoom(claims, claimOf(def.id, at), open);
  }

  /** Tiles from the camp to the land of a town quarter there, and what it stands apart from the others. */
  protected scattered(def: BuildDef, t: Point): number {
    const land = this.planned(def, t, false), mid = { x: (land.x0 + land.x1) / 2, y: (land.y0 + land.y1) / 2 };
    return dist(mid, this.camp) + misfit(this.townLands(), land, this.unbridged) + this.round(t);
  }

  protected round = (t: Point): number => goesRound(this.p, this.camp, t);

  /** `lap`: the share of the box that may lie on the boxes of the others. */
  protected boxSpot(def: BuildDef, from: Point, held: { cells: Set<string>; boxes: Box[] }, outpost: boolean, asked: string | undefined, lap: number, most: number): Spot | null {
    const { p } = this, land = p.world.view.growLand!(p.s), picks = def.id.startsWith("grow_harvest"), plaza = this.plaza(PLAZA);
    // room is left about the deposits for a mine, but by those who want that very thing
    const keep = picks ? [...new Set(p.rules.builds.flatMap((b) => b.age <= p.s.age + 1 && b.extractor && b.extractor.item !== asked ? [b.extractor.item] : []))].flatMap(this.seams).filter((s) => dist(s, from) < 90) : [];
    const town = ofTown(def.id) && !outpost ? this.townLands() : null;
    const keptBoxes = this.p.s.placed.filter((q) => q.grow && !q.part).map((q) => {
      const b = this.living(q);
      return town && ofTown(q.build) ? crowded(b) : b;
    });
    const reach = outpost ? 20 : picks ? 58 : most, step = outpost ? 1 : 2, list: { x: number; y: number; value: number }[] = [];
    for (let x = Math.floor(from.x) - reach; x <= from.x + reach; x += step) {
      for (let y = Math.floor(from.y) - reach; y <= from.y + reach; y += step) {
        const d = dist({ x, y }, from), own = this.planned(def, { x, y }, outpost);
        if (d > reach || this.bad.has(`${def.id} ${x},${y}`) || (!outpost && cross(own, plaza))) continue;
        const others = keptBoxes.filter((b) => cross(own, b));
        if (others.length && !lap) continue;
        if (!outpost && this.overOre(def, { x, y })) continue;
        if (keep.some((s) => within(box(own.x0 - TUNE.playerPlace.mines, own.x1 + TUNE.playerPlace.mines, own.y0 - TUNE.playerPlace.mines, own.y1 + TUNE.playerPlace.mines), s.x, s.y))) continue;
        const level = land.level(x, y);
        let good = 0, all = 0, over = 0;
        for (let a = own.x0; a <= own.x1; a += 2) {
          for (let b = own.y0; b <= own.y1; b += 2) {
            const k = key(a, b);
            all++;
            if (others.some((o) => within(o, a, b))) over++;
            if (!land.water(a, b) && Math.abs(land.level(a, b) - level) <= 4 && !held.cells.has(k) && !p.s.paths[k]) good++;
          }
        }
        const share = good / all;
        if (share < (outpost ? 0.4 : 0.6) || over / all > lap) continue;
        // the middle of the box is what must be near, not the door
        let value = -dist({ x: (own.x0 + own.x1) / 2, y: (own.y0 + own.y1) / 2 }, from) - 70 * (1 - share) - 200 * over / all;
        if (town) value -= misfit(town, own, this.unbridged);
        // across the water it is as far as the walk there
        if (!outpost) value -= this.round({ x, y });
        if (picks) {
          for (const [item, want, worth] of [["wood", 16, 2], ["stone", 9, 2.5], ["fiber", 10, 0.7], ["meat", 4, 1.5], ["hide", 3, 1]] as const) {
            const n = Math.min(want, this.standing({ x, y: y - 2 }, item === "meat" || item === "hide" ? 9 : 5, item));
            // the thing this camp is put up for comes before all the others
            value += worth * n * (!asked ? 1 : item === asked ? 6 : 0.3);
          }
          if (asked) {
            const n = this.standing({ x, y: y - 2 }, asked === "meat" || asked === "hide" ? 9 : 5, asked);
            if (n < (p.rules.builds.find((b) => b.extractor?.item === asked)?.extractor?.need ?? 3)) continue;
            value += 10 * Math.min(12, n);
          }
        }
        list.push({ x, y, value });
      }
    }
    let tries = 0;
    const room = this.roomFor(def, held.cells);
    for (const t of list.sort((a, b) => b.value - a.value)) {
      if (!outpost && !room(t)) continue;
      if (!this.allowed(def, t, held.cells)) continue;
      if (this.stands(def, t, outpost, held)) {
        if (!outpost && !this.reachesMedium(def, t)) {
          if (this.search.failed >= this.limit.trials) return null;
          continue;
        }
        return { x: t.x, y: t.y, cells: [{ x: t.x, y: t.y }], road: [] };
      }
      this.bad.add(`${def.id} ${t.x},${t.y}`);
      if (++tries > 30) return null;
    }
    return null;
  }
}
