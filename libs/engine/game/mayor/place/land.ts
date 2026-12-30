/** Where to build: the best place for a building or a quarter, on the ground of the city (land/). */
import { key, type Spot } from "./land/ground.ts";
import { Search } from "./land/search.ts";
import { revealed } from "../../land/fog.ts";
import type { BuildDef, Point } from "../../types.ts";
import { CityPlan } from "./cityPlan.ts";
import { Islets } from "./islets.ts";
import type { Hands } from "../act/hands.ts";
import { MONUMENTS, PLAZA } from "./square.ts";
import { box, cross, within } from "../../streets/plots.ts";
import { CITY, KEPT } from "./landConfig.ts";
import { dist } from "../../common.ts";

export { boxOf, type Spot } from "./land/ground.ts";

export class Land extends Search {
  /** The streets and the quarters follow the plan of the mayor. */
  readonly plan: CityPlan;

  /** The town quarters stand in the middle of a block of streets. */
  readonly islets: Islets;

  constructor(p: Hands) {
    super(p);
    this.islets = new Islets(p, {
      ok: (def, at) => !this.isOutpost(at) && !this.bad.has(`${def.id} ${at.x},${at.y}`) && !this.overOre(def, at) && this.allowed(def, at, this.held().cells) && this.stands(def, at, false) && this.reachesMedium(def, at),
      town: () => this.townLands(),
      plaza: () => this.plaza(PLAZA),
      reserved: (but) => this.reserved(but),
      centre: () => this.plan.pull ?? this.camp,
    });
    this.plan = new CityPlan(p, (def, at) => !this.isOutpost(at) && !this.bad.has(`${def.id} ${at.x},${at.y}`) && !this.overOre(def, at) && this.allowed(def, at, this.held().cells) && this.stands(def, at, false) && this.reachesMedium(def, at), () => {
      const square = this.plaza(MONUMENTS), edge = CITY + this.spread(), held = this.reserved();
      return (x, y) => within(square, x, y) || held.has(key(x, y)) || dist({ x, y }, this.camp) > edge;
    });
  }

  /** The best place for a building, with the path that joins it. `to`: see `polePlace`. */
  spot(def: BuildDef, at: Point, outpost = false, to?: Point, item?: string): Spot | null {
    const { p } = this, held = this.held();
    if (to) return this.polePlace(def, at, to, held.cells);
    if (def.grows) return this.growSpot(def, at, held, outpost, item);
    const { w, h } = this.size(def), near = def.near && p.all(def.near.of).find((q) => q.built), ex = def.extractor;
    const from = near ? { x: near.x, y: near.y } : at, reach = near ? def.near!.radius : ex ? 14 : 40;
    const monument = def.ageUp !== undefined || def.role === "launchpad", kept = this.plaza(MONUMENTS);
    const mine = ex ? p.all(def.id) : [];
    const list: { x: number; y: number; value: number }[] = [], saved = this.reserved();
    for (let x = Math.floor(from.x - reach); x <= from.x + reach; x++) {
      for (let y = Math.floor(from.y - reach); y <= from.y + reach; y++) {
        const mid = { x: x + (w - 1) / 2, y: y + (h - 1) / 2 }, d = dist(mid, from);
        if (d > reach || this.bad.has(`${def.id} ${x},${y}`)) continue;
        const own = box(x, x + w - 1, y, y + h - 1);
        // the monuments prefer their square, the others leave it free
        let value = -d - (cross(own, kept) !== monument ? monument ? 20 : 60 : 0);
        for (const b of held.boxes) if (cross(own, b)) value -= monument ? 200 : 30;
        // never on what a quarter still has to take, but when there is nowhere else
        const onKept = () => Array.from({ length: w * h }, (_, i) => key(x + i % w, y + Math.floor(i / w))).some((k) => saved.has(k));
        if (saved.size && onKept()) value -= KEPT;
        if (ex) {
          if (mine.some((q) => dist(q, mid) < Math.min(6, ex.radius * 1.4))) continue;
          const n = ex.item === "meat" || ex.item === "hide" ? 6 : this.standing(mid, ex.radius, ex.item);
          if (n < ex.need) continue;
          value += Math.min(n, 24) * 1.5;
        }
        list.push({ x, y, value });
      }
    }
    let tries = 0;
    for (const { x, y } of list.sort((a, b) => b.value - a.value)) {
      const cells: Point[] = [], ring: Point[] = [];
      for (let a = -1; a <= w; a++) {
        for (let b = -1; b <= h; b++) {
          const t = { x: x + a, y: y + b }, inside = a >= 0 && b >= 0 && a < w && b < h;
          if (inside) cells.push(t);
          else if ((a >= 0 && a < w) || (b >= 0 && b < h)) ring.push(t);
        }
      }
      if (cells.some((c) => held.cells.has(key(c.x, c.y)) || p.s.paths[key(c.x, c.y)] || !revealed(p.s, p.rules, c.x, c.y)) || p.world.view.blocked!(cells)) continue;
      // a way round it, so that nothing is shut in
      if (ring.some((t) => held.cells.has(key(t.x, t.y)))) continue;
      const dry = ring.filter((t) => !p.world.water(t.x, t.y));
      if (def.needWater ? dry.length === ring.length : dry.length < ring.length / 2) continue;
      const road = this.road(dry, new Set([...held.cells, ...cells.map((c) => key(c.x, c.y))]), held.boxes, outpost);
      if (road) return { x, y, cells, road };
      if (++tries > 25) return null;
    }
    return null;
  }

  /** A pole needs no path: any free tile, in reach of the pole at `at` and the nearest to `to`. */
  protected polePlace(def: BuildDef, at: Point, to: Point, taken: Set<string>): Spot | null {
    const { p } = this, reach = def.pole!.radius * 2 - 1.5;
    let best: Spot | null = null, left = dist(at, to) - 1;
    for (let x = Math.ceil(at.x - reach); x <= at.x + reach; x++) {
      for (let y = Math.ceil(at.y - reach); y <= at.y + reach; y++) {
        const cells = [{ x, y }], d = dist({ x, y }, to);
        if (d >= left || dist({ x, y }, at) > reach || taken.has(key(x, y)) || p.s.paths[key(x, y)] || this.bad.has(`${def.id} ${x},${y}`) || !revealed(p.s, p.rules, x, y) || p.world.view.blocked!(cells)) continue;
        [best, left] = [{ x, y, cells, road: [] }, d];
      }
    }
    return best ?? this.poleRound(def, at, to, taken);
  }

  /** No tile nearer to `to`: the first pole of the shortest line round what is in the way, from any pole joined to `at`. */
  protected poleRound(def: BuildDef, at: Point, to: Point, taken: Set<string>): Spot | null {
    const { p } = this, reach = def.pole!.radius * 2 - 1.5, near = def.pole!.radius - 0.5, PAD = 40, STEP = 2;
    const line: Point[] = [at], rest = p.all(def.id).filter((q) => q.x !== at.x || q.y !== at.y);
    for (let i = 0; i < line.length; i++) for (const q of [...rest]) if (dist(q, line[i]) <= def.pole!.radius * 2) line.push(...rest.splice(rest.indexOf(q), 1));
    let left: Point[] = [];
    for (let x = Math.min(at.x, to.x) - PAD; x <= Math.max(at.x, to.x) + PAD; x += STEP) {
      for (let y = Math.min(at.y, to.y) - PAD; y <= Math.max(at.y, to.y) + PAD; y += STEP) {
        const t = { x: Math.round(x), y: Math.round(y) }, k = key(t.x, t.y);
        if (!taken.has(k) && !p.s.paths[k] && !this.bad.has(`${def.id} ${k}`) && revealed(p.s, p.rules, t.x, t.y) && !p.world.view.blocked!([t])) left.push(t);
      }
    }
    // pole by pole, each tile with the first pole of its line
    let front = line.map((q) => ({ at: q, first: null as Point | null }));
    while (front.length) {
      const next: typeof front = [];
      for (const f of front) {
        left = left.filter((t) => {
          if (dist(t, f.at) > reach) return true;
          next.push({ at: t, first: f.first ?? t });
          return false;
        });
      }
      const end = next.filter((f) => dist(f.at, to) < near)[0]?.first;
      if (end) return { ...end, cells: [end], road: [] };
      front = next;
    }
    return null;
  }
}
