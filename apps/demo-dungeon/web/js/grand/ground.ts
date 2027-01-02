/**
 * The blocks of an arena of « Ma belle arène » (ARENAS.md 3), and what each class of the games asks for, made from them.
 * A game runs only if a deck of it is in the arena, with the twist of that deck. Pure.
 */
import { OUTPOSTS, type OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { type DungeonId, DUNGEONS } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import type { Fought } from "../beasts/arena.ts";
import { FOLK } from "../beasts/catalog.ts";
import { FAR, fieldTo, middle, tileAt } from "../beasts/field.ts";
import { DECKS } from "../decks/decks.ts";
import type { ActionId, ArenaHouse, DeckId, Effect, EffectId } from "../decks/types.ts";
import { doorstep, topsOf } from "../doorstep.ts";
import { FEAST_IDS, FEAST_PLACES, type FeastId, type FeastPlace } from "../feast/places.ts";
import { type Carried, itemsIn } from "../items/items.ts";
import { FIRE_QUARTERS, type FireQuarter, QUARTER_IDS, type QuarterId, type Stuff } from "../fire/quarters.ts";
import { HAUL_IDS, HAUL_PLACES, type HaulId, type HaulPlace } from "../haul/places.ts";
import type { Packed } from "../pack.ts";
import { POSTS } from "../stealth/guards.ts";
import type { Kept } from "../stealth/watch.ts";
import { byDecks, halfOf, type Limits, limitsOf } from "./limits.ts";

export interface Spot { x: number; y: number }
/** A block that stands and can be reached: its lot in the fire (its number), where one stands before it, its middle, whether it is a house. */
export interface Block extends ArenaHouse { lot: number; name: string; door: Spot; mid: Spot; house: boolean }
export interface Grand {
  made: Packed;
  /** The deck of each game that runs. */
  decks: Partial<Record<ActionId, DeckId>>;
  /** How many decks of each game the arena holds: that game has that share of work per deck. */
  copies: Partial<Record<ActionId, number>>;
  blocks: Block[];
  /** What the buildings that stand carry (items/items.ts), each with its block. */
  things: (Carried & { block: Block })[];
  shine: number;
  /** The mean age of its decks. */
  age: number;
  /** How much of each thing there is, by its size, each game's share times its decks; halved for a surprise. */
  limits: Limits;
  /** A surprise (thrown): its goals and its night are halved. */
  thrown: boolean;
  /** Open tiles one reaches from the gate. */
  inside: ReadonlySet<number>;
  fire: { made: Packed; conf: FireQuarter };
  haul: { place: HaulPlace; id: HaulId };
  feast: { made: Packed; place: FeastPlace };
  mission: { kept: Kept; people: OutpostPeople };
  dungeon: { fought: Fought; id: DungeonId };
}

/** What stands of the decks: of the buildings one reaches. */
function thingsOf(decks: readonly DeckId[], blocks: readonly Block[]): Grand["things"] {
  const own = blocks.filter((b) => b.deck);
  return !own.length ? [] : itemsIn({ decks: [...decks], pieces: own.map((b) => b.target), blocks: [] }).map((c) => ({ ...c, block: own.find((b) => b.target === c.target)! }));
}
/** Whether a thing of that name stands there. */
export const stands = (g: Pick<Grand, "things">, name: string): boolean => g.things.some((t) => t.item.name === name);
/** The effect of that kind a block has, if it has it. */
export const effect = (b: Pick<Block, "does">, id: EffectId): Effect | undefined => b.does.find((e) => e.id === id);

export function groundOf(made: Packed): Grand {
  const { arena, grid, start } = made;
  if (!arena) throw new Error("no arena there");
  const thrown = !!arena.thrown;
  const decks: Partial<Record<ActionId, DeckId>> = {};
  // (a game may have several decks in the arena: the first gives its place, the blocks of all of them are in it)
  const copies: Partial<Record<ActionId, number>> = {};
  for (const d of arena.decks) decks[DECKS[d].game] ??= d, copies[DECKS[d].game] = (copies[DECKS[d].game] ?? 0) + 1;
  const fires = arena.decks.filter((d) => DECKS[d].game === "fire");
  const age = Math.round(arena.decks.reduce((n, d) => n + DECKS[d].age, 0) / Math.max(1, arena.decks.length));
  const nearest = <T>(all: readonly T[], of: (t: T) => number): T => all.reduce((a, b) => Math.abs(of(b) - age) < Math.abs(of(a) - age) ? b : a);

  const field = fieldTo(grid, start.x, start.y), tops = topsOf(grid, arena.houses), streets = new Set(arena.ways), taken: Spot[] = [];
  const blocks: Block[] = [];
  for (const h of arena.houses) {
    const door = doorstep(grid, h.cells, field, tops, streets, taken);
    if (!door || field[tileAt(grid, door.x, door.y)] >= FAR) continue;
    const mid = h.cells.map((c) => middle(grid, c));
    taken.push(door);
    // (a court is flat ground, no house)
    blocks.push({ ...h, lot: blocks.length, door, house: h.cells.length > 3 && h.top > 0.5, name: (h.deck && DECKS[h.deck].pieces.find((p) => p.target === h.target)?.name) || "la cour", mid: { x: mid.reduce((s, p) => s + p.x, 0) / mid.length, y: mid.reduce((s, p) => s + p.y, 0) / mid.length } });
  }
  const inside = new Set<number>();
  field.forEach((c, i) => c < FAR && !grid.solid[i] && inside.add(i));

  // the fire: each block burns as its kind does in the deck, the others as wood; a court does not
  const fireId = (decks.fire ?? nearest(QUARTER_IDS, (id) => FIRE_QUARTERS[id].age)) as QuarterId, conf = FIRE_QUARTERS[fireId];
  const stuff = (b: Block): Stuff => !!b.deck && fires.includes(b.deck) && b.target in conf.stuff ? conf.stuff[b.target] ?? "stone" : "wood";
  const fire = {
    id: fireId,
    lots: blocks.map((b) => ({ house: b.house, small: b.cells.length < 8, cells: b.top > 0.5 ? b.cells.map((at) => ({ at, stuff: stuff(b), unit: 0, top: b.top })) : [] })),
    grass: conf.dry && decks.fire ? arena.grass.map((at) => ({ at, stuff: "grass" as Stuff })) : [],
  };

  const haulId = (decks.haul ?? nearest(HAUL_IDS, (id) => HAUL_PLACES[id].age)) as HaulId;
  const feastId = (decks.feast ?? nearest(FEAST_IDS, (id) => FEAST_PLACES[id].age)) as FeastId;
  const feast = { id: feastId, houses: blocks.map((b) => ({ kind: b.target, cells: b.cells, top: b.top })), ways: arena.ways };
  const peoples = Object.keys(POSTS) as OutpostPeople[];
  const people = (decks.mission ?? nearest(peoples, (p) => OUTPOSTS[p].age)) as OutpostPeople;
  const kept: Kept = { seed: made.seed, size: made.size, grid, start, mission: { people, inside: [...inside] }, built: 0 };
  const dungeons = Object.keys(FOLK) as DungeonId[];
  const id = (decks.dungeon ?? nearest(dungeons, (d) => DUNGEONS[d].age)) as DungeonId;
  const fought: Fought = { id, seed: made.seed, size: made.size, grid, start, boosts: [], built: 0 };

  return {
    made, decks, copies, blocks, things: thingsOf(arena.decks, blocks), shine: arena.shine, age: Math.min(7, Math.max(1, age)), limits: thrown ? halfOf(byDecks(limitsOf(arena.blocks), copies)) : byDecks(limitsOf(arena.blocks), copies), thrown, inside,
    fire: { made: { ...made, fire }, conf },
    haul: { place: HAUL_PLACES[haulId], id: haulId },
    feast: { made: { ...made, feast }, place: FEAST_PLACES[feastId] },
    mission: { kept, people },
    dungeon: { fought, id },
  };
}
