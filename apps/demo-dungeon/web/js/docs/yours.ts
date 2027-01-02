/**
 * The « Documentation » and one's own arenas: where one can play with a thing (which arena, which game), and the decks that
 * would give it. Winning a deck (its place) is one thing, playing with a thing (an arena) another. Pure.
 */
import { DECKS } from "../decks/decks.ts";
import type { ArenaSave, DeckId, DeckTier } from "../decks/types.ts";
import { type Carried, itemsIn } from "../items/items.ts";
import { CITY_BASE, openIn, opensOf } from "../items/links.ts";
import { decksWith, inArena, neverInArena, type Thing, thingOf } from "./album.ts";

/** The games of an arena where the decks decide what is there (« La Fonderie » does not). */
export const PLAYS = ["arena", "city", "horde"] as const;
export type Play = typeof PLAYS[number];
type Standing = Pick<ArenaSave, "decks" | "pieces" | "blocks">;

/**
 * In « La Grande Arène » several decks of one game share its one night, set by the first of them (grand/ground.ts): the
 * others do not bring their rule, boss, monsters, seals, ward of a dungeon, tool or loot of a mission.
 */
function firstOnly({ item: { kind }, deck }: Carried): boolean {
  const { game } = DECKS[deck];
  return kind === "rule" || kind === "boss" || kind === "foe" || kind === "seal" || (kind === "ward" && game === "dungeon") || ((kind === "tool" || kind === "loot") && game === "mission");
}
function inGrand(thing: Thing, there: readonly Carried[], decks: readonly DeckId[]): boolean {
  if (neverInArena(thing)) return false;
  return there.some((c) => c.item.key === thing.key && (!firstOnly(c) || decks.find((d) => DECKS[d].game === DECKS[c.deck].game) === c.deck));
}
let powers: Record<"city" | "horde", Map<string, string[]>> | undefined;
/** The ids a thing has as a power of its own in a game (« Forge » in « Jusqu’à l’aube »); none: it is not one. */
function powerIds(game: "city" | "horde", key: string): string[] {
  powers ??= { city: new Map(), horde: new Map() };
  if (!powers[game].size) for (const o of inArena(game)) powers[game].set(o.thing.key, [...powers[game].get(o.thing.key) ?? [], o.id!]);
  return powers[game].get(key) ?? [];
}
/** The games where a power is there whatever was built. */
export const alwaysIn = (key: string): Play[] => powerIds("city", key).some((id) => (CITY_BASE as string[]).includes(id)) ? ["city"] : [];
/** The games of an arena where one really has a thing: itself, a variant, or a power it opens. */
export function gamesWith(key: string, arena: Standing): Play[] {
  const thing = thingOf(key), there = itemsIn(arena), carried = there.some((c) => c.item.key === key), always = alwaysIn(key);
  return PLAYS.filter((game) => {
    if (game === "arena") return inGrand(thing, there, arena.decks);
    if (always.includes(game)) return true;
    const own = powerIds(game, key);
    if (own.length) {
      const open = openIn(game, arena);
      if (own.some((id) => open.has(id))) return true;
    }
    return carried && opensOf(thing).some((l) => l.game === game);
  });
}
export interface Found<A> { arena: A; games: Play[] }
/** One's finished arenas that have it, each with the games where it is there. */
export const arenasWith = <A extends Standing & { complete: boolean }>(key: string, arenas: readonly A[]): Found<A>[] =>
  arenas.filter((a) => a.complete).map((arena) => ({ arena, games: gamesWith(key, arena) })).filter((f) => f.games.length);

export interface Giver { deck: DeckId; buildings: string[]; tier: Exclude<DeckTier, "shut"> }
const RANK = { bronze: 1, silver: 2, gold: 3 };
/** The decks that would put it in an arena: a building carries it, or what opens it. The easiest first. */
export function decksFor(key: string): Giver[] {
  const openers = (["city", "horde"] as const).flatMap((game) => inArena(game).filter((o) => o.thing.key === key && o.link !== "own").flatMap((o) => o.from.map((f) => f.key)));
  const out = new Map<DeckId, Giver>();
  // (its own buildings first: those of what opens it only add decks it has not)
  for (const [i, k] of [key, ...new Set(openers)].entries()) {
    for (const g of decksWith(k)) {
      const had = out.get(g.deck);
      if (!had) out.set(g.deck, g);
      else if (i && RANK[g.tier] < RANK[had.tier] && !decksWith(key).some((d) => d.deck === g.deck)) out.set(g.deck, g);
    }
  }
  return [...out.values()].sort((a, b) => RANK[a.tier] - RANK[b.tier] || DECKS[a.deck].age - DECKS[b.deck].age);
}
