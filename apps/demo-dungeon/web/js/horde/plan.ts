/** A night from the arena chosen in the menus, else a surprise one (decks/daily.ts): its decks by their age, one chapter each, the pieces its cards offer, who comes. Pure. */
import { DUNGEONS } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import type { DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { FOLK } from "../beasts/catalog.ts";
import { surpriseOf } from "../decks/daily.ts";
import { DECK_IDS, DECKS } from "../decks/decks.ts";
import type { ArenaSave, DeckId } from "../decks/types.ts";
import { carriedBy, type Item } from "../items/items.ts";
import { openedBy, opensOf } from "../items/links.ts";

/** What a block does in the night. */
export type PowerId = "tower" | "forge" | "chapel" | "fountain" | "clock" | "store" | "life";
export const POWERS: readonly PowerId[] = ["tower", "forge", "chapel", "fountain", "clock", "store", "life"];
/** Those that strike. */
export const ATTACKS: readonly PowerId[] = ["tower", "forge", "chapel", "fountain"];

export interface Offered {
  target: string;
  deck: DeckId;
  name: string;
  /** What it may do, the best first. */
  powers: PowerId[];
}
export interface Chapter {
  deck: DeckId;
  name: string;
  age: number;
  /** Whose monsters come: the dungeon nearest in age. */
  folk: DungeonId;
  /** The pieces it opens. */
  pieces: Offered[];
}
export interface Plan {
  seed: number;
  decks: DeckId[];
  /** How uneven its land is. */
  relief: ArenaSave["relief"];
  /** The ground of the world chosen in the menus. */
  site?: string;
  chapters: Chapter[];
  /** The landmarks of the decks: one of them stands in the middle (growing.ts chooses it). */
  hearts: { target: string; deck: DeckId; name: string }[];
}

/**
 * The powers of a piece: what the things it carries give (items/links.ts), those named first, then what their sort gives.
 * `decks`: those of the arena; a piece of two of them has the things of both.
 */
export function powersOf(decks: readonly DeckId[], target: string): PowerId[] {
  const things = decks.flatMap((d) => carriedBy(d, target)), opens = things.flatMap((t) => opensOf(t));
  const named = things.flatMap((t) => opens.filter((o) => o.game === "horde" && openedBy("horde", o.id).includes(t.name)).map((o) => o.id));
  return [...new Set([...named, ...opens.filter((o) => o.game === "horde").map((o) => o.id)])] as PowerId[];
}
/** The thing of a piece that gives that power. */
export function givenBy(decks: readonly DeckId[], target: string, power: PowerId): Item | undefined {
  const things = decks.flatMap((d) => carriedBy(d, target));
  return things.find((t) => openedBy("horde", power).includes(t.name)) ?? things.find((t) => opensOf(t).some((o) => o.game === "horde" && o.id === power));
}

/** The dungeon nearest in age, one that no earlier chapter had. */
function folkOf(age: number, had: readonly DungeonId[]): DungeonId {
  const ids = (Object.keys(FOLK) as DungeonId[]).filter((id) => !had.includes(id));
  return ids.reduce((a, b) => Math.abs(DUNGEONS[b].age - age) < Math.abs(DUNGEONS[a].age - age) ? b : a);
}

export function planOf(seed: number, arena?: ArenaSave): Plan {
  // (a world chosen in the menus has its own town: its seed holds, night after night)
  if (arena?.site) seed = arena.seed;
  const from = arena ?? surpriseOf(seed, DECK_IDS, "normal"), decks = [...new Set(from.decks)].sort((a, b) => DECKS[a].age - DECKS[b].age);
  const hearts = decks.map((deck) => ({ deck, ...DECKS[deck].pieces.find((p) => p.tier === "gold")! })), folks: DungeonId[] = [], had = new Set<string>();
  const chapters = decks.map((deck): Chapter => {
    const { name, age, pieces } = DECKS[deck], folk = folkOf(age, folks);
    folks.push(folk);
    const own = pieces.filter((p) => (!from.pieces.length || from.pieces.includes(p.target)) && !had.has(p.target));
    for (const p of own) had.add(p.target);
    return { deck, name, age, folk, pieces: own.map((p) => ({ target: p.target, deck, name: p.name, powers: powersOf(decks, p.target) })) };
  });
  return { seed, decks, relief: from.relief, site: from.site, chapters, hearts: hearts.map(({ deck, target, name }) => ({ deck, target, name })) };
}
