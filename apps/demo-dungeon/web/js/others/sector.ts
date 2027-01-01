/**
 * The sector a linked game plays, and its arena: that of « La Grande Carte », or the arena chosen on the page of the game,
 * whose decks are then the cards. Pure.
 */
import { basesOf, GAME_OF, surpriseFor } from "../decks/base.ts";
import { DECK_IDS } from "../decks/decks.ts";
import type { ArenaSave } from "../decks/types.ts";
import { arenaOf, FACES, type Role, type Sector } from "../linked/core.ts";
import type { SideHost } from "./types.ts";

/** What was built before the fences does not fit any more: it is kept under another name. */
export const WALLED = "|2";
export function playedIn(host: Pick<SideHost, "sector" | "arena">, role: Role): { sector: Sector; arena: ArenaSave; /** What its game is kept under. */ kept: string } {
  if (host.sector) {
    const { sector } = host;
    return { sector, arena: arenaOf(sector), kept: `sector|${sector.id}|${sector.seed}|${sector.cards.join("+")}${WALLED}` };
  }
  const arena = host.arena ?? surpriseFor(GAME_OF[role], 1 + Math.floor(Math.random() * 1e6), DECK_IDS, "normal");
  // (only the decks that game lives on: the dungeon says what a Rempart gathers)
  const cards = basesOf(GAME_OF[role], arena.decks).filter((id) => FACES[role][id]);
  return { sector: { id: `arena-${arena.id}`, at: [1, 0], role, cards: cards.length ? cards : [...new Set(arena.decks)], seed: arena.seed, stars: 0 }, arena, kept: `${arena.id}|${arena.site ?? ""}|${arena.seed}${WALLED}` };
}
