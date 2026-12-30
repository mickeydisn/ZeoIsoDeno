/**
 * What runs between buildings, apart from its drawing: the wires between poles that touch, and the
 * to-and-fro of the vehicles and porters of the links. Pure.
 */
import type { Placed, Point, Rules } from "../types.ts";

export interface Pole extends Point {
  radius: number;
}

/** The middle of a building, in tiles (a tile (x, y) covers [x, x + 1] × [y, y + 1]). */
export const middleOf = (p: Placed): Point => ({
  x: p.cells.reduce((n, c) => n + c.x, 0) / p.cells.length + 0.5,
  y: p.cells.reduce((n, c) => n + c.y, 0) / p.cells.length + 0.5,
});

/** The electric poles that stand. */
export function polesOf(placed: Placed[], rules: Rules): Pole[] {
  return placed.flatMap((p) => {
    const pole = p.built && rules.builds.find((b) => b.id === p.build)?.pole;
    return pole ? [{ ...middleOf(p), radius: pole.radius }] : [];
  });
}

/** The pairs of poles a wire joins: their reaches touch. */
export function wiresOf(poles: Pole[]): [Pole, Pole][] {
  const out: [Pole, Pole][] = [];
  poles.forEach((a, i) => {
    for (const b of poles.slice(i + 1)) if (Math.hypot(a.x - b.x, a.y - b.y) <= a.radius + b.radius) out.push([a, b]);
  });
  return out;
}

/** Where on its way a vehicle is at `time`: there and back, 0 to 1. */
export const shuttle = (time: number, trip: number): number => {
  const k = (time / Math.max(1, trip)) % 2;
  return k <= 1 ? k : 2 - k;
};

/** The same, with its heading: `done` is the share of the way of this leg, from where it left. */
export function shuttleLeg(time: number, trip: number): { back: boolean; done: number } {
  const t = shuttle(time, trip), back = (time / trip) % 2 > 1;
  return { back, done: back ? 1 - t : t };
}
