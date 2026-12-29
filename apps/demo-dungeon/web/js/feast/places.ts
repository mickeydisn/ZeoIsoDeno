/**
 * The seven quarters of « La grande fête »: homes of one age of the game about a square. The kinds and the drawings are those
 * of the game's own quarters (grow/quarters/home*.json), only read; which ones stand here, and what is special to a
 * quarter, is of this page alone. Pure data.
 */
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { Family } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import { MANNERS } from "../fire/quarters.ts";

export type FeastId = `feast${1 | 2 | 3 | 4 | 5 | 6 | 7}`;
/** What a quarter has more, or less, than the others: grumps and how fast they run, who hides, gifts, people in a house. */
export interface Twist { grumps?: number; pace?: number; shy?: number; gifts?: number; folk?: number }
export interface FeastPlace {
  age: number;
  from: string;
  name: string;
  short: string;
  says: string;
  /** The colours of the ground about it, one of game/groundSets.ts. */
  ground: string;
  twist: Twist;
  /** The kinds one lives in. */
  homes: string[];
  /** Step after step, the kinds that grow, each with the way they go (degrees from the middle). */
  steps: { units: string; toward?: number }[];
}
const WAYS = [undefined, 30, 210, 300, 120, 75, 255, 345];
const steps = (...units: string[]): FeastPlace["steps"] => units.map((u, i) => i ? { units: u, toward: WAYS[i] } : { units: u });

export const FEAST_PLACES: Record<FeastId, FeastPlace> = {
  feast1: {
    age: 1, from: "grow_home1", name: "Le Feu des anciens", short: "Pour apprendre", says: "Un hameau de huttes, un feu, et personne pour râler. Réveille tout le monde !", ground: "forest_folk", twist: { grumps: -1 },
    homes: ["hut", "oval", "twin", "longhut"],
    steps: steps("hut oval twin longhut", "hut oval patch thing1 twin", "longhut hut shade racks oval", "twin hut thing1 longhut patch", "oval hut pit twin hut", "hut longhut thing1 oval", "twin oval shade hut", "hut oval patch longhut twin"),
  },
  feast2: {
    age: 2, from: "grow_home2", name: "La Veillée des rondins", short: "On joue à se cacher", says: "Les enfants du village jouent à cache-cache : il y a plus de timides ici que partout ailleurs.", ground: "reed_fishers", twist: { shy: 3 },
    homes: ["cabin2", "lodge2", "hall2"],
    steps: steps("cabin2 lodge2 cabin2", "cabin2 garden2 lodge2 thing2", "hall2 cabin2 porch2 orchard2", "lodge2 cabin2 shed2 thing2", "cabin2 lodge2 garden2 cabin2", "lodge2 orchard2 cabin2 thing2", "hall2 cabin2 porch2", "cabin2 lodge2 shed2 cabin2"),
  },
  feast3: {
    age: 3, from: "grow_home3", name: "Le Bal des colombages", short: "Le grognon rôde", says: "Tout le bourg dort, sauf le grognon. Mène tout le monde au feu de joie sans le croiser.", ground: "high_miners", twist: {},
    homes: ["wing3", "house3", "work3", "turret3", "gate3"],
    steps: steps("house3 work3 wing3", "house3 garden2 wing3 thing3", "work3 house3 orchard3 wing3 thing3", "wing3 house3 thing3 work3", "house3 wing3 garden2 house3 thing3", "work3 wing3 orchard3 house3", "house3 wing3 thing3 work3", "wing3 house3 garden2 wing3"),
  },
  feast4: {
    age: 4, from: "grow_home4", name: "La Nuit des terrasses", short: "Pluie de cadeaux", says: "Les marchands ont laissé des cadeaux dans tous les recoins de la cité.", ground: "coast_salters", twist: { gifts: 3 },
    homes: ["town4", "step4", "tall4", "gate4", "turret4"],
    steps: steps("town4 step4 tall4", "town4 garden4 step4 thing4", "tall4 town4 cafe4 step4 thing4", "step4 town4 thing4 tall4", "town4 step4 garden4 town4", "tall4 step4 thing4 town4", "town4 cafe4 step4 tall4", "step4 town4 garden4 town4"),
  },
  feast5: {
    age: 5, from: "grow_home5", name: "Le Carnaval de brique", short: "Un grognon de plus", says: "Dans ce quartier, on se plaint à deux. Regarde bien derrière toi.", ground: "foundry_hills", twist: { grumps: 1 },
    homes: ["loft5", "brick5", "block5", "corner5", "gate5", "lift5"],
    steps: steps("brick5 block5 loft5", "block5 cafe5 brick5 thing5", "loft5 brick5 garden5 block5 thing5", "corner5 block5 cab5 brick5", "brick5 loft5 thing5 block5", "block5 brick5 garden5 corner5", "loft5 block5 cafe5 brick5", "brick5 block5 thing5 loft5"),
  },
  feast6: {
    age: 6, from: "grow_home6", name: "Le Festival des lagons", short: "De grandes familles", says: "On vit nombreux dans ces maisons rondes : la file s’allonge vite, ne la coupe pas !", ground: "relay_station", twist: { folk: 1 },
    homes: ["ring6", "wave6", "prow6", "hive6", "twin6", "pods6", "spire6", "bubble6", "gate6"],
    steps: steps("ring6 wave6 bubble6", "prow6 garden6 ring6 thing6", "twin6 wave6 play6 spire6", "ring6 pods6 thing6 wave6", "wave6 ring6 garden6 bubble6", "hive6 prow6 cinema6 ring6", "wave6 ring6 thing6 twin6", "ring6 wave6 play6 prow6"),
  },
  feast7: {
    age: 7, from: "grow_home7", name: "La Fête du ciel", short: "Un grognon à moteur", says: "Le grognon d’ici a des bottes à réaction : la farandole te protège, garde-la pour lui.", ground: "launchsite", twist: { pace: 1.3, gifts: 1, shy: 1 },
    homes: ["tower", "pod7", "leaf7", "court7", "greens7"],
    steps: steps("tower leaf7 pod7", "leaf7 thing7 tower", "pod7 tower thing7 leaf7", "tower pod7 thing7", "leaf7 tower pool7 pod7", "tower leaf7 thing7 pod7", "pod7 tower leaf7", "leaf7 thing7 tower pod7"),
  },
};
export const FEAST_IDS = Object.keys(FEAST_PLACES) as FeastId[];
export const isFeast = (id: string): id is FeastId => id in FEAST_PLACES;
export const feastFamily = (id: FeastId): Family => ({ ...QUARTERS[FEAST_PLACES[id].from].family, manners: MANNERS });
