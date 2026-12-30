/**
 * The levels of what a site laid out by research.ts builds (the rules of them: game/quarters/heights.ts). Each block takes
 * the level that moves the least earth, among those its neighbours leave it. Pure.
 */
import type { GrowAsk } from "../../../../../game/growing/types.ts";
import { CLIMB, CUT, heightsOf, landIndex, landSide, NO_GROUND, spread } from "../../../../../game/quarters/heights.ts";
import { key, type Spot, spot } from "../researchTiles.ts";

/** What moving one tile by one level costs a place, by the square of the levels: a level under a small house is worth one step farther. */
const EARTH = 0.08;

export type Levels = ReadonlyMap<string, number>;
/** On the grids of `Held`, a level is told from this one; 0: none. */
const ZERO = 64;
/** Levels nothing may change, on a grid of the land: quick to copy, and to look about a tile. `ways`: those of them on a way. */
export class Held {
  /** The lowest and the highest of them. */
  low = Infinity;
  high = -Infinity;
  constructor(readonly reach: number, private readonly grid = new Int8Array(landSide(reach) ** 2), private readonly ways = new Int8Array(landSide(reach) ** 2)) {}
  /** `way`: the tile before a door, or of the walk round the court. */
  set(k: string, up: number, way = false): void {
    const i = landIndex(this.reach, ...spot(k));
    this.low = Math.min(this.low, up), this.high = Math.max(this.high, up), this.grid[i] = up + ZERO;
    if (way) this.ways[i] = up + ZERO;
  }
  copy(): Held {
    const out = new Held(this.reach, this.grid.slice(), this.ways.slice());
    return out.low = this.low, out.high = this.high, out;
  }
  /** The levels row by row; NaN: none. */
  told(): Float64Array {
    const { grid } = this, out = new Float64Array(grid.length);
    for (let i = 0; i < out.length; i++) out[i] = grid[i] ? grid[i] - ZERO : NaN;
    return out;
  }
  /** Is every level about this tile near enough to `up`, a level a step. `way`: beside a way it is level. */
  leaves(k: string, up: number, way: boolean): boolean {
    // only what is nearer than the levels between them could be in the way
    const most = Math.max(this.high - up, up - this.low);
    return this.far(this.grid, k, up, most, 0) && (!way || this.far(this.ways, k, up, most, 1));
  }
  private far(of: Int8Array, k: string, up: number, most: number, less: number): boolean {
    const [x, y] = spot(k), r = most + less - 1, edge = this.reach + 1, own = up + ZERO;
    for (let j = Math.max(-r, -edge - y); j <= Math.min(r, edge - y); j++) {
      const w = r - Math.abs(j), row = landIndex(this.reach, x, y + j);
      for (let i = Math.max(-w, -edge - x); i <= Math.min(w, edge - x); i++) {
        const v = of[row + i];
        if (v && v !== own && Math.abs(v - own) > Math.max(0, Math.abs(i) + Math.abs(j) - less)) return false;
      }
    }
    return true;
  }
}
/** The levels nothing may change any more, told tile by tile too. `walked`: those of them on a way: two side by side are level, as the halves of a way. */
export class Fixed extends Held {
  readonly walked = new Map<string, number>();
  readonly all = new Map<string, number>();
  override set(k: string, up: number, way = false): void {
    super.set(k, up, way), this.all.set(k, up);
    if (way) this.walked.set(k, up);
  }
}

/** Each tile at most a level a step from every fixed one: the levels it may have. */
export interface Room {
  /** The best level for these tiles as one block, and what it costs; `at`: the only one it may have. Null: none. */
  best(cells: readonly Spot[], also?: readonly string[], at?: number): { up: number; cost: number } | null;
  /** `Earth.holds` for the tile before a door or of a way, at once however much is fixed. */
  holds(k: string, up: number): boolean;
}

export class Earth {
  /** Flat ground, and nothing that stands off it: every level is 0, nothing is worked out. */
  readonly flat: boolean;
  private readonly land: readonly number[];
  constructor(private readonly ask: Pick<GrowAsk, "land" | "reach" | "from">) {
    const { land, reach, from } = ask;
    this.flat = !land && !from?.relief?.some((n) => n);
    this.land = land ?? (this.flat ? [] : Array(landSide(reach) ** 2).fill(0));
  }

  /** The level of the land on a tile; undefined: water, or out of reach. */
  at(x: number, y: number): number | undefined {
    if (this.flat) return 0;
    const { reach } = this.ask, v = Math.max(Math.abs(x), Math.abs(y)) > reach + 1 ? NO_GROUND : this.land[landIndex(reach, x, y)];
    return v === NO_GROUND ? undefined : v;
  }

  /** What `fixed` leaves to the others. */
  room(fixed: Fixed): Room {
    if (this.flat) return { best: () => ({ up: 0, cost: 0 }), holds: () => true };
    const { reach } = this.ask, side = landSide(reach), told = fixed.told();
    // beside a way too, the nearer to `sign` of those there are
    const field = (of: Levels, sign: 1 | -1) => {
      const pins = new Float64Array(side * side).fill(NaN);
      for (const [k, v] of of) {
        const i = landIndex(reach, ...spot(k));
        for (const n of [i, i - side, i + 1, i + side, i - 1]) pins[n] = Number.isNaN(pins[n]) ? v : sign * Math.min(sign * pins[n], sign * v);
      }
      return spread(pins, side, sign);
    };
    const most = spread(told, side, 1), least = spread(told, side, -1);
    // those of the ways only when a way is asked about
    let ways: { most: Float64Array; least: Float64Array } | undefined;
    const ofWays = () => ways ??= { most: field(fixed.walked, 1), least: field(fixed.walked, -1) };
    return {
      holds: (k, up) => {
        const i = landIndex(reach, ...spot(k)), way = ofWays();
        return least[i] <= up && up <= most[i] && way.least[i] <= up && up <= way.most[i];
      },
      best: (cells, also = [], at) => {
        let lo = -CLIMB, hi = CLIMB, sum = 0, squares = 0, n = 0;
        const hold = (i: number) => (lo = Math.max(lo, least[i]), hi = Math.min(hi, most[i]));
        for (const { x, y } of cells) {
          const v = this.at(x, y) ?? 0;
          hold(landIndex(reach, x, y)), sum += v, squares += v * v, n++;
          lo = Math.max(lo, v - CUT), hi = Math.min(hi, v + CUT);
        }
        for (const k of also) {
          const i = landIndex(reach, ...spot(k)), way = ofWays();
          hold(i), lo = Math.max(lo, way.least[i]), hi = Math.min(hi, way.most[i]);
        }
        if (at !== undefined) lo = Math.max(lo, at), hi = Math.min(hi, at);
        if (lo > hi) return null;
        const up = Math.max(lo, Math.min(hi, Math.round(sum / n))) + 0;
        return { up, cost: EARTH * (n * up * up - 2 * up * sum + squares) };
      },
    };
  }

  /** May this tile have this level beside what is fixed. `way`: it is the tile before a door. */
  holds(fixed: Held, k: string, up: number, way = false): boolean {
    return this.flat || fixed.leaves(k, up, way);
  }

  /** The ground of all the tiles `cells`; `pairs` stay level two by two, as many as can. */
  lay(cells: Iterable<string>, fixed: Levels, pairs: readonly [string, string][]): Levels {
    if (this.flat) return new Map([...cells].map((k) => [k, 0]));
    const land = new Map([...cells].map((k) => [k, this.at(...spot(k)) ?? fixed.get(k) ?? 0]));
    const ground = heightsOf(land, fixed);
    if (!ground) return new Map([...land.keys()].map((k) => [k, fixed.get(k) ?? 0]));
    for (const p of pairs) ground.add(p);
    return ground.levels();
  }
}

export const spots = (ks: Iterable<string>): Spot[] => [...ks].map((k) => ({ x: spot(k)[0], y: spot(k)[1] }));
export { key };
