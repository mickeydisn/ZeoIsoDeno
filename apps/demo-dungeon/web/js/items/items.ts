/**
 * What ties the five games, the decks and the arenas: each building of a deck carries one thing (or more) of its place, a
 * line of the « Documentation » (weapon, monster, bonus, rule…). To win the deck is to win its things; to build the building
 * is to have them in the arena. Pure: the same deck always gives the same.
 */
import { DECKS } from "../decks/decks.ts";
import type { ArenaSave, DeckId, DeckPiece, DeckTier, EffectId, Role } from "../decks/types.ts";
import { type Entry, entriesOf, keyOf, type KindId } from "../docs/book.ts";

export interface Item extends Entry { key: string }
/** One thing and the building that carries it. */
export interface Carried { item: Item; deck: DeckId; target: string; building: string; /** The tier that wins the building. */ tier: Exclude<DeckTier, "shut"> }

/** The buildings a kind of thing likes, by what they are for and what they do; the first weighs most. */
const LIKES: Record<KindId, readonly (Role | EffectId)[]> = {
  boss: ["landmark"], rule: ["work", "lair", "post", "burn"], foe: ["lair", "post", "guard", "spawn", "hides"], seal: ["lair", "burn", "spawn"], danger: ["burn", "spark"],
  weapon: ["home", "burn", "spawn"], ward: ["heals", "decor"], bonus: ["heals", "water", "decor", "helps", "store"], tool: ["landmark", "post", "store", "decor"], loot: ["store", "keeps", "loot"],
};
/** Who chooses first. */
const TURN: readonly KindId[] = ["boss", "tool", "loot", "ward", "bonus", "danger", "weapon", "foe", "seal", "rule"];

/** All the things of a place, once each, its own rule first. */
export const itemsOf = (deck: DeckId): Item[] => {
  const all = new Map<string, Item>();
  for (const e of entriesOf(DECKS[deck].game, deck)) if (!all.has(keyOf(e))) all.set(keyOf(e), { ...e, key: keyOf(e) });
  return [...all.values()].sort((a, b) => Number(b.kind === "rule") - Number(a.kind === "rule"));
};

function share(deck: DeckId): Map<string, Item[]> {
  const { pieces } = DECKS[deck], items = itemsOf(deck), out = new Map<string, Item[]>(pieces.map((p) => [p.target, []]));
  const fit = (p: DeckPiece, { kind }: Item) => {
    const likes = LIKES[kind], at = likes.findIndex((l) => p.roles.includes(l as Role) || p.does.some((e) => e.id === l));
    return at < 0 ? 0 : likes.length - at;
  };
  const give = (item: Item) => {
    const many = (p: DeckPiece) => out.get(p.target)!.length;
    // (the least laden first, then the one that suits)
    out.get(pieces.toSorted((a, b) => many(a) - many(b) || fit(b, item) - fit(a, item))[0].target)!.push(item);
  };
  // (the rule of the place is with the building that is always dealt: an arena of that deck always has it)
  const [own, ...rest] = items, first = pieces.find((p) => DECKS[deck].needs.includes(p.target)) ?? pieces[0];
  if (own) out.get(first.target)!.push(own);
  for (const item of rest.toSorted((a, b) => TURN.indexOf(a.kind) - TURN.indexOf(b.kind))) give(item);
  // (more buildings than things: two carry the same)
  for (const p of pieces) if (!out.get(p.target)!.length) out.get(p.target)!.push(items.reduce((a, b) => fit(p, b) > fit(p, a) ? b : a));
  return out;
}
const SHARED = new Map<DeckId, Map<string, Item[]>>();
/** What a building of a deck carries: one thing at least. */
export function carriedBy(deck: DeckId, target: string): Item[] {
  if (!SHARED.has(deck)) SHARED.set(deck, share(deck));
  return SHARED.get(deck)!.get(target) ?? [];
}
/** All a deck wins, building by building. */
export const carriedOf = (deck: DeckId): Carried[] => DECKS[deck].pieces.flatMap((p) => carriedBy(deck, p.target).map((item) => ({ item, deck, target: p.target, building: p.name, tier: p.tier })));
/** What is in an arena: of the buildings that stand, or that were dealt while it is not grown. A building of two of its decks gives the things of both. */
export function itemsIn(a: Pick<ArenaSave, "decks" | "pieces" | "blocks">): Carried[] {
  const there = new Set(a.blocks.length ? a.blocks.map((b) => b.target) : a.pieces);
  return [...new Set(a.decks)].flatMap(carriedOf).filter((c) => !there.size || there.has(c.target));
}
/** Every building that carries a thing, over all the decks. */
export const carriersOf = (key: string): Carried[] => (Object.keys(DECKS) as DeckId[]).flatMap(carriedOf).filter((c) => c.item.key === key);
