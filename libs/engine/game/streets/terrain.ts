/**
 * The ground as the streets read it: each tile asked once, its level smoothed, and the good place for a crossing: a top
 * or a hollow, or the height of the street that comes along a contour, flat enough for the quarters beside it. Pure.
 */
import { far, type StreetGround, type Tile } from "./tiles.ts";

/** The square that is read, from the centre: no street goes out of it. */
const HALF = 256, SIDE = HALF * 2;
/** A crossing is looked for this far from where it is wanted, by steps of `STRIDE` tiles. */
const REACH = 11, STRIDE = 2;
/** What a crossing is worth: a level over (under) the land around, a level of unevenness, all the room lacking, a tile away. */
const STANDS = 1.6, UNEVEN = 1.8, CRAMPED = 9, AWAY = 0.22;
/** The same for a level above or under the street that comes, when that one lies along a contour. */
const LEVELLED = 2;
/** The land around is read this far; a top higher than `HIGH` is worth no more. */
const RING = 13, HIGH = 5;
/** A quarter has room on the tiles this near to the level of the crossing. */
const FLAT = 2;

const around = (r: number, n: number): [number, number][] => Array.from({ length: n }, (_, i) => [Math.round(r * Math.cos(i * 2 * Math.PI / n)), Math.round(r * Math.sin(i * 2 * Math.PI / n))]);
const grid = (r: number, step: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let x = -r; x <= r; x += step) for (let y = -r; y <= r; y += step) out.push([x, y]);
  return out;
};
const FAR = around(RING, 16), FOOT = grid(4, 2), ROOM = grid(12, 4), SOFT = grid(2, 2);

export class Terrain implements StreetGround {
  private readonly x0: number;
  private readonly y0: number;
  private readonly levels = new Float32Array(SIDE * SIDE).fill(NaN);
  private readonly softs = new Float32Array(SIDE * SIDE).fill(NaN);
  /** 0: not asked yet, 1: free, 2: water, 3: taken. */
  private readonly kinds = new Uint8Array(SIDE * SIDE);

  constructor(private readonly ground: StreetGround, centre: Tile) {
    this.x0 = Math.floor(centre.x) - HALF, this.y0 = Math.floor(centre.y) - HALF;
  }

  /** The place of a tile in a list of `size`, or -1 out of the square. */
  readonly size = SIDE * SIDE;
  index(x: number, y: number): number {
    const a = x - this.x0, b = y - this.y0;
    return a < 0 || b < 0 || a >= SIDE || b >= SIDE ? -1 : b * SIDE + a;
  }

  private kind(x: number, y: number): number {
    const i = this.index(x, y);
    if (i < 0) return 3;
    return this.kinds[i] ||= this.ground.water?.(x, y) ? 2 : this.ground.free(x, y) ? 1 : 3;
  }
  free = (x: number, y: number): boolean => this.kind(x, y) === 1;
  water = (x: number, y: number): boolean => this.kind(x, y) === 2;

  level = (x: number, y: number): number => {
    const i = this.index(x, y);
    if (i < 0) return this.ground.level(x, y);
    const v = this.levels[i];
    return v === v ? v : this.levels[i] = this.ground.level(x, y);
  };

  /** The level without its steps: the mean of the dry tiles near. */
  soft(x: number, y: number): number {
    const i = this.index(x, y);
    if (i < 0) return this.level(x, y);
    if (this.softs[i] === this.softs[i]) return this.softs[i];
    let sum = 0, n = 0;
    for (const [dx, dy] of SOFT) if (!this.water(x + dx, y + dy)) sum += this.level(x + dx, y + dy), n++;
    return this.softs[i] = n ? sum / n : this.level(x, y);
  }

  /** How far a tile stands over the land around it; under it: less than 0; on a slope: about 0. */
  stands(x: number, y: number): number {
    let sum = 0, n = 0;
    for (const [dx, dy] of FAR) if (!this.water(x + dx, y + dy)) sum += this.soft(x + dx, y + dy), n++;
    return n ? this.soft(x, y) - sum / n : 0;
  }

  /** Levels between the lowest and the highest tile of a crossing and its sides. */
  uneven(x: number, y: number): number {
    let low = Infinity, high = -Infinity;
    for (const [dx, dy] of FOOT) {
      const v = this.level(x + dx, y + dy);
      if (v < low) low = v;
      if (v > high) high = v;
    }
    return high - low;
  }

  /** Keeps a tile for something else: no street and no quarter may take it any more. */
  hold(x: number, y: number) {
    const i = this.index(x, y);
    if (i >= 0 && this.kind(x, y) === 1) this.kinds[i] = 3;
  }

  /** The best place for a crossing near `at`, or null when nothing is free there. `level`: the height the street that comes would keep. */
  spot(at: Tile, level?: number): Tile | null {
    let best: Tile | null = null, least = Infinity;
    for (let dx = -REACH + 1; dx < REACH; dx += STRIDE) for (let dy = -REACH + 1; dy < REACH; dy += STRIDE) {
      const x = at.x + dx, y = at.y + dy, away = Math.hypot(dx, dy);
      if (away > REACH || !FOOT.every(([a, b]) => this.free(x + a, y + b))) continue;
      const here = this.level(x, y), room = ROOM.filter(([a, b]) => this.free(x + a, y + b) && Math.abs(this.level(x + a, y + b) - here) <= FLAT).length / ROOM.length;
      const cost = AWAY * away + UNEVEN * this.uneven(x, y) + CRAMPED * (1 - room) - STANDS * Math.min(HIGH, Math.abs(this.stands(x, y))) + (level === undefined ? 0 : LEVELLED * Math.abs(this.soft(x, y) - level));
      if (cost < least) least = cost, best = { x, y };
    }
    return best;
  }

  /** Tiles of water on the straight line between two places. */
  wet(a: Tile, b: Tile): number {
    const long = Math.ceil(far(a, b));
    let n = 0;
    for (let i = 1; i < long; i++) if (this.water(Math.round(a.x + (b.x - a.x) * i / long), Math.round(a.y + (b.y - a.y) * i / long))) n++;
    return n;
  }
}
