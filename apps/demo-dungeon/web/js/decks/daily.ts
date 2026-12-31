/** The arenas one can play without building any: three each day, and one thrown whenever one likes, at the level one chose and only with decks won there. Pure: the same day and the same decks give the same. */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import type { Level } from "../beasts/hero.ts";
import { DECKS } from "./decks.ts";
import { deal } from "./fill.ts";
import { nameFor } from "./hand.ts";
import { type ActionId, ACTIONS, type ArenaSave, type ArenaSize, type DeckId, sizeOfSave } from "./types.ts";

type Relief = ArenaSave["relief"];
const DAY: { name: string; size: ArenaSize; relief: Relief; decks: number }[] = [{ name: "L’arène du matin", size: "medium", relief: "flat", decks: 3 }, { name: "L’arène de midi", size: "large", relief: "rough", decks: 3 }, { name: "L’arène du soir", size: "large", relief: "steep", decks: 4 }];
/** Fewer games than that make no arena. */
export const FEW = 3;
const RELIEFS: Relief[] = ["flat", "rough", "steep"];
/** What sorts the ids of the thrown arenas from those one built. */
const THROWN = "day-";
const ONCE = `${THROWN}once-`;
/** One of those of a day, not a surprise. */
export const isOfDay = (a: Pick<ArenaSave, "id">): boolean => isThrown(a) && !a.id.startsWith(ONCE);
export const isThrown = (a: Pick<ArenaSave, "id">): boolean => a.id.startsWith(THROWN);

function mixed<T>(list: readonly T[], rng: () => number): T[] {
  return list.map((t) => ({ t, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.t);
}
const has = (own: readonly DeckId[], g: string) => own.filter((d) => DECKS[d].game === g);
/** The games these decks are of. */
export const gamesOf = (own: readonly DeckId[]): ActionId[] => ACTIONS.filter((g) => has(own, g).length);
/** Whether an arena can be thrown from them. */
export const enough = (own: readonly DeckId[]): boolean => gamesOf(own).length >= FEW;
/** So many of one's decks, each of another game; fewer if one has not so many games. */
export function decksFor(own: readonly DeckId[], many: number, rng: () => number): DeckId[] {
  return mixed(ACTIONS, rng).filter((g) => has(own, g).length).slice(0, many).map((g) => has(own, g)[Math.floor(rng() * has(own, g).length)]);
}
export function thrownArena(name: string, id: string, seed: number, size: ArenaSize, many: number, own: readonly DeckId[], relief: Relief, level: Level): ArenaSave {
  const rng = subRng(seed, "thrown arena"), decks = decksFor(own, many, rng);
  // (all the pieces of their decks, the landmark too: it is to be seen what they give)
  const pieces = deal(decks, Object.fromEntries(decks.map((d) => [d, "gold"])), seed);
  return { v: 1, id: THROWN + id, name, seed, relief, decks, pieces, blocks: [], size, level, shine: 0, complete: true, best: {}, made: 0 };
}
/** Those of a day (`AAAA-MM-JJ`) at a level, from the decks won there; none, if these are too few. */
export function arenasOf(day: string, own: readonly DeckId[], level: Level): ArenaSave[] {
  if (!enough(own)) return [];
  const from = [...day].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261) % 1e6;
  return DAY.map(({ name, size, relief, decks }, i) => thrownArena(name, `${day}-${level}-${i}`, 1 + from + i * 7907, size, decks, own, relief, level));
}
/** A copy of one's own of a thrown arena, to be changed and kept. */
export function ownOf(a: ArenaSave, all: readonly Pick<ArenaSave, "name">[], made: number): ArenaSave {
  const { size: _, level: __, ...rest } = a;
  return { ...rest, most: sizeOfSave(a), id: `${made.toString(36)}-${a.seed.toString(36)}`, name: nameFor(all), best: {}, made };
}
/** Another one each time it is asked for. */
export const surpriseOf = (seed: number, own: readonly DeckId[], level: Level): ArenaSave => thrownArena("Arène surprise", `once-${seed}`, seed, seed % 2 ? "medium" : "large", seed % 5 ? 3 : 4, own, RELIEFS[seed % 3], level);
