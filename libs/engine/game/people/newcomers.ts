/** Who comes in: the home picked for a newcomer, its walk in, and those a finished stage brings. */
import { chosen } from "../goals/choices.ts";
import type { Ctx } from "../ctx.ts";
import { random } from "../ctx.ts";
import { centerOf } from "../roads/graph.ts";
import { spanBetween } from "../roads/links.ts";
import { homesNow, type Homes } from "./homes.ts";
import { placesOpen } from "./jobs.ts";
import { pickName } from "../towns/townNames.ts";
import { placedOf } from "../kinds.ts";
import type { Citizen, GameState, Placed, Rules } from "../types.ts";
import { currentFactor } from "../current/current.ts";

/**
 * A home with a free bed. Preferably one that a path links to a building that lacks people (first one with nobody at
 * all), so the newcomer can work there; else the first free one.
 */
export function freeHome(c: Ctx, homes: Homes): Placed | null {
  // nobody new moves into a home with no current
  const free = [...homes.free.keys()].map((id) => placedOf(c.s, id)!).filter((h) => currentFactor(c.s, c.rules, h) > 0);
  if (free.length < 2) return free[0] ?? null;
  for (const p of placesOpen(c)) {
    const home = free.find((h) => spanBetween(c, h.id, p.id) !== null);
    if (home) return home;
  }
  return free[0];
}

/** A newcomer walks in toward `home`. */
export function arrive(c: Ctx, home: Placed): void {
  const s = c.s, set = c.rules.settings;
  const h = centerOf(home);
  const dx = s.world.arrival.x - h.x, dy = s.world.arrival.y - h.y;
  const len = Math.hypot(dx, dy);
  const d = Math.min(len, set.arrivalDistance);
  const ux = len > 1e-6 ? dx / len : -1, uy = len > 1e-6 ? dy / len : 0;
  const start = { x: h.x + ux * d, y: h.y + uy * d };
  const cit: Citizen = {
    id: s.nextId++,
    name: pickName(set.names, s.citizens.map((z) => z.name), random(s)),
    home: home.id,
    job: null,
    depot: null,
    phase: "arriving",
    x: start.x,
    y: start.y,
    carry: null,
    route: [h],
    leg: 0,
    timer: 0,
    why: null,
  };
  s.citizens.push(cit);
  c.events.push({ type: "citizenArrived", id: cit.id, x: cit.x, y: cit.y });
}

/** The people a stage of `families` brings at most, with the bonus kept. */
export const broughtBy = (s: GameState, rules: Rules, families: number): number => Math.round(families * (1 + chosen(s, rules, "families")));

/** A stage is finished: its people come at once, into the beds free now. The others never come. */
export function welcome(c: Ctx, families: number | undefined): void {
  if (!families) return;
  const now = homesNow(c.s, c.rules);
  // those of the village who wait for a bed keep theirs
  for (let n = Math.min(broughtBy(c.s, c.rules, families), now.freeBeds - now.homeless.length - now.over); n > 0; n--) {
    const home = freeHome(c, homesNow(c.s, c.rules));
    if (!home) return;
    arrive(c, home);
  }
}
