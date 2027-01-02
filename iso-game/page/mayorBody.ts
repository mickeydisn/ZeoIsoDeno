/**
 * The mayor on his feet: where he stands, the way he walks and what his hands do. The whole way is told to the drawing at
 * once (`SceneMove`), so he goes smoothly however seldom the page steps. Pure.
 */
import type { Point } from "@iso-engine/game/types.ts";

/** One straight piece of his way, in `ms`. */
export interface Leg {
  from: Point;
  to: Point;
  ms: number;
}
/** What is walked from `at` (ms), piece after piece. */
export interface Way {
  at: number;
  legs: Leg[];
}

/** Tiles cut off on both sides of a bend, and the pieces of the curve. */
const BEND = 0.45, CURVE = 4;

const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const between = (a: Point, b: Point, k: number): Point => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

/**
 * Tiles as the eye counts them: the view is flattened, so a tile towards the top of the screen looks half as long as one
 * across it. 1 along the sides of the tiles. `turn`: quarter turns of the view.
 */
export function seen(a: Point, b: Point, turn: number): number {
  const x = b.x - a.x, y = b.y - a.y, across = turn % 2 ? x + y : x - y, up = turn % 2 ? x - y : x + y;
  return Math.hypot(across, up / 2) / Math.hypot(1, 0.5);
}

/** The way with its straight lines in one piece, but where the ground is raised (`deck`: a bridge). */
export function straightened(from: Point, way: readonly Point[], deck: (p: Point) => number): Point[] {
  const out: Point[] = [];
  let last = from;
  way.forEach((p, i) => {
    const next = way[i + 1], ax = p.x - last.x, ay = p.y - last.y;
    const bends = !next || Math.abs(ax * (next.y - p.y) - ay * (next.x - p.x)) > 1e-6 || ax * (next.x - p.x) + ay * (next.y - p.y) < 0;
    if (bends || deck(p) !== deck(next)) out.push(p), last = p;
  });
  return out;
}

/** The way with its bends made round, but on what is raised: he turns without a sharp change. */
export function rounded(from: Point, way: readonly Point[], deck: (p: Point) => number): Point[] {
  const out: Point[] = [];
  way.forEach((p, i) => {
    const last = i ? way[i - 1] : from, next = way[i + 1];
    if (!next || deck(p) || deck(next) || deck(last)) return void out.push(p);
    const a = between(p, last, Math.min(0.5, BEND / (apart(p, last) || 1))), b = between(p, next, Math.min(0.5, BEND / (apart(p, next) || 1)));
    for (let k = 0; k <= CURVE; k++) out.push(between(between(a, p, k / CURVE), between(p, b, k / CURVE), k / CURVE));
  });
  return out;
}

export class MayorBody {
  /** What he walks now; another one each time it changes. */
  way: Way | null = null;
  /** What his hands do when he stands, until when (ms). */
  private pose = { name: "", until: 0 };
  /** What he is turned to while he stands; null: the way he came. */
  faces: Point | null = null;
  /** What he will walk, not begun yet or stopped by a pause. */
  private route: Point[] = [];
  private stands: Point = { x: 0, y: 0 };
  private laid = { pace: 0, speed: 0, turn: 0 };
  /**
   * Tiles a second over a whole way: when he arrives hangs on its length alone, never on where it lies or on the view (no
   * side of the map is nearer than another). Along the way he goes evenly to the eye (`seen`). And the quarter turns of the view.
   */
  pace = 4;
  turn = 0;

  /** Where he is now. */
  at(now: number): Point {
    return this.now(now).at;
  }

  private now(now: number): { at: Point; rest: Point[] } {
    const { way } = this;
    if (!way) return { at: this.stands, rest: this.route };
    let left = Math.max(0, now - way.at);
    for (const [i, { from, to, ms }] of way.legs.entries()) {
      if (left < ms) return { at: between(from, to, left / ms), rest: way.legs.slice(i).map((l) => l.to) };
      left -= ms;
    }
    return { at: way.legs.at(-1)!.to, rest: [] };
  }

  /** On his way somewhere. */
  get walking(): boolean {
    return !!this.way || this.route.length > 0;
  }

  /** The bends still to come, and the end. */
  ahead(now: number): Point[] {
    return this.now(now).rest;
  }

  /** Tiles still to walk. */
  left(now: number): number {
    const { at, rest } = this.now(now);
    return rest.reduce((n, p, i) => n + apart(i ? rest[i - 1] : at, p), 0);
  }

  put(at: Point): void {
    this.way = null, this.route = [], this.stands = { ...at };
  }

  /** Takes this way from where he is. */
  go(way: readonly Point[], now: number): void {
    this.put(this.at(now));
    this.faces = null;
    this.route = way.filter((p, i) => apart(p, i ? way[i - 1] : this.stands) > (i ? 1e-6 : 0.05));
  }

  /** `at`: what his hands work on, he turns to it. */
  act(name: string, ms: number, now: number, at?: Point): void {
    this.pose = { name, until: now + ms };
    if (at) this.faces = { ...at };
  }
  doing(now: number): string {
    return now < this.pose.until ? this.pose.name : "";
  }

  /** Sets off, arrives, stops. `speed`: of the game (0: a pause, he stops where he is). */
  step(now: number, speed: number): void {
    const { laid, pace, turn } = this;
    if (this.way && (speed <= 0 || laid.pace !== pace || laid.speed !== speed || laid.turn !== turn)) {
      const { at, rest } = this.now(now);
      this.put(at), this.route = rest;
    }
    if (speed <= 0) return;
    if (this.way && !this.now(now).rest.length) this.put(this.at(now));
    if (this.way || !this.route.length) return;
    this.laid = { pace, speed, turn };
    const pieces = this.route.map((to, i) => ({ from: i ? this.route[i - 1] : this.stands, to }));
    const sum = (f: (a: Point, b: Point) => number) => pieces.reduce((n, { from, to }) => n + f(from, to), 0);
    const all = sum(apart) / pace / speed * 1000, each = all / (sum((a, b) => seen(a, b, turn)) || 1);
    const legs = pieces.map((l) => ({ ...l, ms: seen(l.from, l.to, turn) * each })).filter((l) => l.ms > 0);
    this.route = [];
    if (legs.length) this.way = { at: now, legs };
  }
}
