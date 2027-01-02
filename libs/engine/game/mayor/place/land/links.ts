/** The paths: from the heart of the city, and to it. */
import { key, SIDES, Ground } from "./ground.ts";
import type { Spot } from "./ground.ts";
import { newGraphIndex, routeSpan } from "../../../roads/graph.ts";
import { courtTiles, opensOn } from "../../../people/courts.ts";
import { revealed } from "../../../land/fog.ts";
import type { Placed, Point } from "../../../types.ts";
import { countryRoad, SHORT } from "../countryRoad.ts";
import { type Box, within } from "../../../streets/plots.ts";
import { STREETS } from "../landConfig.ts";
import { dist } from "../../../common.ts";
import { bridgeCost } from "../../../roads/paths.ts";
import { bridgeLimit } from "../../../research/effects.ts";

/** What each level climbed past one a tile costs on a way round the slopes, and the dearest such way looked for. */
const STEEP = 8, LONGEST = 4000;

export class Links extends Ground {
  /** The path between two quarters of a hamlet, from court to court. */
  between(a: Placed, b: Placed): Point[] | null {
    const held = this.held(), goal = new Set(this.gates(b, held.cells).map((t) => key(t.x, t.y))), from = this.gates(a, held.cells);
    const shared = from.find((t) => goal.has(key(t.x, t.y)));
    return shared ? [shared] : goal.size ? this.road(from, held.cells, [], true, 0, goal) : null;
  }

  /** What the paths of the city are joined to: the first homes, before them the fire (a fire may touch two paths that do not meet). */
  protected heart(): Placed | undefined {
    const near = this.p.s.placed.filter((b) => !b.part && dist(b, this.camp) < 40 && !this.p.def(b.build).salvage);
    const home = near.find((b) => b.build === "grow_home1" && b.grow?.grown.length);
    // the first path starts at the fire
    return home?.cells.some((c) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => this.p.s.paths[key(c.x + dx, c.y + dy)]))) ? home : near.find((b) => !b.grow && dist(b, this.camp) < 20);
  }

  protected net = { stamp: "", paths: {} as object, tiles: new Set<string>() };

  /** The tiles of path joined to the first home, by paths and by the courts of the quarters (as graph.ts joins them). */
  streets(): Set<string> {
    const { s, world } = this.p, { paths, placed } = s, stamp = this.stamp();
    if (this.net.paths === paths && this.net.stamp === stamp) return this.net.tiles;
    const first = this.heart(), line: Point[] = [];
    const courts = courtTiles(s), built = new Set(placed.flatMap((q) => q.cells.map((c) => key(c.x, c.y)))), at = world.view.growLand!(s).level, seen = new Set<string>();
    const wall = (x: number, y: number) => !paths[key(x, y)] && !courts.has(key(x, y)) && (built.has(key(x, y)) || world.water(x, y));
    const grow = (x: number, y: number, door: boolean) => {
      const from = courts.get(key(x, y));
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const k = key(x + dx, y + dy), court = courts.get(k);
          if (seen.has(k) || (!paths[k] && court === undefined)) continue;
          // never through the corner between two buildings
          if (!door && dx && dy && wall(x + dx, y) && wall(x, y + dy)) continue;
          if (from !== undefined && court !== undefined ? Math.abs(from - court) > 1 : from !== undefined ? !opensOn(at(x + dx, y + dy), from) : court !== undefined && !opensOn(at(x, y), court)) continue;
          seen.add(k), line.push({ x: x + dx, y: y + dy });
        }
      }
    };
    for (const c of first?.cells ?? []) grow(c.x, c.y, true);
    for (let i = 0; i < line.length; i++) grow(line[i].x, line[i].y, false);
    this.net = { stamp, paths, tiles: new Set([...seen].filter((k) => paths[k])) };
    return this.net.tiles;
  }

  protected routes = { stamp: "", paths: {} as object, index: newGraphIndex(), known: new Map<number, boolean>() };

  /** Is this building joined to the first home by the paths of the city, for the people of the game? A piece of a quarter is reached by its quarter. */
  linked(q: Placed): boolean {
    const { s, rules, world } = this.p, id = q.part?.of ?? q.id, r = this.routes, stamp = this.stamp();
    if (r.stamp !== stamp || r.paths !== s.paths) this.routes = { stamp, paths: s.paths, index: newGraphIndex(), known: new Map() };
    const { known, index } = this.routes, was = known.get(id);
    if (was !== undefined) return was;
    const heart = this.heart();
    const yes = !!heart && (heart.id === id ? this.streets().size > 0 : routeSpan(s, heart.id, id, rules, world.view, index) !== null);
    known.set(id, yes);
    return yes;
  }

  /**
   * The tiles to lay from one of `starts` to the nearest path of the city (of the outpost). A first building gets a
   * path round it. Null: no way on dry land. `wet`: tiles of water a bridge may cross. `steep`: round the slopes too.
   */
  protected road(starts: Point[], taken: Set<string>, boxes: Box[], outpost: boolean, wet = 0, to?: Set<string>, steep = 0): Point[] | null {
    const { p } = this, level = p.world.view.growLand!(p.s).level, longest = steep ? LONGEST : 700, free = starts.filter((t) => !taken.has(key(t.x, t.y)));
    // toward one place: a new tile costs little more than one that stands, else the way round would always win
    const [old, fresh, crossed] = to ? [3, 4, 24] : [1, 2, 8];
    const goal = to ?? this.ends(starts, outpost);
    if (!goal.size) return free;
    if (free.some((t) => goal.has(key(t.x, t.y)))) return [];
    const cost = new Map<string, number>(), from = new Map<string, Point>(), rows: Point[][] = [free], saved = this.reserved();
    for (const t of free) cost.set(key(t.x, t.y), 0);
    // round the city, or round the hamlet
    const [mid, most] = free.length && this.beyond(free[0]) ? [free[0], 80] : [this.camp, STREETS];
    for (let c = 0; c < rows.length && c < longest; c++) {
      for (const t of rows[c] ?? []) {
        const k = key(t.x, t.y);
        if (cost.get(k) !== c) continue;
        if (goal.has(k)) {
          const way: Point[] = [];
          for (let q: Point | undefined = t; q; q = from.get(key(q.x, q.y))) if (!p.s.paths[key(q.x, q.y)]) way.push(q);
          return way;
        }
        for (const [dx, dy] of SIDES) {
          const q = { x: t.x + dx, y: t.y + dy }, kq = key(q.x, q.y), water = p.world.water(q.x, q.y);
          if (taken.has(kq) || (water && !wet) || dist(q, mid) > most || !revealed(p.s, p.rules, q.x, q.y)) continue;
          // a path across the land of a quarter would stop its growth
          const climb = steep && !water && !p.s.paths[kq] && !p.world.water(t.x, t.y) ? Math.max(0, Math.abs(level(q.x, q.y) - level(t.x, t.y)) - 1) * steep : 0;
          const next = c + Math.ceil(climb) + (p.s.paths[kq] ? old : (water ? 7 : fresh) + (saved.has(kq) ? 2 * crossed : boxes.some((b) => within(b, q.x, q.y)) ? crossed : 0));
          if (next >= (cost.get(kq) ?? Infinity)) continue;
          cost.set(kq, next);
          (rows[next] ??= []).push(q);
          from.set(kq, t);
        }
      }
      delete rows[c];
    }
    return null;
  }

  /** The paths a new building may be joined to: those of the city, or of its outpost. */
  protected ends(starts: Point[], outpost: boolean): Set<string> {
    return outpost ? new Set(Object.keys(this.p.s.paths).filter((k) => {
      const [x, y] = k.split(",").map(Number);
      return dist({ x, y }, starts[0] ?? this.camp) < 30;
    })) : this.streets();
  }

  /** The new tiles the game will count as a bridge: the water, and the hollows its earthworks step over. Infinity: it refuses the line. */
  spans(tiles: Point[]): number {
    const { s, world } = this.p, grade = tiles.length ? world.view.grade?.("earth", tiles, s) : undefined;
    if (grade?.refused) return Infinity;
    const over = new Set([...tiles.filter((t) => world.water(t.x, t.y)), ...grade?.bridges ?? []].map((t) => key(t.x, t.y)));
    return [...over].filter((k) => !s.paths[k]).length;
  }

  /** May this line be laid, by what the rules allow today? */
  private passes(tiles: Point[], bridge: boolean): boolean {
    const n = this.spans(tiles), { s, rules } = this.p;
    return n === 0 || (bridge || bridgeCost(s, rules) !== undefined) && n <= bridgeLimit(s, rules);
  }

  /**
   * A long way becomes a street of the city (countryRoad.ts); a short one, or none for a street: `way` as it is, or
   * round the slopes when the game would refuse it straight over them.
   */
  protected street(starts: Point[], way: Point[], held: { cells: Set<string>; boxes: Box[] }, outpost: boolean, bridge = false): Point[] {
    const free = starts.filter((t) => !held.cells.has(key(t.x, t.y)));
    const wide = way.length < SHORT ? null : countryRoad(this.p, { starts: free, goal: this.ends(starts, outpost), taken: held.cells, boxes: held.boxes, saved: this.reserved(), centre: this.camp, bridge });
    if (wide && this.passes(wide, bridge)) return wide;
    if (this.passes(way, bridge)) return way;
    const round = this.road(starts, held.cells, held.boxes, outpost, bridge ? 1 : 0, undefined, STEEP);
    return round && this.spans(round) < this.spans(way) ? round : way;
  }

  /** The path to lay for a building put up at `spot`: traced once the place is chosen, `spot.road` only finds it. */
  roadTo(spot: Spot, outpost: boolean): Point[] {
    const held = this.held();
    for (const c of spot.cells) held.cells.add(key(c.x, c.y));
    return this.street(this.around(spot.cells, held.cells), spot.road, held, outpost);
  }

  /** The tiles that make the way from `a` to `b` more direct; empty or null: nothing to gain, or no way on dry land. */
  shortcut(a: Placed, b: Placed): Point[] | null {
    const { p } = this, held = this.held(), goal = new Set(this.around(b.cells, held.cells).map((t) => key(t.x, t.y)).filter((k) => p.s.paths[k]));
    return goal.size ? this.road(this.gates(a, held.cells), held.cells, held.boxes, false, 0, goal) : null;
  }

  /** The path that joins a building to the city, with a bridge when it must be (`wet`: the tiles the game counts as one); null: joined already, or no way. */
  link(q: Placed, bridge = false): { tiles: Point[]; wet: number } | null {
    if (this.linked(q)) return null;
    const held = this.held(), gates = this.gates(q, held.cells), way = this.road(gates, held.cells, held.boxes, false, bridge ? 1 : 0);
    if (!way?.length) return null;
    const tiles = this.street(gates, way, held, false, bridge);
    return { tiles, wet: this.spans(tiles) };
  }
}
