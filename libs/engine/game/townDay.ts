/** Where an inhabitant of a second town is at an hour of the day, and the cart of a link. Pure. */
import type { TownPlan } from "./townPlan.ts";

export interface Walk { x: number; y: number; turn: number; moving: boolean }

/** The point `p` (0 to 1) of the way through `points`, and the direction there. */
function along(points: [number, number][], p: number): Walk {
  const lengths = points.slice(1).map((b, i) => Math.hypot(b[0] - points[i][0], b[1] - points[i][1]));
  let left = Math.max(0, Math.min(1, p)) * lengths.reduce((n, l) => n + l, 0), i = 0;
  while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
  const a = points[i], b = points[i + 1], k = lengths[i] ? Math.min(1, left / lengths[i]) : 1;
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, turn: Math.atan2(b[0] - a[0], b[1] - a[1]), moving: p > 0 && p < 1 };
}

/**
 * Inhabitant `i`: out in the morning, to the yard of the speciality or along the street, around the fire in
 * the evening, at home at night (null). `time` moves those who stroll.
 */
export function walkerAt(p: TownPlan, i: number, hour: number, rise: number, set: number, time: number): Walk | null {
  const homes = p.things.filter((t) => t.house);
  if (!homes.length) return null;
  const home = homes[i % homes.length], mid = Math.round(p.fire.y) + 0.5;
  // the door: in front of the house, toward its turn
  const [dx, dy] = [[0, 1], [-1, 0], [0, -1], [1, 0]][home.r];
  const door: [number, number] = [home.x + home.w / 2 + (dx * home.w) / 2 + dx * 0.3, home.y + home.h / 2 + (dy * home.h) / 2 + dy * 0.3];
  const worker = i % 2 === 0, late = (i % 5) * 0.12;
  const spot: [number, number] = worker
    ? [p.yard.x + ((i * 7) % 5) * 0.8 - 1, p.yard.y + 0.2 + ((i * 3) % 3) * 0.5]
    : [p.fire.x + ((i * 11) % 13) - 6 + 0.5, mid - 0.6 + ((i * 3) % 4) * 0.35];
  const ring = i * 2.4, r = 1.4 + (i % 3) * 0.5;
  const byFire: [number, number] = [p.fire.x + 0.5 + Math.cos(ring) * r, p.fire.y + 0.5 + Math.sin(ring) * r];
  const morning = rise + late, evening = set - 1 + late, night = set + 2 + late;
  if (hour < morning || hour >= night + 0.5) return null;
  if (hour < morning + 1.5) return along([door, [door[0], p.yard.y + 0.5], spot], (hour - morning) / 1.5);
  if (hour < evening) {
    // at the work: a few steps back and forth
    const s = Math.sin(time * (worker ? 0.5 : 0.25) + i);
    const half = worker ? 0.6 : 3;
    return { x: spot[0] + s * half, y: spot[1], turn: Math.cos(time * (worker ? 0.5 : 0.25) + i) > 0 ? Math.PI / 2 : -Math.PI / 2, moving: true };
  }
  if (hour < evening + 1) return along([spot, [byFire[0], p.yard.y + 0.5], byFire], hour - evening);
  if (hour < night) return { x: byFire[0], y: byFire[1], turn: Math.atan2(p.fire.x + 0.5 - byFire[0], p.fire.y + 0.5 - byFire[1]), moving: false };
  return along([byFire, [door[0], byFire[1]], door], (hour - night) * 2);
}

/** Seconds of one visit of a cart: it comes (15), unloads (10), leaves (15). */
export const CART_SECONDS = 40;

/** The cart of a link: how far from its stop (tiles), and whether it unloads now. */
export function cartAt(time: number, link: number): { away: number; unloading: boolean; coming: boolean } {
  const t = (time + link * 13) % CART_SECONDS;
  if (t < 15) return { away: (15 - t) * 2, unloading: false, coming: true };
  if (t < 25) return { away: 0, unloading: true, coming: false };
  return { away: (t - 25) * 2, unloading: false, coming: false };
}
