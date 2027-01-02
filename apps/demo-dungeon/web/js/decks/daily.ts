/** The arena one can play without building any: thrown whenever one likes, at the level one chose and only with decks won there. Pure: the same seed and decks give the same. */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import type { Track } from "../meta/progress.ts";
import { DECKS } from "./decks.ts";
import { deal } from "./fill.ts";
import { nameFor } from "./hand.ts";
import { type ActionId, ACTIONS, type ArenaSave, type ArenaSize, type DeckId, sizeOfSave } from "./types.ts";

type Relief = ArenaSave["relief"];
/** Fewer games than that make no arena. */
export const FEW = 3;
const RELIEFS: Relief[] = ["rough", "steep"];
/** What sorts the ids of the thrown arenas from those one built. */
const THROWN = "day-";
export const isThrown = (a: Pick<ArenaSave, "id">): boolean => a.id.startsWith(THROWN);

function mixed<T>(list: readonly T[], rng: () => number): T[] {
  return list.map((t) => ({ t, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.t);
}
const has = (own: readonly DeckId[], g: string) => own.filter((d) => DECKS[d].game === g);
/** The games these decks are of. */
export const gamesOf = (own: readonly DeckId[]): ActionId[] => ACTIONS.filter((g) => has(own, g).length);
/** Whether an arena can be thrown from them: at least FEW decks, of any games. */
export const enough = (own: readonly DeckId[]): boolean => own.length >= FEW;
/** Most decks in one arena. */
const MOST_DECKS = 4;
/** So many of one's decks, each of another game; fewer if one has not so many games. With `picked`, those are all in, in that order, a deck may be there twice (owned, at most MOST_DECKS), and the rest is drawn at random to make FEW, the games not yet there first. */
export function decksFor(own: readonly DeckId[], many: number, rng: () => number, picked: readonly DeckId[] = []): DeckId[] {
  const chosen = picked.filter((d) => own.includes(d)).slice(0, MOST_DECKS);
  if (!chosen.length) return mixed(ACTIONS, rng).filter((g) => has(own, g).length).slice(0, many).map((g) => has(own, g)[Math.floor(rng() * has(own, g).length)]);
  const games = new Set(chosen.map((d) => DECKS[d].game)), rest = mixed(own.filter((d) => !chosen.includes(d)), rng);
  while (chosen.length < FEW && rest.length) {
    const at = rest.findIndex((d) => !games.has(DECKS[d].game)), [d] = rest.splice(at >= 0 ? at : 0, 1);
    chosen.push(d), games.add(DECKS[d].game);
  }
  return chosen;
}
/** An arena thrown from the decks; `picked` are in it first. */
export function thrownArena(name: string, id: string, seed: number, size: ArenaSize, many: number, own: readonly DeckId[], relief: Relief, track: Track, picked: readonly DeckId[] = []): ArenaSave {
  const rng = subRng(seed, "thrown arena"), decks = decksFor(own, many, rng, picked);
  // (half the pieces of each deck, by the seed: a surprise is shorter and varies with each one; its needs stay)
  const pieces = deal(decks, Object.fromEntries(decks.map((d) => [d, "gold"])), seed, true);
  return { v: 1, id: THROWN + id, name, seed, relief, decks, pieces, blocks: [], size, ...(track === "3d" ? { level: "normal" as const, third: true as const } : { level: track }), shine: 0, complete: true, best: {}, made: 0 };
}
/** A copy of one's own of a thrown arena, to be changed and kept. */
export function ownOf(a: ArenaSave, all: readonly Pick<ArenaSave, "name">[], made: number): ArenaSave {
  const { size: _, level: __, thrown: ___, third: ____, ...rest } = a;
  return { ...rest, most: sizeOfSave(a), id: `${made.toString(36)}-${a.seed.toString(36)}`, name: nameFor(all), best: {}, made };
}
/** Another one each time it is asked for; `picked`: the decks the player chose for it (see decksFor). */
export const surpriseOf = (seed: number, own: readonly DeckId[], level: Track, picked: DeckId[] = []): ArenaSave => thrownArena("Arène surprise", `once-${seed}`, seed, seed % 2 ? "medium" : "large", seed % 5 ? 3 : 4, own, RELIEFS[Math.floor(seed / 2) % 2], level, picked);
