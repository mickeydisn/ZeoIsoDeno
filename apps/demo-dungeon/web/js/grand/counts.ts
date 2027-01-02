/** What one will meet in an arena, told while it is built: read from the very plan its night begins with. Pure. */
import type { ActionId } from "../decks/types.ts";
import type { Packed } from "../pack.ts";
import { plansOf } from "./contest.ts";
import { groundOf } from "./ground.ts";

export interface Counts { monsters: number; boss: number; guards: number; loot: number; fires: number; orders: number; guests: number }
export const NONE: Counts = { monsters: 0, boss: 0, guards: 0, loot: 0, fires: 0, orders: 0, guests: 0 };
export function countsOf(made: Packed): Counts {
  const p = plansOf(groundOf(made), made.seed);
  return {
    monsters: p.nests.reduce((n, o) => n + o.roles.length, 0), boss: p.boss ? 1 : 0, guards: p.guards.length, loot: p.loot.length, fires: p.fires.length,
    orders: p.keeps.length > 1 || p.makers.some((m) => p.keeps.some((k) => k.block !== m.block)) ? p.makers.length : 0, guests: p.homes.reduce((n, h) => n + h.lives, 0) + p.nooks.length,
  };
}
const many = (n: number, one: string) => `${n} ${one}${n > 1 ? "s" : ""}`;
/** Of one game: its number, and what it is. */
export function countOf(game: ActionId, c: Counts): { n: number; says: string; more?: string } {
  if (game === "dungeon") return { n: c.monsters, says: c.monsters > 1 ? "monstres" : "monstre", ...(c.boss ? { more: "+ boss" } : {}) };
  if (game === "mission") return { n: c.guards, says: c.guards > 1 ? "gardes" : "garde", more: many(c.loot, "trésor") };
  if (game === "fire") return { n: c.fires, says: c.fires > 1 ? "feux" : "feu" };
  if (game === "haul") return { n: c.orders, says: c.orders > 1 ? "commandes" : "commande" };
  return { n: c.guests, says: c.guests > 1 ? "invités" : "invité" };
}
