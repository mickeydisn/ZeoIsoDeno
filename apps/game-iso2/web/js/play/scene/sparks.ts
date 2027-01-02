/** Now and then a spark runs along a live wire, then dies: only near what is seen. Nothing of it is in the state. */
import { spanPoints, type Span, type WirePoint, wirePiece } from "../network/wires.ts";
import type { Effects } from "./effects.ts";

/** Seconds between two sparks, least and most; tiles a spark runs, its tiles a second, the length of its stroke. */
const SOONEST = 4, LATEST = 9, RUN = 6, PACE = 11, TAIL = 0.6, AT_ONCE = 2;
/** Tiles from the middle of the view where a spark may start. */
const SEEN = 14;

/** The way of a spark from one end of `first`, on through the spans that go on from there, about `RUN` tiles. */
export function sparkWay(spans: Span[], first: Span, back: boolean): WirePoint[] {
  const way = spanPoints(first), used = new Set([first]);
  if (back) way.reverse();
  let at = back ? first.a : first.b, long = length(way);
  while (long < RUN) {
    const next = spans.find((s) => !used.has(s) && (s.a === at || s.b === at));
    if (!next) break;
    used.add(next);
    const points = spanPoints(next);
    if (next.b === at) points.reverse();
    at = next.b === at ? next.a : next.b;
    long += length(points);
    way.push(...points.slice(1));
  }
  return way;
}

const length = (way: WirePoint[]): number => way.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - way[i].x, p.y - way[i].y), 0);

/** The stroke of a spark `gone` tiles along its way: on one straight piece of the wire. */
export function sparkAt(way: WirePoint[], gone: number): [WirePoint, WirePoint] {
  let i = 0, before = 0, step = 0;
  for (; i < way.length - 1; i++) {
    step = Math.hypot(way[i + 1].x - way[i].x, way[i + 1].y - way[i].y);
    if (before + step >= gone || i === way.length - 2) break;
    before += step;
  }
  const a = way[i], b = way[i + 1];
  const on = (d: number): WirePoint => {
    const t = Math.max(0, Math.min(1, step ? d / step : 0));
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, up: a.up + (b.up - a.up) * t };
  };
  return [on(gone - before - TAIL), on(gone - before)];
}

export class Sparks {
  private wait = SOONEST;
  private ends: number[] = [];
  private clock = 0;
  private n = 0;

  constructor(private effects: Effects, private random: () => number = Math.random) {}

  /** `live`: the wire tiles of a network that gives; `middle`: the ground in the middle of the view. */
  step(dt: number, spans: Span[], live: ReadonlySet<string>, middle: { x: number; y: number }): void {
    this.clock += dt;
    if ((this.wait -= dt) > 0) return;
    this.wait = SOONEST + this.random() * (LATEST - SOONEST);
    this.ends = this.ends.filter((t) => t > this.clock);
    if (this.ends.length >= AT_ONCE) return;
    const lit = spans.filter((s) => live.has(s.a) || live.has(s.b));
    const near = lit.filter((s) => Math.hypot(s.from.x - middle.x, s.from.y - middle.y) < SEEN);
    if (!near.length) return;
    const way = sparkWay(lit, near[Math.floor(this.random() * near.length)], this.random() < 0.5);
    const run = Math.min(RUN, length(way)), seconds = run / PACE, id = `spark-${this.n++ % 8}`;
    this.ends.push(this.clock + seconds);
    this.effects.run(id, seconds, (t) => wirePiece(id, ...sparkAt(way, t * PACE), { spark: true, over: 1.5 }));
  }
}
