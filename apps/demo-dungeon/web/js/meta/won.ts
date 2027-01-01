/// <reference lib="dom" />
/**
 * The worlds won in the arenas, in the games that use them (« La Grande Arène », « Les Mauvais Coups », « La Fonderie »,
 * « Le Rempart », « Les Foyers », « Sept âges, une nuit »): by game and arena, the sites won there. A factory is won once all the orders of its map are served.
 */
import { readLocal, writeLocal } from "../../../../../libs/web/dom.ts";
import type { ArenaSave } from "../decks/types.ts";
import { type Kept, kept as factories } from "../foundry/score.ts";

export type ArenaGame = "arena" | "city" | "foundry" | "rempart" | "foyers" | "horde";
/** In the order they are always shown. */
export const ARENA_GAMES: readonly ArenaGame[] = ["arena", "city", "foundry", "rempart", "foyers", "horde"];
const KEY = "demo-dungeon:arena-won";
/** (a surprise has one id for each world: the same arena) */
const of = (game: ArenaGame, id: string) => `${game} ${id.split("~")[0]}`;

/** "game arena" → its sites. */
export type Won = Map<string, Set<string>>;
/** From what is written, and from the factory scores kept before the wins were. Pure. */
export function wonOf(written: Record<string, unknown>, scores: Record<string, Pick<Kept, "arena" | "site" | "orders" | "of">> = {}): Won {
  const won: Won = new Map();
  const add = (key: string, site: unknown) => typeof site === "string" && site && (won.get(key) ?? won.set(key, new Set()).get(key)!).add(site);
  for (const [key, sites] of Object.entries(written)) if (Array.isArray(sites)) for (const site of sites) add(key, site);
  for (const s of Object.values(scores)) if (s.of > 0 && s.orders >= s.of) add(of("foundry", s.arena), s.site);
  return won;
}
export const allWon = (): Won => wonOf(readLocal(KEY), factories());

export const wonSites = (game: ArenaGame, a: Pick<ArenaSave, "id">, won: Won = allWon()): string[] => [...won.get(of(game, a.id)) ?? []];
/** In a game: how many arenas have a site won at least, and how many sites in all (an arena and a site). */
export function totalOf(game: ArenaGame, won: Won = allWon()): { arenas: number; sites: number } {
  const all = [...won].filter(([key, sites]) => key.startsWith(`${game} `) && sites.size);
  return { arenas: all.length, sites: all.reduce((n, [, sites]) => n + sites.size, 0) };
}
export function winSite(game: ArenaGame, a: Pick<ArenaSave, "id" | "site">): void {
  const had = readLocal(KEY), key = of(game, a.id), sites = Array.isArray(had[key]) ? had[key] as string[] : [];
  if (a.site && !sites.includes(a.site)) writeLocal(KEY, { ...had, [key]: [...sites, a.site] });
}
