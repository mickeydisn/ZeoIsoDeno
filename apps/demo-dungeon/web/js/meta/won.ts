/// <reference lib="dom" />
/** The worlds won in the arenas (« La Grande Arène », « Les Mauvais Coups », « Sept âges »): by game and arena, the sites won there. */
import { readLocal, writeLocal } from "../../../../../libs/web/dom.ts";
import type { ArenaSave } from "../decks/types.ts";

export type ArenaGame = "arena" | "city" | "horde";
const KEY = "demo-dungeon:arena-won";
/** (a surprise has one id for each world: the same arena) */
const of = (game: ArenaGame, a: ArenaSave) => `${game} ${a.id.split("~")[0]}`;

export function wonSites(game: ArenaGame, a: ArenaSave): string[] {
  const sites = readLocal(KEY)[of(game, a)];
  return Array.isArray(sites) ? sites as string[] : [];
}
export function winSite(game: ArenaGame, a: ArenaSave): void {
  if (a.site && !wonSites(game, a).includes(a.site)) writeLocal(KEY, { ...readLocal(KEY), [of(game, a)]: [...wonSites(game, a), a.site] });
}
