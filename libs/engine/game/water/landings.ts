/** Where the rocket lands on a planet, for a game that asks for it (Iso game 2): the middle of the map of Océane is in the sea. */
import type { Rules } from "../types.ts";

/** The most open and level ground less than 40 tiles from the coral (multiples of 4: the streets of the robot of the rules run there). */
const LANDINGS: Record<string, { x: number; y: number }> = { oceane: { x: 16, y: -48 } };

export const withLandings = (rules: Rules): Rules => ({ ...rules, planets: rules.planets?.map((p) => LANDINGS[p.id] ? { ...p, landing: LANDINGS[p.id] } : p) });
