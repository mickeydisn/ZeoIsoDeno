/** Where one may play an arena: at the levels where each of its blocks was won, on its ground and at its size. Pure. */
import type { Level } from "../beasts/hero.ts";
import { EASIEST, LEVEL_IDS, type Way } from "../meta/badges.ts";
import type { Progress, Track } from "../meta/progress.ts";
import { isThrown } from "./daily.ts";
import { DECKS } from "./decks.ts";
import { type ArenaSave, type DeckId, sizeOfSave } from "./types.ts";

const RANK = { shut: 0, bronze: 1, silver: 2, gold: 3 } as const;
/** What is played there at that level; of a thrown one, only the level counts. */
export const wayOf = (a: ArenaSave, track: Track): Way => {
  const level: Level = track === "3d" ? "normal" : track;
  return isThrown(a) || a.thrown ? { ...EASIEST, level } : ({ level, relief: a.relief, size: sizeOfSave(a) });
};
/** The decks without the stars there that their blocks ask for, and how many these are. One that is thrown asks for a single star. */
export function lacksOf(a: ArenaSave, track: Track, progress: Pick<Progress, "tierOn" | "wonIn" | "all">): { deck: DeckId; stars: number }[] {
  // (3D has no stars of its own: each deck's place is to be won in 3D)
  if (track === "3d") return progress.all ? [] : a.decks.filter((deck) => !progress.wonIn(deck, "3d")).map((deck) => ({ deck, stars: 1 }));
  const way = wayOf(a, track), targets = a.blocks.length ? new Set(a.blocks.map((b) => b.target)) : new Set(a.pieces);
  return a.decks.map((deck) => ({ deck, stars: isThrown(a) || a.thrown ? 1 : Math.max(1, ...DECKS[deck].pieces.filter((p) => targets.has(p.target)).map((p) => RANK[p.tier])) })).filter(({ deck, stars }) => RANK[progress.tierOn(deck, way)] < stars);
}
/** The hardest level one may play it at; null: none yet. */
export const topOf = (a: ArenaSave, progress: Pick<Progress, "tierOn" | "wonIn" | "all">): Level | null => LEVEL_IDS.findLast((l) => !lacksOf(a, l, progress).length) ?? null;
