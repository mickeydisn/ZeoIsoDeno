/**
 * The levels of what a site laid out by research.ts builds (the rules of them: game/quarterHeights.ts). Each block takes
 * the level that moves the least earth, among those its neighbours leave it. Pure.
 */
import type { GrowAsk } from "../../../../game/growTypes.ts";
import { CLIMB, CUT, heightsOf, landIndex, landSide, NO_GROUND, spread } from "../../../../game/quarterHeights.ts";
import { around, key, type Spot, spot } from "./researchTiles.ts";

/** What moving one tile by one level costs a place, by the square of the levels: a level under a small house is worth one step farther. */
const EARTH = 0.08;

export type Levels = ReadonlyMap<string, number>;
/** The levels nothing may change any more. `walked`: those of them on a way: two side by side are level, as the halves of a way. */
export class Fixed {
  readonly walked = new Map<string, number>();
  readonly all = new Map<string, number>();
  /** `way`: the tile before a door, or of the walk round the court. */
  set(k: string, up: number, way = false): void {
    this.all.set(k, up);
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
    const { reach } = this.ask, side = landSide(reach), field = (of: Levels, sign: 1 | -1, wide: boolean) => {
      const pins = new Float64Array(side * side).fill(NaN), pin = (i: number, v: number) => pins[i] = Number.isNaN(pins[i]) ? v : sign * Math.min(sign * pins[i], sign * v);
      for (const [k, v] of of) for (const n of wide ? [k, ...around(k)] : [k]) pin(landIndex(reach, ...spot(n)), v);
      return spread(pins, side, sign);
    };
    const most = field(fixed.all, 1, false), least = field(fixed.all, -1, false), wayMost = field(fixed.walked, 1, true), wayLeast = field(fixed.walked, -1, true);
    return {
      holds: (k, up) => {
        const i = landIndex(reach, ...spot(k));
        return least[i] <= up && up <= most[i] && wayLeast[i] <= up && up <= wayMost[i];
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
          const i = landIndex(reach, ...spot(k));
          hold(i), lo = Math.max(lo, wayLeast[i]), hi = Math.min(hi, wayMost[i]);
        }
        if (at !== undefined) lo = Math.max(lo, at), hi = Math.min(hi, at);
        if (lo > hi) return null;
        const up = Math.max(lo, Math.min(hi, Math.round(sum / n))) + 0;
        return { up, cost: EARTH * (n * up * up - 2 * up * sum + squares) };
      },
    };
  }

  /** May this tile have this level beside what is fixed. `way`: it is the tile before a door. */
  holds(fixed: Fixed, k: string, up: number, way = false): boolean {
    if (this.flat) return true;
    const [x, y] = spot(k), far = (of: Levels, less: number) => {
      for (const [q, v] of of) {
        if (v === up) continue;
        const [a, b] = spot(q);
        if (Math.abs(v - up) > Math.max(0, Math.abs(a - x) + Math.abs(b - y) - less)) return false;
      }
      return true;
    };
    return far(fixed.all, 0) && (!way || far(fixed.walked, 1));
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
