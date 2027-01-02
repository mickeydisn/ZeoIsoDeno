/** The totem, which is the town hall of the mayor, and what of the city he looks at. Pure. */
import { availableBuilds, buildOf } from "../rules/lookup.ts";
import type { BuildDef, GameState, Placed, Point, Rules } from "../types.ts";

export const hallOf = (s: Pick<GameState, "placed">, rules: Rules): Placed | undefined => s.placed.find((p) => p.built && buildOf(rules, p.build)?.townHall);

/** Where he stands at the totem: before its entrance. */
export function doorOf(hall: Placed): Point {
  const xs = hall.cells.map((c) => c.x), ys = hall.cells.map((c) => c.y);
  return { x: Math.round((Math.min(...xs) + Math.max(...xs)) / 2), y: Math.min(...ys) - 1 };
}

/** The quarters he may place now: what the ages and the researches of the player have opened. */
export const quarterBuilds = (s: GameState, rules: Rules): BuildDef[] => availableBuilds(s, rules).filter((b) => b.grows);
/** The units a quarter has. */
export const unitsIn = (p: Placed): number => p.grow!.done.reduce((n, u) => n + u.n, 0);
/** The quarters that stand, or go up. */
export const quartersOf = (s: Pick<GameState, "placed">, rules: Rules): Placed[] => s.placed.filter((p) => !p.part && buildOf(rules, p.build)?.grows);
