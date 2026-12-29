/** The six games and the places of each, in the order they open. Pure data. */
import { type DungeonId, DUNGEONS } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { OUTPOSTS, type OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { FOLK } from "../beasts/catalog.ts";
import { FIRE_QUARTERS, QUARTER_IDS, type QuarterId } from "../fire/quarters.ts";
import { FEAST_IDS, FEAST_PLACES, type FeastId } from "../feast/places.ts";
import { HAUL_IDS, HAUL_PLACES, type HaulId } from "../haul/places.ts";
import { MISSIONS, PEOPLES } from "../outpost.ts";
import { POSTS } from "../stealth/guards.ts";
import { type TownId, TOWN_IDS, TOWNS, TRADES } from "../town/towns.ts";

export type GameId = "dungeon" | "mission" | "fire" | "haul" | "feast" | "town";
export type PlaceId = DungeonId | OutpostPeople | QuarterId | HaulId | FeastId | TownId;
export interface Place {
  id: PlaceId;
  game: GameId;
  /** Its rank in its game, from 0. */
  rank: number;
  name: string;
  age: number;
  /** What one meets there, in a few words. */
  says: string;
}
export const GAMES: Record<GameId, { name: string; short: string; says: string }> = {
  dungeon: { name: "Donjon", short: "Donjon", says: "Bats le boss" },
  mission: { name: "Mission", short: "Mission", says: "Pas vu, pas pris" },
  fire: { name: "Panique incendie", short: "Incendie", says: "Sauve le quartier" },
  haul: { name: "Livraison chrono", short: "Livraison", says: "Bats la montre" },
  feast: { name: "La grande fête", short: "Fête", says: "Réveille tout le quartier" },
  town: { name: "Ma belle ville", short: "Ville", says: "Bâtis, puis prends la photo" },
};
export const GAME_IDS = Object.keys(GAMES) as GameId[];

const list = <T extends PlaceId>(game: GameId, ids: readonly T[], of: (id: T) => Omit<Place, "id" | "game" | "rank">): Place[] => ids.map((id, rank) => ({ id, game, rank, ...of(id) }));
const DUNGEON_IDS = (Object.keys(DUNGEONS) as DungeonId[]).sort((a, b) => DUNGEONS[a].age - DUNGEONS[b].age);
export const PLACES: readonly Place[] = [
  ...list("dungeon", DUNGEON_IDS, (id) => ({ name: DUNGEONS[id].name, age: DUNGEONS[id].age, says: FOLK[id].name })),
  ...list("mission", PEOPLES, (id) => ({ name: MISSIONS[id], age: OUTPOSTS[id].age, says: POSTS[id].guards.map((g) => g.name).join(", ") })),
  ...list("fire", QUARTER_IDS, (id) => ({ name: FIRE_QUARTERS[id].name, age: FIRE_QUARTERS[id].age, says: FIRE_QUARTERS[id].twist })),
  ...list("haul", HAUL_IDS, (id) => ({ name: HAUL_PLACES[id].name, age: HAUL_PLACES[id].age, says: HAUL_PLACES[id].short })),
  ...list("feast", FEAST_IDS, (id) => ({ name: FEAST_PLACES[id].name, age: FEAST_PLACES[id].age, says: FEAST_PLACES[id].short })),
  ...list("town", TOWN_IDS, (id) => ({ name: TOWNS[id].name, age: TOWNS[id].age, says: TOWNS[id].says })),
];
export const placeOf = (id: string): Place => PLACES.find((p) => p.id === id)!;
export const placesOf = (game: GameId): Place[] => PLACES.filter((p) => p.game === game);
/** The places where a relic is hidden: nobody walks in a town. */
export const RELICS: readonly Place[] = PLACES.filter((p) => p.game !== "town");
/** The place of another game that opens a town: that of the same rank in the game its family goes with. Null: it is open from the start. */
export function keyOf({ id, game }: Place): Place | null {
  if (game !== "town" || id === TOWN_IDS[0]) return null;
  const { trade, age } = TOWNS[id as TownId];
  return placesOf(TRADES[trade].game)[age - 1];
}
