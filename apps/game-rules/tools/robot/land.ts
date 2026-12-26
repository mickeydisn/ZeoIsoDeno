/**
 * Where the robot builds: lots of 3 x 3 tiles between streets, every 4 tiles, so that every building
 * (with its real footprint) has a path beside it. A big one takes a block of lots.
 */
import { grow } from "../../../../libs/engine/generator/building/grow/grow.ts";
import { normalizeConfig } from "../../../../libs/engine/generator/building/config/normalize.ts";
import { BUILDINGS } from "../../../../libs/engine/generator/building/tests/buildings.ts";
import { startAsk } from "../../../../libs/engine/game/growing.ts";
import type { GrowAsk } from "../../../../libs/engine/game/growTypes.ts";
import { withFarm } from "../../../../libs/engine/game/nourriture.ts";
import { givesItem, harvestRuleFor } from "../../../../libs/engine/game/rules.ts";
import { footprintOf } from "../../../../libs/engine/game/footprints.ts";
import { revealed } from "../../../../libs/engine/game/fog.ts";
import type { BuildDef, Point } from "../../../../libs/engine/game/types.ts";
import type { Player } from "./player.ts";

const key = (x: number, y: number) => `${x},${y}`;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const PITCH = 4;
/** Tiles kept free round the start tile of a growing building: more while its start is not there. */
const ROOM = 4, START = 6;
/** The strip of land kept for the monuments. */
const strip = (x: number, y: number) => x >= -56 && x < 4 && y >= -12 && y < -4;

/** What the page's generator answers to a growing building. */
export const generate = (def: BuildDef, ask: GrowAsk) => grow(normalizeConfig(structuredClone(BUILDINGS[def.grows!.config])), ask);

export interface Spot extends Point {
  cells: Point[];
  road: Point[];
}

export class Land {
  /** Two tiles from the middle of the first street; a planet may have its own landing (colony.ts). */
  camp: Point = { x: 2, y: 2 };
  /** Places the rules refused. */
  readonly bad = new Set<string>();
  private sizes = new Map<string, { w: number; h: number }>();
  private far = new Map<string, Point | null>();
  private turn = -1;

  constructor(private p: Player) {}

  size(def: BuildDef) {
    let s = this.sizes.get(def.id);
    if (!s) {
      s = footprintOf(def.building) ?? { w: 3, h: 3 }; // a look without a model of its own (the hut)
      this.sizes.set(def.id, s);
    }
    return s;
  }

  /** The best place for `item`: a rich patch, as near the camp as possible, where something is left (looked at again every ten minutes). */
  source(item: string): Point | null {
    const { p } = this, turn = Math.floor(p.s.time / 600);
    if (turn !== this.turn) [this.turn, this.far] = [turn, new Map()];
    let at = this.far.get(item);
    if (at !== undefined) return at;
    at = null;
    let best = -Infinity;
    for (const q of p.world.of(item)) {
      const d = dist(q, this.camp);
      if (d > 280 || (q.x + q.y) % 2) continue;
      const left = p.world.around(q.x, q.y, 5).filter((z) => z.item === item && p.s.harvested[key(z.x, z.y)] !== null).length;
      const worth = Math.min(30, left) * 4 - d - (left < 4 ? 500 : 0);
      if (worth > best) [best, at] = [worth, { x: q.x, y: q.y }];
    }
    this.far.set(item, at);
    return at;
  }

  /** The nearest free place for `def` around `at`, with the streets it needs. `to`: see `polePlace`. */
  /** The plants giving `item` around, those the fields have grown included (as the rules count them). */
  private standing(mid: Point, radius: number, item: string): number {
    const { p } = this, view = withFarm(p.world.view, p.s)!;
    return view.near!(mid.x, mid.y, radius).filter((q) => givesItem(harvestRuleFor(p.rules, q.sheet, q.label), item) && p.s.harvested[key(q.x, q.y)] !== null).length;
  }

  spot(def: BuildDef, at: Point, outpost = false, to?: Point): Spot | null {
    const { p } = this, { w, h } = this.size(def), taken = new Set<string>();
    for (const q of p.s.placed) {
      for (const c of q.cells) taken.add(key(c.x, c.y));
      const room = q.grow ? q.grow.grown.length || q.grow.order?.asked ? ROOM : START : -1;
      for (let a = -room; a <= room; a++) for (let b = -room; b <= room; b++) taken.add(key(q.x + a, q.y + b));
    }
    if (to) return this.polePlace(def, at, to, taken);
    if (def.grows) return this.growSpot(def, at, taken);
    const across = (n: number) => Math.ceil((n + 1) / PITCH), nx = across(w), ny = across(h);
    const near = def.near && p.all(def.near.of).find((q) => q.built);
    const from = near ? { x: near.x, y: near.y } : at;
    const ex = def.extractor, small = w === 1 && h === 1;
    const reach = near ? def.near!.radius : ex ? (dist(at, this.camp) < 1 ? 26 : 9) : 60;
    const same = ex ? p.all(def.id) : [];
    const monument = def.ageUp !== undefined || def.role === "launchpad";
    let best: Spot | null = null, worth = -Infinity;
    const ci = Math.floor(from.x / PITCH), cj = Math.floor(from.y / PITCH), R = Math.ceil(reach / PITCH) + 1;
    for (let i = ci - R; i <= ci + R; i++) {
      for (let j = cj - R; j <= cj + R; j++) {
        const x0 = i * PITCH, y0 = j * PITCH;
        if (monument !== (x0 >= -56 && x0 < 4 && y0 >= -12 && y0 < -4)) continue; // a strip of land is kept for the monuments
        // four small ones share a lot, one at each corner
        for (const [dx, dy] of small ? [[1, 1], [3, 1], [1, 3], [3, 3]] : [[1, 1]]) {
          const x = x0 + dx, y = y0 + dy, mid = { x: x + (w - 1) / 2, y: y + (h - 1) / 2 };
          const d = dist(mid, from);
          if (d > reach || this.bad.has(`${def.id} ${x},${y}`)) continue;
          // near the resource, the richest; else the nearest to the camp's middle (or to its power)
          let value = -d;
          if (ex) {
            if (same.some((q) => dist(q, mid) < Math.min(7, ex.radius * 1.4))) continue;
            const n = ex.item === "meat" || ex.item === "hide" ? 6 : this.standing(mid, ex.radius, ex.item);
            if (n < ex.need) continue;
            value = Math.min(n, 24) * 1.5 - d;
          }
          if (value <= worth) continue;
          const cells: Point[] = [];
          for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) cells.push({ x: x + a, y: y + b });
          if (cells.some((c) => taken.has(key(c.x, c.y)) || p.s.paths[key(c.x, c.y)] || !revealed(p.s, p.rules, c.x, c.y)) || p.world.view.blocked!(cells)) continue;
          if (!small && this.shared(x0, y0, nx, ny, taken)) continue;
          const ring = this.ring(x0, y0, nx, ny);
          const dry = ring.filter((t) => !p.world.water(t.x, t.y));
          if (def.needWater ? dry.length === ring.length && !cells.some((c) => p.world.water(c.x - 1, c.y) || p.world.water(c.x + 1, c.y) || p.world.water(c.x, c.y - 1) || p.world.water(c.x, c.y + 1)) : dry.length < ring.length) continue;
          const road = this.join(dry, taken, !outpost && Object.keys(p.s.paths).length > 0);
          if (!road) continue;
          [best, worth] = [{ x, y, cells, road }, value];
        }
      }
    }
    // water or rocks may fill the strip and the lots of this land: the monument then goes wherever it fits
    return best ?? (monument ? this.anyPlace(def, from, reach, taken, outpost) : null);
  }

  /** A growing building: the nearest tile where the generator finds room for its start, as the ghost of the page shows. */
  private growSpot(def: BuildDef, from: Point, taken: Set<string>): Spot | null {
    const { p } = this, land = p.world.view.growLand!(p.s), found: Point[] = [];
    for (let x = Math.floor(from.x) - 45; x <= from.x + 45; x++) for (let y = Math.floor(from.y) - 45; y <= from.y + 45; y++) found.push({ x, y });
    const free = (x: number, y: number) => !taken.has(key(x, y)) && !p.s.paths[key(x, y)] && !strip(x, y) && !p.world.water(x, y) && revealed(p.s, p.rules, x, y);
    for (const t of found.sort((a, b) => dist(a, from) - dist(b, from))) {
      if (this.bad.has(`${def.id} ${t.x},${t.y}`) || p.world.view.blocked!([t])) continue;
      if (![-1, 0, 1].every((a) => [-1, 0, 1].every((b) => free(t.x + a, t.y + b)))) continue;
      const answer = generate(def, startAsk(p.s, p.rules, land, def.id, 0, [t])!);
      if (answer.ok && [...answer.grown, ...answer.closed].every((c) => !strip(t.x + c[0], t.y + c[1]))) return { ...t, cells: [t], road: [] };
      this.bad.add(`${def.id} ${t.x},${t.y}`);
    }
    return null;
  }

  /** The nearest free ground, tile by tile, as a player finds it: no lot, a street joined to one side. */
  private anyPlace(def: BuildDef, from: Point, reach: number, taken: Set<string>, outpost: boolean): Spot | null {
    const { p } = this, { w, h } = this.size(def), found: { x: number; y: number; d: number }[] = [];
    for (let x = Math.floor(from.x - reach - w); x <= from.x + reach; x++) {
      for (let y = Math.floor(from.y - reach - h); y <= from.y + reach; y++) {
        const d = dist({ x: x + (w - 1) / 2, y: y + (h - 1) / 2 }, from);
        if (d <= reach && !this.bad.has(`${def.id} ${x},${y}`)) found.push({ x, y, d });
      }
    }
    for (const { x, y } of found.sort((a, b) => a.d - b.d)) {
      const cells: Point[] = [], around: Point[] = [];
      for (let a = -1; a <= w; a++) {
        for (let b = -1; b <= h; b++) {
          const inside = a >= 0 && b >= 0 && a < w && b < h, side = (a >= 0 && a < w) !== (b >= 0 && b < h);
          if (inside) cells.push({ x: x + a, y: y + b });
          else if (side && !p.world.water(x + a, y + b)) around.push({ x: x + a, y: y + b });
        }
      }
      if (cells.some((c) => taken.has(key(c.x, c.y)) || p.s.paths[key(c.x, c.y)] || !revealed(p.s, p.rules, c.x, c.y)) || p.world.view.blocked!(cells)) continue;
      const road = this.join(around, taken, !outpost && Object.keys(p.s.paths).length > 0);
      if (road) return { x, y, cells, road };
    }
    return null;
  }

  /** A pole needs no street: any free tile, in reach of the pole at `at` and the nearest to `to`. */
  private polePlace(def: BuildDef, at: Point, to: Point, taken: Set<string>): Spot | null {
    const { p } = this, reach = def.pole!.radius * 2 - 1.5;
    let best: Spot | null = null, left = dist(at, to) - 1;
    for (let x = Math.ceil(at.x - reach); x <= at.x + reach; x++) {
      for (let y = Math.ceil(at.y - reach); y <= at.y + reach; y++) {
        const cells = [{ x, y }], d = dist({ x, y }, to);
        if (d >= left || dist({ x, y }, at) > reach || x % PITCH === 0 || y % PITCH === 0 || taken.has(key(x, y)) || p.s.paths[key(x, y)] || this.bad.has(`${def.id} ${x},${y}`) || !revealed(p.s, p.rules, x, y) || p.world.view.blocked!(cells)) continue;
        [best, left] = [{ x, y, cells, road: [] }, d];
      }
    }
    return best;
  }

  private net = new WeakMap<object, Set<string>>();
  private shore = { count: -1, tiles: new Set<string>() };

  /** The tiles of streets the camp can reach without a bridge (kept while the paths are the same). */
  private reach(taken: Set<string>): Set<string> {
    const { p } = this, count = Object.keys(p.s.paths).length;
    if (this.shore.count === count) return this.shore.tiles;
    const line = Object.keys(p.s.paths).map((k) => k.split(",").map(Number)).filter(([x, y]) => this.linked({ cells: [{ x, y }] }));
    const tiles = new Set(line.map(([x, y]) => key(x, y)));
    for (let i = 0; i < line.length; i++) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = line[i][0] + dx, y = line[i][1] + dy, k = key(x, y);
        if ((x % PITCH && y % PITCH) || tiles.has(k) || taken.has(k) || p.world.water(x, y) || dist({ x, y }, this.camp) > 75) continue;
        tiles.add(k);
        line.push([x, y]);
      }
    }
    this.shore = { count, tiles };
    return tiles;
  }

  /** Is this building on the streets of the camp (the ones its first building opens on)? */
  linked(q: { cells: Point[] }): boolean {
    const { paths, placed } = this.p.s;
    let net = this.net.get(paths);
    if (!net) {
      const first = placed.find((b) => dist(b, this.camp) < 20 && !this.p.def(b.build).salvage), line: string[] = [];
      this.net.set(paths, net = new Set());
      const grow = (x: number, y: number) => {
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const k = key(x + dx, y + dy);
            if (paths[k] && !net!.has(k)) net!.add(k), line.push(k);
          }
        }
      };
      for (const c of first?.cells ?? []) grow(c.x, c.y);
      for (let i = 0; i < line.length; i++) grow(...line[i].split(",").map(Number) as [number, number]);
    }
    return q.cells.some((c) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => net!.has(key(c.x + dx, c.y + dy)))));
  }

  /** Is something already in the lots of the block? */
  private shared(x0: number, y0: number, nx: number, ny: number, taken: Set<string>) {
    for (let x = x0 + 1; x < x0 + nx * PITCH; x++) for (let y = y0 + 1; y < y0 + ny * PITCH; y++) if (taken.has(key(x, y))) return true;
    return false;
  }

  private ring(x0: number, y0: number, nx: number, ny: number): Point[] {
    const out: Point[] = [], x1 = x0 + nx * PITCH, y1 = y0 + ny * PITCH;
    for (let x = x0; x <= x1; x++) out.push({ x, y: y0 }, { x, y: y1 });
    for (let y = y0 + 1; y < y1; y++) out.push({ x: x0, y }, { x: x1, y });
    return out;
  }

  /**
   * The road from an outpost to the camp along the streets, with bridges where the river is in the way
   * (null: linked already, or no way). `wet`: tiles of water, each costs wood.
   */
  link(at: Point): { tiles: Point[]; wet: number } | null {
    const { p } = this, paths = Object.keys(p.s.paths).map((k) => k.split(",").map(Number));
    const start = paths.filter(([x, y]) => dist({ x, y }, at) < 14).map(([x, y]) => ({ x, y }));
    if (!start.length) return null;
    const taken = new Set(p.s.placed.flatMap((q) => q.cells.map((c) => key(c.x, c.y))));
    const cost = new Map(start.map((t) => [key(t.x, t.y), 0])), from = new Map<string, Point>();
    // by growing cost: a tile of water is worth 6 of land
    const rows: Point[][] = [start];
    for (let c = 0; c < rows.length && c < 600; c++) {
      for (const t of rows[c] ?? []) {
        const k = key(t.x, t.y);
        if (cost.get(k) !== c) continue;
        if (p.s.paths[k] && dist(t, this.camp) < 20) {
          const tiles: Point[] = [];
          for (let q: Point | undefined = t; q; q = from.get(key(q.x, q.y))) if (!p.s.paths[key(q.x, q.y)]) tiles.push(q);
          return tiles.length ? { tiles, wet: tiles.filter((q) => p.world.water(q.x, q.y)).length } : null;
        }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const q = { x: t.x + dx, y: t.y + dy }, kq = key(q.x, q.y);
          if ((q.x % PITCH && q.y % PITCH) || taken.has(kq) || !revealed(p.s, p.rules, q.x, q.y)) continue;
          const next = c + (p.s.paths[kq] ? 0 : p.world.water(q.x, q.y) ? 6 : 1);
          if (next >= (cost.get(kq) ?? Infinity)) continue;
          cost.set(kq, next);
          if (p.s.paths[kq] && next === c) rows[c].push(q);
          else (rows[next] ??= []).push(q);
          from.set(kq, t);
        }
      }
    }
    return null;
  }

  /** The tiles to lay: the streets round the lot, and the way along the streets to the nearest path. */
  private join(ring: Point[], taken: Set<string>, camp: boolean): Point[] | null {
    const { p } = this, laid = (t: Point) => !!p.s.paths[key(t.x, t.y)] && (!camp || this.linked({ cells: [t] }));
    const free = ring.filter((t) => !taken.has(key(t.x, t.y)));
    if (!free.length || (camp && !free.some((t) => this.reach(taken).has(key(t.x, t.y))))) return null;
    if (free.some(laid)) return free.filter((t) => !laid(t));
    const limit = 70;
    const from = new Map<string, Point | null>(free.map((t) => [key(t.x, t.y), null])), line = [...free];
    for (let k = 0; k < line.length && k < 9000; k++) {
      const t = line[k];
      if (laid(t)) {
        const way: Point[] = [];
        for (let q: Point | null = t; q; q = from.get(key(q.x, q.y)) ?? null) if (!laid(q)) way.push(q);
        return [...new Map([...free, ...way].map((q) => [key(q.x, q.y), q])).values()];
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const q = { x: t.x + dx, y: t.y + dy }, k2 = key(q.x, q.y);
        if ((q.x % PITCH && q.y % PITCH) || from.has(k2) || taken.has(k2) || p.world.water(q.x, q.y) || dist(q, ring[0]) > limit || !revealed(p.s, p.rules, q.x, q.y)) continue;
        from.set(k2, t);
        line.push(q);
      }
      if (line.length > 6000) break;
    }
    // no path near: the first building of the camp or of an outpost
    return camp ? null : free;
  }
}
