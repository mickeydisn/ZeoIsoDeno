/**
 * The seven quarters of « La grande fête »: homes of one age of the game about a square. The kinds and the drawings are those
 * of the game's own quarters (grow/quarters/home*.json), only read; which ones stand here, and what is special to a
 * quarter, is of this page alone. Pure data.
 */
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { Family } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import { MANNERS } from "../fire/quarters.ts";
import type { GiftId } from "./parade.ts";
import type { RuleId, SearchId } from "./rules.ts";

export type FeastId = `feast${1 | 2 | 3 | 4 | 5 | 6 | 7}`;
/** What a quarter has more, or less, than the others: grumps, who hides, gifts, people in a house. */
export interface Twist { grumps?: number; shy?: number; gifts?: number; folk?: number }

/**
 * Who sends to bed: how fast it goes (times the usual), strolling and after the line; how far it sees, and `cone`: only
 * before it, this many radians to each side; `pair`: two walk together; `jets`: the carpets carry it too.
 */
export interface GrumpKind { name: string; says: string; strolls: number; after: number; sees: number; cone?: number; pair?: boolean; jets?: boolean; ears?: boolean }
export type GrumpId = "stroller" | "watchman" | "pair" | "jets" | "listener";
export const GRUMPS: Record<GrumpId, GrumpKind> = {
  stroller: { name: "Le grognon en bonnet", says: "Il flâne, et fonce sur la file dès qu’il la voit", strolls: 1.7, after: 3, sees: 5.5 },
  watchman: { name: "Le veilleur à la lanterne", says: "Il ne voit que devant lui, dans la lumière de sa lanterne", strolls: 1.5, after: 3, sees: 7.5, cone: 0.6 },
  pair: { name: "Les deux grognons", says: "Ils vont par deux, l’un derrière l’autre", strolls: 1.6, after: 2.9, sees: 5, pair: true },
  listener: { name: "Le grognon à l’oreille fine", says: "Les yeux fermés, il n’entend que la file qui marche : arrête-toi", strolls: 1.5, after: 3.2, sees: 7.5, ears: true },
  jets: { name: "Le grognon à réaction", says: "Ses bottes le poussent, et les tapis lumineux le portent", strolls: 2.2, after: 3.8, sees: 5.5, jets: true },
};
export interface FeastPlace {
  age: number;
  from: string;
  name: string;
  short: string;
  says: string;
  /** The colours of the ground about it, one of game/groundSets.ts. */
  ground: string;
  twist: Twist;
  /** Its own rule of play (rules.ts); the first quarter, to learn, has none. */
  rule?: RuleId;
  /** Its own way to search (rules.ts). */
  search?: SearchId;
  grump: GrumpId;
  /** The gifts that lie there, or fall there. */
  gifts: GiftId[];
  /** The kinds one lives in. */
  homes: string[];
  /** Step after step, the kinds that grow, each with the way they go (degrees from the middle). */
  steps: { units: string; toward?: number }[];
}
const WAYS = [undefined, 30, 210, 300, 120, 75, 255, 345];
const steps = (...units: string[]): FeastPlace["steps"] => units.map((u, i) => i ? { units: u, toward: WAYS[i] } : { units: u });

export const FEAST_PLACES: Record<FeastId, FeastPlace> = {
  feast1: {
    age: 1, from: "grow_home1", name: "Le Feu des anciens", short: "Pour apprendre", says: "Réveille tout le hameau et mène la file au feu.", ground: "forest_folk", twist: { grumps: -1 }, grump: "stroller", gifts: ["cake", "time", "music"],
    homes: ["hut", "oval", "twin", "longhut"],
    steps: steps("hut oval twin longhut", "hut oval patch thing1 twin", "longhut hut shade racks oval", "twin hut thing1 longhut patch", "oval hut pit twin hut", "hut longhut thing1 oval", "twin oval shade hut", "hut oval patch longhut twin"),
  },
  feast2: {
    age: 2, from: "grow_home2", name: "La Veillée des rondins", short: "Cache-cache", says: "Ici les timides filent quand tu approches : rattrape-les dans leur nouvelle cachette.", ground: "reed_fishers", twist: { shy: 3 }, rule: "hides", grump: "stroller", gifts: ["whistle", "heart", "time"],
    homes: ["cabin2", "lodge2", "hall2"],
    steps: steps("cabin2 lodge2 cabin2", "cabin2 garden2 lodge2 thing2", "hall2 cabin2 porch2 orchard2", "lodge2 cabin2 shed2 thing2", "cabin2 lodge2 garden2 cabin2", "lodge2 orchard2 cabin2 thing2", "hall2 cabin2 porch2", "cabin2 lodge2 shed2 cabin2"),
  },
  feast3: {
    age: 3, from: "grow_home3", name: "Le Bal des colombages", short: "Le bal à deux couleurs", says: "Alterne maisons rouges et bleues dans ta file pour faire des couples. Trouve aussi le copain de la devinette. Gare au veilleur !", ground: "high_miners", twist: {}, rule: "ball", search: "riddle", grump: "watchman", gifts: ["cake", "chain", "lull", "cracker"],
    homes: ["wing3", "house3", "work3", "turret3", "gate3"],
    steps: steps("house3 work3 wing3", "house3 garden2 wing3 thing3", "work3 house3 orchard3 wing3 thing3", "wing3 house3 thing3 work3", "house3 wing3 garden2 house3 thing3", "work3 wing3 orchard3 house3", "house3 wing3 thing3 work3", "wing3 house3 garden2 wing3"),
  },
  feast4: {
    age: 4, from: "grow_home4", name: "La Nuit des terrasses", short: "Le chariot de douceurs", says: "Marche à côté du chariot pour avoir ses cadeaux. Suis les pas au sol pour trouver les timides.", ground: "coast_salters", twist: {}, rule: "cart", search: "tracks", grump: "listener", gifts: ["cake", "music", "decoy", "cracker"],
    homes: ["town4", "step4", "tall4", "gate4", "turret4"],
    steps: steps("town4 step4 tall4", "town4 garden4 step4 thing4", "tall4 town4 cafe4 step4 thing4", "step4 town4 thing4 tall4", "town4 step4 garden4 town4", "tall4 step4 thing4 town4", "town4 cafe4 step4 tall4", "step4 town4 garden4 town4"),
  },
  feast5: {
    age: 5, from: "grow_home5", name: "Le Carnaval de brique", short: "La fanfare", says: "Rejoins la fanfare : elle te protège et tu réveilles de plus loin. Attention, certains buissons ronflent !", ground: "foundry_hills", twist: { grumps: 1 }, rule: "band", search: "bushes", grump: "pair", gifts: ["lamps", "cracker", "whistle", "time"],
    homes: ["loft5", "brick5", "block5", "corner5", "gate5", "lift5"],
    steps: steps("brick5 block5 loft5", "block5 cafe5 brick5 thing5", "loft5 brick5 garden5 block5 thing5", "corner5 block5 cab5 brick5", "brick5 loft5 thing5 block5", "block5 brick5 garden5 corner5", "loft5 block5 cafe5 brick5", "brick5 block5 thing5 loft5"),
  },
  feast6: {
    age: 6, from: "grow_home6", name: "Le Festival des lagons", short: "La musique se propage", says: "Suis la lanterne jusqu’à la maison qu’elle allume. Les timides sont cachés : plus les ondes vont vite, plus tu chauffes.", ground: "relay_station", twist: { folk: 1 }, rule: "spread", search: "hotcold", grump: "watchman", gifts: ["heart", "lamps", "decoy", "cracker"],
    homes: ["ring6", "wave6", "prow6", "hive6", "twin6", "pods6", "spire6", "bubble6", "gate6"],
    steps: steps("ring6 wave6 bubble6", "prow6 garden6 ring6 thing6", "twin6 wave6 play6 spire6", "ring6 pods6 thing6 wave6", "wave6 ring6 garden6 bubble6", "hive6 prow6 cinema6 ring6", "wave6 ring6 thing6 twin6", "ring6 wave6 play6 prow6"),
  },
  feast7: {
    age: 7, from: "grow_home7", name: "La Fête du ciel", short: "Les tapis lumineux", says: "Prends les tapis de lumière pour filer avec ta file. Le grognon à réaction les prend aussi.", ground: "launchsite", twist: { gifts: 1, shy: 1 }, rule: "carpet", grump: "jets", gifts: ["lull", "cracker", "decoy", "music"],
    homes: ["tower", "pod7", "leaf7", "court7", "greens7"],
    steps: steps("tower leaf7 pod7", "leaf7 thing7 tower", "pod7 tower thing7 leaf7", "tower pod7 thing7", "leaf7 tower pool7 pod7", "tower leaf7 thing7 pod7", "pod7 tower leaf7", "leaf7 thing7 tower pod7"),
  },
};
export const FEAST_IDS = Object.keys(FEAST_PLACES) as FeastId[];
export const isFeast = (id: string): id is FeastId => id in FEAST_PLACES;
export const feastFamily = (id: FeastId): Family => ({ ...QUARTERS[FEAST_PLACES[id].from].family, manners: MANNERS });
