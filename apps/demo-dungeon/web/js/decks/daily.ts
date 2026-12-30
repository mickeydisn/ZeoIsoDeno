/** The arenas one can play without building any: three each day, and one thrown whenever one likes. Pure: the same day and the same decks give the same. */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { DECK_IDS, DECKS } from "./decks.ts";
import { deal } from "./fill.ts";
import { nameFor } from "./hand.ts";
import { ACTIONS, type ArenaSave, type ArenaSize, type DeckId, sizeOfSave } from "./types.ts";

type Relief = ArenaSave["relief"];
const DAY: { name: string; size: ArenaSize; relief: Relief; decks: number }[] = [{ name: "L’arène du matin", size: "medium", relief: "flat", decks: 3 }, { name: "L’arène de midi", size: "large", relief: "rough", decks: 3 }, { name: "L’arène du soir", size: "large", relief: "steep", decks: 4 }];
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
/** So many decks, each of another game: those one has first, the others lent. */
export function decksFor(own: readonly DeckId[], many: number, rng: () => number): { decks: DeckId[]; lent: DeckId[] } {
  const has = (g: string) => own.filter((d) => DECKS[d].game === g), games = mixed(ACTIONS, rng).sort((a, b) => Number(!!has(b).length) - Number(!!has(a).length)).slice(0, many);
  const decks = games.map((g) => { const from = has(g).length ? has(g) : DECK_IDS.filter((d) => DECKS[d].game === g); return from[Math.floor(rng() * from.length)]; });
  return { decks, lent: decks.filter((d) => !own.includes(d)) };
}
export function thrownArena(name: string, id: string, seed: number, size: ArenaSize, many: number, own: readonly DeckId[], relief: Relief): ArenaSave {
  const rng = subRng(seed, "thrown arena"), { decks, lent } = decksFor(own, many, rng);
  // (all the pieces of their decks, the landmark too: it is to be seen what they give)
  const pieces = deal(decks, Object.fromEntries(decks.map((d) => [d, "gold"])), seed);
  return { v: 1, id: THROWN + id, name, seed, relief, decks, pieces, blocks: [], size, lent, shine: 0, complete: true, best: {}, made: 0 };
}
/** Those of a day (`AAAA-MM-JJ`). */
export function arenasOf(day: string, own: readonly DeckId[]): ArenaSave[] {
  const from = [...day].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261) % 1e6;
  return DAY.map(({ name, size, relief, decks }, i) => thrownArena(name, `${day}-${i}`, 1 + from + i * 7907, size, decks, own, relief));
}
/** A copy of one's own of a thrown arena, to be changed and kept. */
export function ownOf(a: ArenaSave, all: readonly Pick<ArenaSave, "name">[], made: number): ArenaSave {
  const { size: _, lent: __, ...rest } = a;
  return { ...rest, most: sizeOfSave(a), id: `${made.toString(36)}-${a.seed.toString(36)}`, name: nameFor(all), best: {}, made };
}
/** Another one each time it is asked for. */
export const surpriseOf = (seed: number, own: readonly DeckId[]): ArenaSave => thrownArena("Arène surprise", `once-${seed}`, seed, seed % 2 ? "medium" : "large", seed % 5 ? 3 : 4, own, RELIEFS[seed % 3]);
