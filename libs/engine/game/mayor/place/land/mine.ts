/**
 * The plot of a quarter of mines. It only stands by its deposit: every tile about it is listed, the cheap tests come
 * first, and the generator is asked about what is left, the nearest to the city first.
 */
import { Boxes } from "./box.ts";
import { key, SIDES, type Spot } from "./ground.ts";
import { followsGround } from "../../../quarters/heights.ts";
import { GROW_GAP } from "../../../growing/land.ts";
import { revealed } from "../../../land/fog.ts";
import type { BuildDef, Point } from "../../../types.ts";
import { type Box, cross } from "../../../streets/plots.ts";
import { PLAZA } from "../square.ts";
import { APART, CLOSER, COMPARED, DEPOSITS, NEXT_SEAM, SEVERAL, TWICE } from "../landConfig.ts";
import { dist } from "../../../common.ts";

/** Worse than any distance to the city. */
const OFF_SQUARE = 1e6;

export class Mines extends Boxes {
  /** Where a quarter of mines was last found to stand, for each thing it digs. */
  private dug = new Map<string, Point>();

  /** The searches by a deposit that found nothing, with the ground they were made on. */
  private none = new Map<string, string>();

  /** By the nearest deposit, else by the next one (one still in the fog is seen first: `hidden`). */
  protected mineSpot(def: BuildDef, held: { cells: Set<string>; boxes: Box[] }, outpost: boolean, item: string): Spot | null {
    for (let k = 0; k < DEPOSITS; k++) {
      const ore = this.source(item, true);
      if (!ore || !revealed(this.p.s, this.p.rules, ore.x, ore.y)) break;
      const spot = this.byDeposit(def, ore, held, outpost || this.isOutpost(ore), item);
      if (spot) return spot;
      this.shut.set(item, [...this.shut.get(item) ?? [], ore]);
      this.far.delete(`${item} seam`);
    }
    return null;
  }

  private byDeposit(def: BuildDef, ore: Point, held: { cells: Set<string>; boxes: Box[] }, outpost: boolean, item: string): Spot | null {
    const { p } = this, land = p.world.view.growLand!(p.s), reach = def.grows!.reach;
    const about = (i: string) => this.beyond(ore) ? p.world.around(ore.x, ore.y, 60).filter((s) => s.item === i && p.world.view.amount?.(s.x, s.y) !== undefined) : this.seams(i);
    const seams = about(item).filter((s) => dist(s, ore) < NEXT_SEAM), id = `${def.id} ${item} ${ore.x},${ore.y}`;
    const inReach = (t: Point) => (s: Point) => Math.abs(s.x - t.x) <= reach && Math.abs(s.y - t.y) <= reach;
    const was = this.dug.get(id);
    // (the place found a moment ago, before the mayor went for the pieces: still good, it is the one)
    if (was && this.allowed(def, was, held.cells) && this.stands(def, was, outpost, held) && this.reaches(def, was, item)) return { ...was, cells: [was], road: [] };

    // the level of a free dry tile, else none: most mines stand on one level, near that of their deposit
    const levels = new Map<string, number>(), flat = !followsGround(def.grows!.config);
    const level = (x: number, y: number) => {
      const k = key(x, y);
      let v = levels.get(k);
      if (v === undefined) levels.set(k, v = held.cells.has(k) || p.s.paths[k] || land.water(x, y) ? NaN : land.level(x, y));
      return v;
    };
    const ores = new Set(seams.map((s) => key(s.x, s.y)));
    /** Is there a way over ground it may grow on from its start to a deposit? */
    const joins = (t: Point) => {
      const at = land.level(t.x, t.y), fits = (s: Point) => !flat || Math.abs(level(s.x, s.y) - at) <= GROW_GAP;
      if (!seams.filter(inReach(t)).some(fits)) return false;
      const seen = new Set([key(t.x, t.y)]), list = [t];
      for (let i = 0; i < list.length; i++) {
        for (const [dx, dy] of SIDES) {
          const q = { x: list[i].x + dx, y: list[i].y + dy }, k = key(q.x, q.y);
          if (seen.has(k) || !inReach(t)(q) || !fits(q) || Number.isNaN(level(q.x, q.y))) continue;
          if (ores.has(k)) return true;
          seen.add(k), list.push(q);
        }
      }
      return false;
    };

    // what else this quarter could dig from the same place
    const also = [...new Set(def.grows!.kinds.flatMap((k) => k.near === "ore" ? p.def(k.gives!.work!.build).extractor?.item ?? [] : []))].filter((i) => i !== item).map((i) => about(i).filter((s) => dist(s, ore) < 60)).filter((l) => l.length);
    // the square is left clear when a mine can stand elsewhere, never at the price of the mine: its deposit does not move
    const plaza = this.plaza(PLAZA), onSquare = (t: Point) => !outpost && cross(this.planned(def, t, false), plaza) ? OFF_SQUARE : 0;
    // against its deposit, on the side of the city: each tile farther is a tile of courts its miners walk, and room lost for a second mine
    const apart = (t: Point, l: readonly Point[]) => l.reduce((n, s) => Math.min(n, dist(s, t)), Infinity);
    const left = seams.filter((s) => p.s.harvested[key(s.x, s.y)] === undefined), dug = left.length ? left : seams;
    const worth = (t: Point) => onSquare(t) + dist(t, this.camp) + CLOSER * apart(t, dug) - also.filter((l) => l.some(inReach(t))).reduce((n, l) => n + Math.max(0, TWICE - apart(t, l) * TWICE / reach), 0);
    const listed = new Set<string>(), list: (Point & { worth: number })[] = [];
    for (const s of seams) {
      for (let x = s.x - reach; x <= s.x + reach; x++) {
        for (let y = s.y - reach; y <= s.y + reach; y++) {
          const k = key(x, y);
          if (listed.has(k)) continue;
          listed.add(k);
          const t = { x, y };
          if (Number.isNaN(level(x, y)) || this.bad.has(`${def.id} ${k}`) || !revealed(p.s, p.rules, x, y) || !joins(t)) continue;
          list.push({ x, y, worth: worth(t) });
        }
      }
    }
    // nothing found on this very ground: not asked again
    let print = list.length;
    for (const t of list) print = Math.imul(print ^ (t.x * 7919 + t.y), 16777619) | 0;
    const streets = Object.keys(p.s.paths).filter((k) => {
      const [x, y] = k.split(",").map(Number);
      return Math.abs(x - ore.x) <= 2 * reach && Math.abs(y - ore.y) <= 2 * reach;
    }).length;
    const ground = `${print} ${streets} ${p.s.unlocks.length}`;
    if (this.none.get(id) === ground) return null;
    // of the first places that hold a mine, the one that holds the most of them: the next ones come to this quarter
    let best: (Point & { mines: number }) | undefined;
    const tried: Point[] = [];
    for (const { x, y } of list.sort((a, b) => a.worth - b.worth)) {
      const t = { x, y };
      if (tried.some((o) => dist(o, t) < APART) || !this.allowed(def, t, held.cells) || !this.stands(def, t, outpost, held)) continue;
      const mines = this.reaches(def, t, item, SEVERAL);
      if (!mines) continue;
      tried.push(t);
      if (mines > (best?.mines ?? 0)) best = { x, y, mines };
      if (mines >= SEVERAL || tried.length >= COMPARED) break;
    }
    if (!best) {
      this.none.set(id, ground);
      return null;
    }
    const at = { x: best.x, y: best.y };
    this.dug.set(id, at);
    return { ...at, cells: [at], road: [] };
  }
}
