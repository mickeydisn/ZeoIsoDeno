/**
 * The mayor on his feet: where he stands, the way he walks, leg by leg, and what his hands do. The legs are played by the
 * drawing alone (`SceneMove`), so he goes smoothly however seldom the page steps. Pure.
 */
import type { Point } from "@iso-engine/game/types.ts";

/** Tiles of one leg at most: a new way is taken no later than its end. Ms of a late step that are caught up. */
const LEG = 14, LATE = 20;

export interface Leg {
  from: Point;
  to: Point;
  at: number;
  ms: number;
}

const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const between = (a: Point, b: Point, k: number): Point => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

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

export class MayorBody {
  leg: Leg | null = null;
  /** What his hands do when he stands, until when (ms). */
  private pose = { name: "", until: 0 };
  /** What he is turned to while he stands; null: the way he came. */
  faces: Point | null = null;
  private route: Point[] = [];
  private stands: Point = { x: 0, y: 0 };
  /** Tiles a second. */
  pace = 4;

  /** Where he is now. */
  at(now: number): Point {
    const { leg } = this;
    return leg ? between(leg.from, leg.to, Math.min(1, Math.max(0, (now - leg.at) / leg.ms))) : this.stands;
  }

  get walking(): boolean {
    return !!this.leg || this.route.length > 0;
  }

  /** Tiles still to walk. */
  left(now: number): number {
    let n = 0, p = this.at(now);
    for (const q of this.leg ? [this.leg.to, ...this.route] : this.route) n += apart(p, q), p = q;
    return n;
  }

  /** On his way somewhere. */
  get goes(): boolean {
    return !!this.leg || this.route.length > 0;
  }

  put(at: Point): void {
    this.leg = null, this.route = [], this.stands = { ...at };
  }

  /** Takes this way from where he is. */
  go(way: readonly Point[], now: number): void {
    this.put(this.at(now));
    this.faces = null;
    this.route = way.filter((p, i) => i || apart(p, this.stands) > 0.05);
  }

  /** `at`: what his hands work on, he turns to it. */
  act(name: string, ms: number, now: number, at?: Point): void {
    this.pose = { name, until: now + ms };
    if (at) this.faces = { ...at };
  }
  doing(now: number): string {
    return now < this.pose.until ? this.pose.name : "";
  }

  /** The next leg, when it is time. `speed`: of the game (0: a pause, he stops where he is). */
  step(now: number, speed: number): void {
    const { leg } = this;
    if (speed <= 0) {
      if (leg) this.route.unshift(leg.to), this.stands = this.at(now), this.leg = null;
      return;
    }
    if (leg && now < leg.at + leg.ms) return;
    // a late step catches up a picture at most: more, and he is seen to jump
    let from = this.stands, at = now;
    if (leg) this.stands = from = leg.to, this.leg = null, at = Math.max(leg.at + leg.ms, now - LATE);
    while (this.route.length) {
      const goal = this.route[0], d = apart(from, goal), to = d > LEG ? between(from, goal, LEG / d) : goal;
      if (to === goal) this.route.shift();
      const ms = apart(from, to) / this.pace / speed * 1000;
      if (at + ms > now) return void (this.leg = { from, to, at, ms });
      this.stands = from = to, at += ms;
    }
  }
}
