/** Where the beasts of a dungeon are put when it opens (arena.ts). */
import type { Arena, Fought } from "./arena.ts";
import { HALVES, type Spot } from "./arenaTypes.ts";
import { GROUPS } from "./catalog.ts";
import { FAR, fieldTo, middle, roomAbout } from "./field.ts";
import { placeSeals, RUN } from "./seals.ts";
import { walk } from "../walk.ts";

/** Where they live: the boss on the widest ground, far in; the others on open ground, far from the gate and each other. */
export function settle(w: Arena, made: Fought): void {
  const { grid } = w, { start, size } = made, way = fieldTo(grid, start.x, start.y), room = roomAbout(grid, 6);
  const free: number[] = [];
  way.forEach((c, i) => c < FAR && c > 130 && room[i] >= 1 && free.push(i));
  const best = (value: (i: number) => number, from = free) => from.reduce((a, b) => value(b) > value(a) ? b : a, from[0]);
  if (!free.length) return;
  const lair = middle(grid, best((i) => room[i] * 12 + Math.min(500, way[i]) / 10)), taken = [lair];
  const boss = w.add("boss", lair, 0);
  GROUPS[made.id][size].forEach((roles, n) => {
    const roomy = free.filter((i) => room[i] >= 2), from = roomy.length ? roomy : free;
    const camp = middle(grid, best((i) => {
      const at = middle(grid, i);
      // no farther than needed: the dungeon is lived in, not only its edges
      return Math.min(16, ...taken.map((t) => Math.hypot(t.x - at.x, t.y - at.y))) + w.rng() * 4;
    }, from));
    taken.push(camp);
    roles.forEach((role, k) => {
      const a = k / roles.length * 2 * Math.PI, d = roles.length > 1 ? 1.1 : 0;
      w.add(role, walk(grid, camp, Math.cos(a) * d, Math.sin(a) * d, HALVES[role]), n + 1);
    });
  });
  // the altar: on open ground, away from all of them and from the boosts
  const open = free.filter((i) => room[i] >= 2), wide = open.length ? open : free;
  const altar = middle(grid, best((i) => {
    const at = middle(grid, i), far = (l: readonly Spot[]) => Math.min(...l.map((t) => Math.hypot(t.x - at.x, t.y - at.y)));
    return Math.min(16, far(taken), far([...w.gifts, { x: 1e9, y: 0 }]) * 2.5) + Math.min(3, room[i]);
  }, wide));
  // where the light that is run after goes, from place to place
  const run: Spot[] = [];
  if (w.folk.seals.includes("run")) for (let k = 0; k < RUN.places; k++) {
    const last = run.at(-1), from = last && fieldTo(grid, last.x, last.y);
    run.push(middle(grid, best((i) => {
      const at = middle(grid, i), far = (l: readonly Spot[]) => Math.min(9, ...l.map((t) => Math.hypot(t.x - at.x, t.y - at.y)));
      return (from ? -Math.abs(Math.min(400, from[i]) / 10 - RUN.apart) * 2 + far(run) - (far(run) < 4 ? 40 : 0) : far([...taken, altar]) * 2) + Math.min(2, room[i]);
    }, wide)));
  }
  w.seals = placeSeals(w, taken, altar, run), boss.shut = w.seals.length > 0;
}
