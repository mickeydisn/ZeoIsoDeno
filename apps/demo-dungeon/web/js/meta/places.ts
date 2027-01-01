/** The games and the places of each, in the order they open; « La Grande Arène » and « Mes belles arènes », where its arenas are built, have none. Pure data. */
import { type DungeonId, DUNGEONS } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { OUTPOSTS, type OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { FOLK } from "../beasts/catalog.ts";
import { FIRE_QUARTERS, QUARTER_IDS, type QuarterId } from "../fire/quarters.ts";
import { FEAST_IDS, FEAST_PLACES, type FeastId } from "../feast/places.ts";
import { HAUL_IDS, HAUL_PLACES, type HaulId } from "../haul/places.ts";
import { MISSIONS, PEOPLES } from "../outpost.ts";
import { POSTS } from "../stealth/guards.ts";

export type GameId = "dungeon" | "mission" | "fire" | "haul" | "feast" | "arena" | "mine" | "city";
/** Those that are played place after place. */
export type PlayedId = Exclude<GameId, "arena" | "mine" | "city">;
export type PlaceId = DungeonId | OutpostPeople | QuarterId | HaulId | FeastId;
export interface Place {
  id: PlaceId;
  game: PlayedId;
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
  arena: { name: "La Grande Arène", short: "Arène", says: "Tous les jeux en même temps" },
  mine: { name: "Mes belles arènes", short: "Mes arènes", says: "Construis la tienne" },
  city: { name: "Les Mauvais Coups", short: "Mauvais coups", says: "Rafle la ville, cache le butin, file" },
};
export const GAME_IDS = Object.keys(GAMES) as GameId[];
export const PLAYED = GAME_IDS.filter((g) => g !== "arena" && g !== "mine" && g !== "city") as PlayedId[];

const list = <T extends PlaceId>(game: PlayedId, ids: readonly T[], of: (id: T) => Omit<Place, "id" | "game" | "rank">): Place[] => ids.map((id, rank) => ({ id, game, rank, ...of(id) }));
const DUNGEON_IDS = (Object.keys(DUNGEONS) as DungeonId[]).sort((a, b) => DUNGEONS[a].age - DUNGEONS[b].age);
export const PLACES: readonly Place[] = [
  ...list("dungeon", DUNGEON_IDS, (id) => ({ name: DUNGEONS[id].name, age: DUNGEONS[id].age, says: FOLK[id].name })),
  ...list("mission", PEOPLES, (id) => ({ name: MISSIONS[id], age: OUTPOSTS[id].age, says: POSTS[id].guards.map((g) => g.name).join(", ") })),
  ...list("fire", QUARTER_IDS, (id) => ({ name: FIRE_QUARTERS[id].name, age: FIRE_QUARTERS[id].age, says: FIRE_QUARTERS[id].twist })),
  ...list("haul", HAUL_IDS, (id) => ({ name: HAUL_PLACES[id].name, age: HAUL_PLACES[id].age, says: HAUL_PLACES[id].short })),
  ...list("feast", FEAST_IDS, (id) => ({ name: FEAST_PLACES[id].name, age: FEAST_PLACES[id].age, says: FEAST_PLACES[id].short })),
];
/** The games that also offer « 3D »: the rules of « normal », the camera behind the hero, a track apart with its own badge. A game added here is offered in the menus; nothing else to change. */
export const IN_3D: PlayedId[] = ["dungeon", "mission", "fire", "haul", "feast"];
export const offers3D = (game: GameId): boolean => (IN_3D as GameId[]).includes(game);
export const placeOf = (id: string): Place => PLACES.find((p) => p.id === id)!;
export const placesOf = (game: GameId): Place[] => PLACES.filter((p) => p.game === game);
/** The places where a relic is hidden. */
export const RELICS: readonly Place[] = PLACES;
