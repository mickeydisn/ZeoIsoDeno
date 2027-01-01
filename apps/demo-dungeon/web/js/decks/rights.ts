/** Where one may play an arena: everywhere, once its decks have the stars its blocks ask for. Pure. */
import type { Progress } from "../meta/progress.ts";
import { isThrown } from "./daily.ts";
import { DECKS } from "./decks.ts";
import type { ArenaSave, DeckId } from "./types.ts";

const RANK = { shut: 0, bronze: 1, silver: 2, gold: 3 } as const;
/** The decks without the stars their blocks ask for, and how many these are. One that is thrown asks for a single star. */
export function lacksOf(a: ArenaSave, progress: Pick<Progress, "tierOf">): { deck: DeckId; stars: number }[] {
  const targets = a.blocks.length ? new Set(a.blocks.map((b) => b.target)) : new Set(a.pieces);
  return a.decks.map((deck) => ({ deck, stars: isThrown(a) || a.thrown ? 1 : Math.max(1, ...DECKS[deck].pieces.filter((p) => targets.has(p.target)).map((p) => RANK[p.tier])) })).filter(({ deck, stars }) => RANK[progress.tierOf(deck)] < stars);
}
