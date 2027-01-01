/**
 * The deck a linked game cannot do without: a dungeon for « Le Rempart », a fire or a feast for « Les Foyers », deliveries or
 * a mission for « La Fonderie ». That deck says what comes in and goes out, and its place lends its ground. Pure.
 */
import { FEAST_PLACES, type FeastId } from "../feast/places.ts";
import { FIRE_QUARTERS, type QuarterId } from "../fire/quarters.ts";
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import type { Track } from "../meta/progress.ts";
import { surpriseOf } from "./daily.ts";
import { DECK_IDS, DECKS } from "./decks.ts";
import { type Floor, FLOOR_OF_WORKS, floorOfDungeon } from "./floors.ts";
import type { ActionId, ArenaSave, DeckId } from "./types.ts";

export type LinkedGame = "rempart" | "foundry" | "foyers";
/** The games whose decks will do, the best first. */
export const BASED: Record<LinkedGame, readonly ActionId[]> = { rempart: ["dungeon"], foyers: ["fire", "feast"], foundry: ["haul", "mission"] };
/** What is said where none of them is there. */
export const LACKS: Record<LinkedGame, string> = {
  rempart: "Il faut un deck Donjon", foyers: "Il faut un deck Panique incendie ou Grande fête", foundry: "Il faut un deck Livraison chrono ou Mission",
};
/** The same in a word, on a slot that is still empty. */
export const SLOT: Record<LinkedGame, string> = { rempart: "Un donjon", foyers: "Un incendie", foundry: "Une livraison" };
/** The game of each role of « La Grande Carte ». */
export const GAME_OF = { rempart: "rempart", fonderie: "foundry", foyers: "foyers" } as const;
export const isLinked = (g: string | null | undefined): g is LinkedGame => !!g && Object.hasOwn(BASED, g);

/** The decks of these that the game lives on, the best first; the first one lends its ground. */
export const basesOf = (game: LinkedGame, decks: readonly DeckId[]): DeckId[] => BASED[game].flatMap((g) => [...new Set(decks)].filter((d) => DECKS[d].game === g));
export const fits = (game: LinkedGame, decks: readonly DeckId[]): boolean => basesOf(game, decks).length > 0;

/** A surprise for that game: one deck it lives on is always in, drawn by the seed if none was picked. */
export function surpriseFor(game: LinkedGame, seed: number, own: readonly DeckId[], level: Track, picked: DeckId[] = []): ArenaSave {
  if (fits(game, picked)) return surpriseOf(seed, own, level, picked);
  const first = BASED[game].map((g) => own.filter((d) => DECKS[d].game === g)).find((all) => all.length);
  return surpriseOf(seed, own, level, first ? [first[Math.floor(subRng(seed, `base ${game}`)() * first.length)], ...picked] : picked);
}

/** The arena of a sector: its cards, and the deck the game lives on, of their age, if none of them is one. */
export function arenaFor(game: LinkedGame, seed: number, cards: readonly DeckId[]): ArenaSave {
  const age = Math.max(...cards.map((c) => DECKS[c].age)), of = BASED[game][0];
  const all = fits(game, cards) ? [...cards] : [...DECK_IDS.filter((d) => DECKS[d].game === of && DECKS[d].age === age).slice(0, 1), ...cards];
  return surpriseOf(seed, all, "normal", all);
}

export interface Ground { site: string; floor?: Floor; /** Whose fence is laid round it. */ deck: DeckId }
/** The ground the game is played on: that of the place of its deck. Undefined: no such deck. */
export function groundFor(game: LinkedGame, decks: readonly DeckId[]): Ground | undefined {
  const [deck] = basesOf(game, decks);
  if (!deck) return;
  switch (DECKS[deck].game) {
    case "dungeon": return { site: deck, floor: floorOfDungeon(deck), deck };
    case "fire": return { site: FIRE_QUARTERS[deck as QuarterId].ground, deck };
    case "feast": return { site: FEAST_PLACES[deck as FeastId].ground, deck };
    // (the yards of the deliveries: the same ground there and in the foundry)
    default: return { site: FLOOR_OF_WORKS.site, floor: FLOOR_OF_WORKS, deck };
  }
}
