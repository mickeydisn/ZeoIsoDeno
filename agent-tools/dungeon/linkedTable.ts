// The only hand-written choices of the linked games: what cannot be deduced from the ISO rules. Read by linkedNumbers.ts.
// Command: after a change here, `deno task linked:rules`.
// Output: none (data only).
import type { Key } from "../../apps/demo-dungeon/web/js/linked/core.ts";

/**
 * Which thing of the ISO rules holds each place of the frame, by age, and the word the game says for it. Order:
 * a, b, c, d (gathered by a Rempart), e (grown in the Foyers), w1, w2 (arms), v (vial of science), m (meal).
 */
export const GOODS: readonly string[] = [
  "wood:bois,stone:pierre,fiber:fibres,meat:viande,root:racines,knife:couteaux,torch:torches,tablet:fioles,cooked_meat:repas",
  "clay:argile,iron_ore:minerai de fer,coal:charbon,fish:poisson,grain:blé,iron_axe:outils de fer,lamp:lampes,bark:fioles de sève,smoked_fish:poisson fumé",
  "wood:bois,copper_ore:minerai de cuivre,flax:lin,grain:blé,hide:peaux,bronze_axe:outils de bronze,nail:clous,scroll:fioles de métal,bread:pain",
  "sand:sable,iron_ore:minerai de fer,salt:sel,fish:poisson,wood:bois,steel_axe:outils d’acier,glass:verre,book:livres,smoked_meat:viande fumée",
  "fruit:fruits,iron_ore:minerai de fer,copper_ore:minerai de cuivre,milk:lait,pot:pots,gear:engrenages,pipe:tuyaux,blueprint:plans de machine,preserves:conserves en grès",
  "salt:sel,sand:sable,copper_ore:minerai de cuivre,grain:blé,meat:viande,wire:fils de cuivre,bulb:ampoules,dispatch:dépêches,canned_food:boîtes de conserve",
  "crude_oil:pétrole,iron_ore:minerai de fer,copper_ore:minerai de cuivre,coal:charbon,salt:sel,alloy:alliages,plastic:plastique,chip:puces,ration:rations",
];

/** The short name of a card on the map; a deck that has none here keeps its own name. */
export const SHORT: Record<string, string> = {
  barrows: "Tertres", fire1: "Cercle", haul1: "Camp", feast1: "Feu",
  camp: "Sables", fire2: "Savoir", haul2: "Greniers", feast2: "Rondins", reed_fishers: "Pêcheurs", forest_folk: "Forêt",
  necropolis: "Nécropole", fire3: "Scriptorium", haul3: "Granges", feast3: "Colombages", high_miners: "Mineurs",
  cathedral: "Cathédrale", fire4: "Académie", haul4: "Ateliers", feast4: "Terrasses", coast_salters: "Sauniers", dune_nomads: "Nomades",
  foundry: "Forge", fire5: "Sciences", haul5: "Docks", feast5: "Carnaval", foundry_hills: "Fondeurs",
  junction: "Réacteur", fire6: "Labos", haul6: "Électrique", feast6: "Lagons", relay_station: "Relais",
  launchsite: "Porte du ciel", fire7: "Fusée", haul7: "Usines", feast7: "Fête du ciel", hidden_lab: "Labo caché",
};

type Frame = Partial<Record<Key, number>>;
/**
 * The frame, the same at every age: what each face takes (-) and gives (+), by the place of a card in its age (the dungeon,
 * the fire, the parcels, the feast, then the missions). The numbers are only weights beside each other: 4 is a full harvest
 * or production, 2 a full use.
 */
export const FRAME: readonly { rempart: Frame; fonderie: Frame; foyers: Frame }[] = [
  { rempart: { b: 4, w1: -2 }, fonderie: { a: -2, b: -2, c: -1, w1: 4 }, foyers: { v: -2 } },
  { rempart: { c: 4, w2: -1 }, fonderie: { a: -1, c: -2, w2: 4 }, foyers: { w2: -1, e: 2 } },
  { rempart: { a: 4, w1: -2 }, fonderie: { b: -2, c: -2, v: 2 }, foyers: { m: -2, e: 1 } },
  { rempart: { d: 4, w2: -2 }, fonderie: { d: -3, e: -2, a: -1, m: 4 }, foyers: { m: -2, e: 2 } },
  { rempart: { a: 3, c: 3, w1: -2 }, fonderie: { a: -2, d: -2, w1: 4 }, foyers: { v: -1, m: -1 } },
  { rempart: { b: 3, e: 3, w2: -2 }, fonderie: { c: -2, e: -2, v: 2 }, foyers: { w2: -2, d: 3 } },
];

/**
 * The cards that help each other in a sector, by the game they are won in; `spares`: the good the bonus is on (none: science).
 * Each pair holds a deck its role cannot do without (decks/base.ts), else no sector of two cards could have it.
 */
export const ACCORDS: readonly { role: "rempart" | "fonderie" | "foyers"; families: [string, string]; spares?: Key; why: string; more: "de moins" | "de plus" }[] = [
  { role: "rempart", families: ["dungeon", "haul"], spares: "w1", why: "le mur abrite les porteurs", more: "de moins" },
  { role: "rempart", families: ["dungeon", "mission"], spares: "a", why: "les éclaireurs montrent le chemin", more: "de plus" },
  { role: "fonderie", families: ["dungeon", "mission"], spares: "w1", why: "le butin du donjon", more: "de plus" },
  { role: "fonderie", families: ["haul", "feast"], spares: "d", why: "les porteurs ravitaillent la fête", more: "de moins" },
  { role: "foyers", families: ["fire", "feast"], why: "la veillée", more: "de plus" },
  { role: "foyers", families: ["mission", "feast"], spares: "m", why: "les vivres du voyage", more: "de moins" },
];

/** The roundings: every number is a whole piece, one at least. */
export const ROUNDING = {
  /** A thing the rules get for nothing (stone picked up) is counted as the other harvests, in minutes. */
  freeMinutes: 0.1,
  /** One science is so many minutes of things used in a home. */
  scienceMinutes: 0.1,
  /** Pieces the Heart gives of each of the three first goods of an age. */
  heartPieces: 1,
  /** An accord is worth this share of a production (pieces), and of a home's use (science). */
  accordMake: 1 / 6, accordHome: 1 / 4,
  /** The next age asks this share of the best science of six sectors, and more than five give. */
  nextShare: 0.9,
};

/**
 * The five settings the generator chooses for each age, in minutes of one person: a Rempart's harvest and the arms it wears
 * out, what a Fonderie makes and the share of its recipe's inputs it takes, what a home uses. It keeps, near the first of
 * each list, those that hold the rules of the balance with the smallest numbers.
 */
export const GRID = { harvest: [0.5, 0.4, 0.6, 0.8], arms: [0.5, 0.4, 0.75, 0.3], make: [1, 1.5, 0.75, 2], share: [0.75, 0.5, 1, 0.3], home: [0.5, 0.4, 0.75] };
export type Settings = Record<keyof typeof GRID, number>;
