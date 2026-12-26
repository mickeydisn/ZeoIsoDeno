/**
 * The table of the living city (see CITY.md): the kinds of inhabitants, the ranks of a place, the orders.
 * Kept in the code like the growth chain: a rank names builds and items of several ages, which the
 * file of one age may not do. Pure data.
 */
import type { Dweller, Stack } from "./types.ts";

/** Who lives in a home: the rules say it for each home and each piece of one (dwellers.ts). */
export type Kind = Dweller;

export const FOUNTAINS = ["fontaine", "puits_fleuri", "village_well", "townfountain", "kiosk", "cafetables"];
export const PARKS = ["jardin", "banc", ...FOUNTAINS];
export const LAMPS = ["street_lamp", "streetlamp"];

/** One line of "to become ...": so many people (of a kind), one of these builds, or goods in reserve (never taken). */
export type Ask =
  | { people: number; kind?: Kind; text: string }
  | { builds: string[]; text: string }
  | { item: string; n: number; text: string }
  /** So many made since the start (the village eats its bread: a reserve would not be fair). */
  | { made: string; n: number; text: string };

export interface Rank {
  name: string;
  /** The first age that has everything this rank asks: the window says it from the start. */
  age: number;
  asks: Ask[];
  /** What the player reads: what this rank gives, in the banner (`gives`) and line by line in the window. */
  gives: string;
  gains: string[];
  /** Newcomers arrive this much sooner (0.25 = a quarter less waiting). */
  arrival: number;
  /** Every workshop works this much faster. */
  work: number;
  /** Free lessons a minute for the research. */
  know: number;
}

export const RANKS: Rank[] = [
  { name: "Camp", age: 1, asks: [], gains: [], gives: "", arrival: 0, work: 0, know: 0 },
  { name: "Hameau", age: 1, gains: ["Tout de suite : un nouvel habitant, s'il a un lit", "Les habitants arrivent 20 % plus tôt", "Les visiteurs apportent plus"], gives: "Un hameau attire du monde : plus de bras pour travailler", arrival: 0.2, work: 0, know: 0, asks: [
    { people: 4, text: "4 habitants" },
    { builds: ["campfire", "hearth"], text: "Un feu" },
    { item: "wood", n: 20, text: "20 bois en réserve" },
  ] },
  { name: "Village", age: 2, gains: ["Ateliers 5 % plus rapides", "Les visiteurs apportent encore plus"], gives: "Un village sait travailler : tes ateliers vont plus vite", arrival: 0.2, work: 0.05, know: 0, asks: [
    { people: 8, text: "8 habitants" },
    { builds: ["school", "study1", "study2", "study3", "study4", "study5", "study6"], text: "Un lieu de savoir où étudier" },
    { item: "plank", n: 20, text: "20 planches en réserve" },
  ] },
  { name: "Bourg", age: 3, gains: ["Tout de suite : une commande avec un cadeau", "La ville passe des commandes : cadeaux et savoir", "Plus de passants dans les rues", "1 leçon de recherche toutes les 2 minutes"], gives: "Un bourg commande des choses et te fait des cadeaux", arrival: 0.25, work: 0.05, know: 0.5, asks: [
    { people: 16, text: "16 habitants" },
    { people: 5, kind: "craftsman", text: "5 artisans ou mieux (logements à colombages)" },
    { made: "bread", n: 20, text: "20 pains cuits" },
  ] },
  { name: "Ville", age: 5, gains: ["Les transports entre villes portent 25 % de plus", "Ateliers 10 % plus rapides", "1 leçon de recherche par minute"], gives: "Une ville réfléchit : elle avance tes recherches", arrival: 0.3, work: 0.1, know: 1, asks: [
    { people: 32, text: "32 habitants" },
    { people: 16, kind: "townsman", text: "16 citadins (étages de pierre, immeubles)" },
    { made: "glass", n: 10, text: "10 verres fondus" },
  ] },
  { name: "Capitale", age: 6, gains: ["Une commande toutes les 2 minutes", "Ateliers 15 % plus rapides", "2 leçons de recherche par minute"], gives: "La capitale mène le pays : tout va plus vite", arrival: 0.3, work: 0.15, know: 2, asks: [
    { people: 80, text: "80 habitants" },
    { people: 48, kind: "townsman", text: "48 citadins (immeubles)" },
    { builds: ["station"], text: "Une gare" },
  ] },
];

/** Each rank makes what a visitor brings this much bigger; from Ville the links carry more. */
export const VISIT_BONUS = 0.1, CARRY_RANK = 4, CARRY_BONUS = 0.25;
/** The Capitale asks its orders sooner. */
export const ORDER_EVERY_CAPITAL = 120;
/** A happy townsman gives this many free lessons a minute. */
export const TOWNSMAN_KNOW = 1 / 16;
/** Orders of the city: from this rank, one at a time, this long after the last one. */
export const ORDER_RANK = 3, ORDER_EVERY = 180;

/** What the city may ask, and its reward: items, and free lessons. */
export const CITY_ORDERS: { age: number; want: Stack; give: Stack; know: number; text: string }[] = [
  { age: 2, want: { id: "plank", n: 20 }, give: { id: "rope", n: 8 }, know: 2, text: "pour les toits" },
  { age: 3, want: { id: "bread", n: 10 }, give: { id: "beam", n: 6 }, know: 3, text: "pour la fête" },
  { age: 2, want: { id: "brick", n: 30 }, give: { id: "plank", n: 20 }, know: 3, text: "pour le pont" },
  { age: 4, want: { id: "glass", n: 10 }, give: { id: "book", n: 3 }, know: 4, text: "pour les fenêtres" },
  { age: 5, want: { id: "cutstone", n: 40 }, give: { id: "blueprint", n: 3 }, know: 4, text: "pour la grande place" },
  { age: 5, want: { id: "gear", n: 10 }, give: { id: "blueprint", n: 3 }, know: 5, text: "pour l'horloge" },
];
