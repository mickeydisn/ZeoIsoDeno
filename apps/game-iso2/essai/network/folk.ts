/** Folk for the trial, on the page only: walkers up and down, workers at their posts, a few round a fire. */
import { phaseOf } from "../../../../libs/engine/game/clock.ts";
import type { Citizen, GameState, Placed, Rules } from "../../../../libs/engine/game/types.ts";

const GOODS = ["wood", "stone", "clay", "wheat", "coal", "iron"];

/** `n` citizens and the buildings they work at, and how to walk them on at time `t` (s). */
export function crowd(rules: Rules, n: number, night: boolean) {
  const pick = [
    rules.builds.find((b) => b.light),
    ...["relay", "school", "nursery"].map((r) => rules.builds.find((b) => b.role === r)),
    rules.builds.find((b) => b.extractor && b.extractor.item === "stone"),
    rules.builds.find((b) => b.extractor && b.extractor.item === "fish"),
    ...[false, true].map((food) => rules.builds.find((b) => b.workshop && b.role !== "school" && b.workshop.out.some((o) => (rules.settings.foods ?? []).includes(o.id)) === food)),
  ].flatMap((b) => b ? [b] : []);
  const placed = pick.map((b, i) => ({ id: 9500 + i, build: b.id, built: true, cells: [{ x: i ? i * 2 - 3 : 3, y: i ? 6 : 3 }] }) as unknown as Placed);
  const base = (i: number, more: Partial<Citizen>): Citizen => ({ id: 20000 + i, name: "F", home: 0, job: null, depot: null, phase: "idle", x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null, ...more });
  // round the fire, at the posts, then walking
  const sitters = Array.from({ length: 6 }, (_, i) => base(i, { x: 3 + Math.cos(i) * 1.5, y: 3 + Math.sin(i) * 1.5 }));
  const workers = placed.slice(1).map((p, i) => base(20 + i, { job: p.id, phase: "work", x: p.cells[0].x, y: p.cells[0].y - 1 }));
  const walkers = Array.from({ length: Math.max(0, n - sitters.length - workers.length) }, (_, i) =>
    base(100 + i, { job: placed[1 + i % Math.max(1, placed.length - 1)].id, phase: "toDepot", carry: i % 3 ? null : { id: GOODS[i % GOODS.length], n: 1 } }));
  const walk = (t: number) => {
    walkers.forEach((z, i) => {
      // lanes of the street and of the grass beside it, each at its own place of a ping-pong
      const lane = i % 9, p = (t * rules.settings.citizenSpeed + i * 2.7) % 32;
      z.x = -3 + (p < 16 ? p : 32 - p), z.y = [-1, 0, -0.5, 1, 1.5, 2, -2, 4.5, 5][lane] + (i % 4) * 0.12;
    });
  };
  walk(0);
  return { citizens: [...sitters, ...workers, ...walkers], placed, walk };
}

/** A state time when it is night, or noon. */
export function hourOf(rules: Rules, s: GameState, night: boolean): number {
  for (let t = 0; t < 1e6; t += 10) if (phaseOf(t, rules.settings, s.clockStart) === (night ? "night" : "day")) return t;
  return s.time;
}
