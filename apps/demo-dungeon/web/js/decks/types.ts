/** The shapes shared by the decks, « Ma belle arène » and « La Grande Arène » (ARENAS.md). Pure types. */
import type { DungeonRelief } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import type { GameId, PlaceId } from "../meta/places.ts";

/** The five games one moves in, that win decks and are mixed in the last one. */
export type ActionId = Extract<GameId, "dungeon" | "mission" | "fire" | "haul" | "feast">;
export const ACTIONS: readonly ActionId[] = ["dungeon", "mission", "fire", "haul", "feast"];
/** A deck goes by the place that wins it. */
export type DeckId = PlaceId;
export type DeckTier = "shut" | "bronze" | "silver" | "gold";

/** Blocks that are no building: a street, and a street with its square. */
export const WAYS: readonly string[] = ["way", "plaza"];
/** How large an arena is, by its blocks (streets are none): from so many on; and never more than the last. */
export type ArenaSize = "small" | "medium" | "large";
export const SIZES_AT: Record<ArenaSize, number> = { small: 8, medium: 20, large: 32 };
export const BLOCKS_MOST = 48;
/** The most blocks of an arena of that size. */
export const mostOf = (size: ArenaSize = "large"): number => size === "small" ? SIZES_AT.medium - 1 : size === "medium" ? SIZES_AT.large - 1 : BLOCKS_MOST;
export const sizeOf = (blocks: number): ArenaSize => blocks >= SIZES_AT.large ? "large" : blocks >= SIZES_AT.medium ? "medium" : "small";

/** What a block is for, once one plays in the arena. */
export type Role = "lair" | "post" | "burn" | "work" | "store" | "home" | "decor" | "landmark";
/** What a block brings to « La Grande Arène », at its place (ARENAS.md, part 3), and how much of it. */
export type EffectId = "guests" | "hides" | "spark" | "water" | "heals" | "makes" | "keeps" | "loot" | "guard" | "spawn" | "boss" | "helps";
export interface Effect {
  id: EffectId;
  /** Guests, monsters, guards, things; of a spark: how likely, 1 to 3. */
  n: number;
  /** Of `makes`: the recipe of the rules; of `helps`: "speed", "strength", "water" or "time"; of `spawn`: the role of the monster if it is always the same. */
  what?: string;
}
export interface DeckPiece {
  /** What the engine grows (a kind of its quarter). */
  target: string;
  name: string;
  /** All it is good for, the first one shown on its card. */
  roles: readonly Role[];
  /** What it does in the last game. */
  does: readonly Effect[];
  /** From which tier on it is dealt. */
  tier: Exclude<DeckTier, "shut">;
}
export interface Deck {
  id: DeckId;
  game: ActionId;
  age: number;
  name: string;
  /** Its mechanic, in a few words, and what it changes. */
  twist: string;
  says: string;
  /** The quarter its pieces are drawn from (grow/quarters). */
  from: string;
  pieces: readonly DeckPiece[];
  /** The targets always dealt with it. */
  needs: readonly string[];
}

/** One block, in the order it was built; `at`: the tile asked for, from the middle (null: where it fits best). */
export interface ArenaBlock { target: string; at: [number, number] | null }
/** An arena as it is kept: enough to grow it again, the same. */
export interface ArenaSave {
  v: 1;
  id: string;
  name: string;
  seed: number;
  relief: DungeonRelief;
  /** The ground it is laid on (a ground set id, libs/engine/game/land/groundSets.ts); missing: that of its age. Set by the world one plays (meta/worlds.ts). */
  site?: string;
  decks: DeckId[];
  /** The kinds dealt, 18 at most. */
  pieces: string[];
  blocks: ArenaBlock[];
  /** To be thrown whole when it is first opened, of this size; its blocks are not known yet. */
  size?: ArenaSize;
  /** The size it may grow to, chosen before it is built; missing: the largest. */
  most?: ArenaSize;
  /** Of a thrown one: the level it is played at; its decks were won there, or at a harder one. */
  level?: "easy" | "normal" | "hard";
  /** Of a thrown one: it is played in 3D (then `level` is normal). */
  third?: true;
  /** 0 to 100. */
  shine: number;
  complete: boolean;
  /** The best score of each level in « La Grande Arène ». */
  best: Partial<Record<"easy" | "normal" | "hard" | "3d", number>>;
  /** Runs won and lost, and the difficulties it was won at: its badges. */
  wins?: number;
  losses?: number;
  medals?: ("easy" | "normal" | "hard" | "3d")[];
  /** A surprise that was kept as it was: it asks for one star, as a thrown one. */
  thrown?: true;
  /** A small photograph, as an address. */
  photo?: string;
  made: number;
}
/** What the arena tells of a block that stands (houses, decor, things, posts: all that does something), by the cells of its grid. */
export interface ArenaHouse { target: string; deck: DeckId | null; roles: readonly Role[]; /** Of all its units together. */ does: readonly Effect[]; cells: number[]; top: number }
/** What « La Grande Arène » needs besides the grid (`Packed.arena`). */
export interface ArenaGround {
  decks: DeckId[];
  shine: number;
  /** How many were built, streets apart. */
  blocks: number;
  houses: ArenaHouse[];
  /** The streets, the dry grass and plants, by cell. */
  ways: number[];
  grass: number[];
  /** A surprise: its goals and its night are halved (grand/limits.ts, contest.ts). */
  thrown?: true;
  /** Outside, in the middle of the way out. */
  out: { x: number; y: number };
  /** Of a linked game: the cells within its fence; its doors, the two cells just inside each: what comes in, what goes out, then those of the monsters. */
  yard?: number[];
  doors?: number[][];
  /** What there is to look at, as it is framed to be looked at. */
  frame: { x: number; y: number; wide: number; deep: number; tall: number };
}
/** Its size, by what stands. */
export const sizeOfSave = (a: Pick<ArenaSave, "blocks" | "size">): ArenaSize => a.blocks.length ? sizeOf(a.blocks.filter((b) => !WAYS.includes(b.target)).length) : a.size ?? "small";
