/** Where one may play an arena: at the levels where each of its blocks was won, on its ground and at its size. Pure. */
import type { Level } from "../beasts/hero.ts";
import { EASIEST, LEVEL_IDS, type Way } from "../meta/badges.ts";
import type { Progress } from "../meta/progress.ts";
import { isThrown } from "./daily.ts";
import { DECKS } from "./decks.ts";
import { type ArenaSave, type DeckId, sizeOfSave } from "./types.ts";

const RANK = { shut: 0, bronze: 1, silver: 2, gold: 3 } as const;
/** What is played there at that level; of a thrown one, only the level counts. */
export const wayOf = (a: ArenaSave, level: Level): Way => isThrown(a) || a.thrown ? { ...EASIEST, level } : ({ level, relief: a.relief, size: sizeOfSave(a) });
/** The decks without the stars there that their blocks ask for, and how many these are. One that is thrown asks for a single star. */
export function lacksOf(a: ArenaSave, level: Level, progress: Pick<Progress, "tierOn">): { deck: DeckId; stars: number }[] {
  const way = wayOf(a, level), targets = a.blocks.length ? new Set(a.blocks.map((b) => b.target)) : new Set(a.pieces);
  return a.decks.map((deck) => ({ deck, stars: isThrown(a) || a.thrown ? 1 : Math.max(1, ...DECKS[deck].pieces.filter((p) => targets.has(p.target)).map((p) => RANK[p.tier])) })).filter(({ deck, stars }) => RANK[progress.tierOn(deck, way)] < stars);
}
/** The hardest level one may play it at; null: none yet. */
export const topOf = (a: ArenaSave, progress: Pick<Progress, "tierOn">): Level | null => LEVEL_IDS.findLast((l) => !lacksOf(a, l, progress).length) ?? null;
