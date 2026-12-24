/**
 * The centre lines of a path tile, in tile coordinates (u towards NE, v towards NW, 0 to 1):
 * from the middle of one side to the middle of another, bent at the centre, as the trains run.
 * Sides: 0 NE, 1 NW, 2 SW, 3 SE, the bits of `SceneGround.joins`. Pure.
 */
export type Point2 = [number, number];
export type Line = Point2[];

export const MIDDLE: Point2[] = [[1, 0.5], [0.5, 1], [0, 0.5], [0.5, 0]];
const CENTRE: Point2 = [0.5, 0.5];

/** From side `a` to side `b`: straight, or bent at the centre. */
export function between(a: number, b: number): Line {
  const p = MIDDLE[a], q = MIDDLE[b];
  return Array.from({ length: 17 }, (_, i) => {
    const t = i / 16, v = 1 - t;
    return [0, 1].map((k) => v * v * p[k] + 2 * v * t * CENTRE[k] + t * t * q[k]) as Point2;
  });
}

export const sidesOf = (mask: number): number[] => [0, 1, 2, 3].filter((s) => mask & (1 << s));

/** The lines of a tile joined on the sides of `mask`: a dot alone, a stub, or every pair. */
export function linesOf(mask: number): Line[] {
  const sides = sidesOf(mask);
  if (!sides.length) return [[CENTRE, CENTRE]];
  if (sides.length === 1) return [[MIDDLE[sides[0]], CENTRE]];
  return sides.flatMap((a, i) => sides.slice(i + 1).map((b) => between(a, b)));
}

/** Where a point is by a line: distance, how far along it, which side of it, and whether it is past an end. */
export interface Near {
  d: number;
  s: number;
  off: number;
  past: boolean;
  length: number;
}

export function near(u: number, v: number, line: Line): Near {
  let best: Near = { d: 9, s: 0, off: 0, past: false, length: 0 }, done = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    const raw = len ? ((u - ax) * dx + (v - ay) * dy) / (len * len) : 0, t = Math.max(0, Math.min(1, raw));
    const d = Math.hypot(u - ax - dx * t, v - ay - dy * t);
    if (d < best.d) {
      const past = (i === 0 && raw < 0) || (i + 2 === line.length && raw > 1);
      best = { d, s: done + t * len, off: Math.sign(dx * (v - ay) - dy * (u - ax)) * d, past, length: 0 };
    }
    done += len;
  }
  return { ...best, length: done };
}
