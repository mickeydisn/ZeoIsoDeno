/**
 * The sector a linked game plays, and its arena: that of « La Grande Carte », or the arena chosen on the page of the game,
 * whose decks are then the cards. Pure.
 */
import { basesOf, GAME_OF, type LinkedGame, surpriseFor } from "../decks/base.ts";
import { DECK_IDS } from "../decks/decks.ts";
import type { ArenaSave } from "../decks/types.ts";
import { AGE_OF, arenaOf, FACES, fluxOf, type Good, type Role, ROLES, type Sector } from "../linked/core.ts";
import type { SideHost } from "./types.ts";

/** The decks of an arena its game lives on: its cards on the map (the dungeon says what a Rempart gathers). */
const cardsIn = (role: Role, arena: Pick<ArenaSave, "decks">) => basesOf(GAME_OF[role], arena.decks).filter((id) => FACES[role][id]);
/** A sector of the map holds two cards: so an arena laid there counts for its two first, of the ages reached. */
export const mapCards = (role: Role, arena: Pick<ArenaSave, "decks">, age = Infinity) => cardsIn(role, arena).filter((c) => AGE_OF[c] <= age).slice(0, 2);
export interface Flows { takes: [Good, number][]; gives: [Good, number][]; science: number }
/** What an arena takes from « La Grande Carte » and gives it in that game, before any star: the numbers the game itself asks for. Undefined: it lacks its deck. */
export function flowsOf(game: LinkedGame, arena: Pick<ArenaSave, "decks">): Flows | undefined {
  const role = ROLES.find((r) => GAME_OF[r] === game)!, cards = mapCards(role, arena);
  if (!cards.length) return;
  const { flux, science } = fluxOf({ id: "", at: [1, 0], role, cards, seed: 0, stars: 0 }), all = Object.entries(flux) as [Good, number][];
  return { takes: all.filter(([, n]) => n < 0).map(([g, n]) => [g, -n]), gives: all.filter(([, n]) => n > 0), science };
}

/** What was built before the fences does not fit any more: it is kept under another name. */
export const WALLED = "|2";
export function playedIn(host: Pick<SideHost, "sector" | "arena">, role: Role): { sector: Sector; arena: ArenaSave; /** What its game is kept under. */ kept: string } {
  if (host.sector) {
    const { sector } = host;
    return { sector, arena: host.arena ?? arenaOf(sector), kept: `sector|${sector.id}|${sector.seed}|${sector.cards.join("+")}${WALLED}` };
  }
  const arena = host.arena ?? surpriseFor(GAME_OF[role], 1 + Math.floor(Math.random() * 1e6), DECK_IDS, "normal");
  const cards = cardsIn(role, arena);
  return { sector: { id: `arena-${arena.id}`, at: [1, 0], role, cards: cards.length ? cards : [...new Set(arena.decks)], seed: arena.seed, stars: 0 }, arena, kept: `${arena.id}|${arena.site ?? ""}|${arena.seed}${WALLED}` };
}
