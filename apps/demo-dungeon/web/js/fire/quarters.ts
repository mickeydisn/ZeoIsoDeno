/**
 * The seven research quarters of « Panique incendie »: what grows in each, in how many steps, and what each of its pieces
 * is made of. The kinds and the drawings are those of the game (grow/quarters/research*.json), only read: the sizes, the
 * steps, the streets and all that burns are of this page alone, and nothing of the game reads them. Pure data.
 */
import type { DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import type { Family } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import type { GiftId } from "./gifts.ts";

/** How a thing burns, and what is special about it. */
export type Stuff = "grass" | "plant" | "thatch" | "wood" | "paper" | "stone" | "oil" | "dome" | "steam" | "volt" | "chem" | "fuel";
export interface Burns {
  name: string;
  /** How easily it catches, how much it heats what is about it, the seconds it burns. */
  catch: number;
  gives: number;
  lasts: number;
  /** Its danger: it bursts, throws embers, strikes who sprays it, or starts again by itself. */
  does?: "burst" | "embers" | "shock" | "again";
  color: string;
}
export const STUFF: Record<Stuff, Burns> = {
  grass: { name: "Herbe sèche", catch: 2.6, gives: 0.7, lasts: 5, color: "#d8c35a" },
  plant: { name: "Arbres et plantes", catch: 1.5, gives: 0.8, lasts: 14, color: "#5bae5b" },
  thatch: { name: "Peaux et paille", catch: 1.5, gives: 1.1, lasts: 24, color: "#d8b78c" },
  wood: { name: "Bois", catch: 1, gives: 1, lasts: 36, color: "#9e6a3f" },
  paper: { name: "Livres et papiers", catch: 1.25, gives: 1.1, lasts: 28, does: "embers", color: "#efe6cf" },
  stone: { name: "Pierre", catch: 0.5, gives: 0.75, lasts: 50, color: "#a7a59c" },
  oil: { name: "Huiles et fioles", catch: 1.1, gives: 1.2, lasts: 26, does: "burst", color: "#c8431f" },
  dome: { name: "Grandes coupoles", catch: 0.55, gives: 1, lasts: 44, does: "burst", color: "#7d9b88" },
  steam: { name: "Chaudières", catch: 0.7, gives: 1, lasts: 40, does: "burst", color: "#c97f4e" },
  volt: { name: "Machines électriques", catch: 0.8, gives: 0.9, lasts: 38, does: "shock", color: "#ffe14d" },
  chem: { name: "Batteries et cristaux", catch: 0.8, gives: 1, lasts: 38, does: "again", color: "#b06cff" },
  fuel: { name: "Réservoirs de la fusée", catch: 0.45, gives: 1.3, lasts: 60, does: "burst", color: "#ff5a4d" },
};

export type QuarterId = `fire${1 | 2 | 3 | 4 | 5 | 6 | 7}`;
export interface FireQuarter {
  /** The quarter of the game it is drawn from, and the age asked of the page. */
  from: string;
  age: number;
  name: string;
  /** What is new there, in a few words, and in a line. */
  twist: string;
  says: string;
  /** What each kind is made of; a kind not named is of `wood`, null does not burn. */
  stuff: Record<string, Stuff | null>;
  gifts: GiftId[];
  /** The grass burns too; how strong the wind is, how long it holds (seconds). */
  dry?: true;
  wind: { force: number; holds: number };
  /** The colours of the ground about it, one of game/groundSets.ts. */
  ground: string;
  /** Step after step, the kinds that grow, each with the way they go (degrees from the middle). */
  steps: { units: string; toward?: number }[];
  sizes: Record<DungeonSize, number>;
}

const SIZES = { small: 1, medium: 2, large: 4 };
export const FIRE_QUARTERS: Record<QuarterId, FireQuarter> = {
  fire1: {
    from: "grow_research1", age: 1, name: "Le Cercle des anciens", twist: "L’herbe brûle", says: "L’herbe sèche porte le feu d’une hutte à l’autre. Les chemins l’arrêtent, l’eau aussi.",
    stuff: { stars: "stone", niche: "wood", elder: "thatch", hides: "thatch", rack: "thatch", totem: "wood", circle: null }, gifts: ["rain", "coat", "tank"], dry: true, wind: { force: 0.6, holds: 28 }, ground: "forest_folk",
    steps: [
      { units: "circle elder niche hides stars" }, { units: "elder rack elder hides thing1", toward: 40 }, { units: "totem elder niche rack thing1 elder", toward: 200 },
      { units: "stars elder hides elder rack", toward: 310 }, { units: "elder niche elder hides elder thing1", toward: 120 },
    ], sizes: SIZES,
  },
  fire2: {
    from: "grow_research2", age: 2, name: "La Maison du savoir", twist: "Le vent tourne", says: "Le vent est fort et tourne souvent : regarde sa flèche, défends le côté où il pousse.",
    stuff: { tablets: "stone", inks: "oil", hives: "wood", garden: "plant", elder: "thatch", stars: "stone" }, gifts: ["calm", "helper", "boots"], wind: { force: 1.3, holds: 14 }, ground: "forest_folk",
    steps: [
      { units: "garden long long tablets long" }, { units: "hall inks tower thing2 long", toward: 30 }, { units: "long hives long tablets thing2 elder", toward: 210 },
      { units: "long long tower inks thing2", toward: 300 }, { units: "long hives long tablets long thing2", toward: 120 },
    ], sizes: SIZES,
  },
  fire3: {
    from: "grow_research3", age: 3, name: "Le Scriptorium", twist: "Les livres s’envolent", says: "Les pages en feu volent avec le vent et retombent plus loin. Et le laboratoire de l’alchimiste explose.",
    stuff: { script: "paper", library: "paper", loft: "paper", desks: "paper", alchemy: "oil", belfry: "stone", garth: "plant", herbs: "plant", tablets: "stone", gallery3: "wood" }, gifts: ["bell", "bomb", "tank"], wind: { force: 0.7, holds: 26 }, ground: "forest_folk",
    steps: [
      { units: "garth script script library" }, { units: "alchemy script herbs desks thing3", toward: 40 }, { units: "belfry script loft thing3 desks", toward: 220 },
      { units: "script script alchemy herbs thing3", toward: 310 }, { units: "long library script desks script thing3", toward: 130 },
    ], sizes: SIZES,
  },
  fire4: {
    from: "grow_research4", age: 4, name: "L’Académie", twist: "Les coupoles s’effondrent", says: "La pierre résiste, mais une coupole qui brûle trop longtemps s’effondre et sème des braises tout autour.",
    stuff: { wing: "stone", dome: "dome", observatory: "dome", theatre: null, court: null, glass: "plant", scope: "wood", library: "paper", script: "paper", alchemy: "oil", gallery4: "stone" }, gifts: ["jet", "coat", "rain"], wind: { force: 0.6, holds: 28 }, ground: "relay_station",
    steps: [
      { units: "court wing wing dome library" }, { units: "theatre wing glass script thing4", toward: 30 }, { units: "observatory wing scope library thing4", toward: 210 },
      { units: "wing wing glass alchemy thing4", toward: 300 }, { units: "dome wing script wing thing4", toward: 120 },
    ], sizes: SIZES,
  },
  fire5: {
    from: "grow_research5", age: 5, name: "Le Quartier des sciences", twist: "Les chaudières sautent", says: "Une chaudière en feu monte en pression : refroidis-la avant la fin du compte à rebours, ou éloigne-toi.",
    stuff: { orrery: null, study5: "wood", calc5: "steam", press5: "paper", plans5: "paper", light5: "oil", basin5: null, palm5: "plant", lighthouse: "stone", watchtower: "wood", gate5: "wood" }, gifts: ["jet", "bomb", "boots", "bell"], wind: { force: 0.6, holds: 28 }, ground: "relay_station",
    steps: [
      { units: "orrery study5 study5 calc5 plans5" }, { units: "study5 press5 palm5 light5 thing5", toward: 30 }, { units: "study5 calc5 study5 basin5 read5", toward: 210 },
      { units: "lighthouse study5 plans5 thing5 study5", toward: 300 }, { units: "study5 press5 watchtower palm5 study5 calc5", toward: 120 },
    ], sizes: SIZES,
  },
  fire6: {
    from: "grow_research5", age: 6, name: "Les Laboratoires", twist: "Coupe le courant", says: "L’eau conduit le courant : coupe d’abord le disjoncteur jaune du bâtiment, ensuite arrose.",
    stuff: { orrery: null, lab6: "wood", volt6: "volt", brain6: "volt", wire6: "volt", radio6: "volt", sky6: "stone", tape6: "paper", study5: "wood", antenna: "stone", gadget6: null, press5: "paper", plans5: "paper", palm5: "plant" }, gifts: ["foam", "helper", "bomb", "coat"], wind: { force: 0.5, holds: 30 }, ground: "relay_station",
    steps: [
      { units: "orrery lab6 lab6 volt6 study5" }, { units: "radio6 lab6 tape6 palm5 gadget6", toward: 30 }, { units: "brain6 lab6 lab6 sky6 gadget6", toward: 210 },
      { units: "antenna lab6 wire6 plans5 gadget6", toward: 300 }, { units: "lab6 lab6 volt6 study5 radio6", toward: 120 },
    ], sizes: SIZES,
  },
  fire7: {
    from: "grow_research7", age: 7, name: "Le Quartier de la fusée", twist: "Sauve la fusée", says: "Les batteries reprennent feu toutes seules : arrose-les deux fois. Et si la fusée prend feu, tout le quartier saute.",
    stuff: { esplanade7: null, study7: "stone", arch7: "stone", chiplab: "chem", memory7: "chem", radar7: "stone", control7: "volt", gym7: "wood", garden7: "plant", launchpad: "fuel", engines7: "fuel", body7: "fuel", cabin7: "fuel", tanks7: "fuel" }, gifts: ["helper", "foam", "freeze", "tank"], wind: { force: 0.55, holds: 28 }, ground: "relay_station",
    steps: [
      { units: "esplanade7 study7 launchpad rocket_engines chiplab" }, { units: "rocket_hull study7 garden7 memory7 thing7", toward: 30 }, { units: "rocket_cabin gym7 study7 chiplab thing7", toward: 210 },
      { units: "control7 study7 radar7 garden7 thing7", toward: 300 }, { units: "memory7 study7 chiplab study7 thing7", toward: 120 },
    ], sizes: SIZES,
  },
};
export const QUARTER_IDS = Object.keys(FIRE_QUARTERS) as QuarterId[];
export const isQuarter = (id: string): id is QuarterId => id in FIRE_QUARTERS;

/** Streets two tiles wide and walks round the houses at every age, buildings on both sides of the way in: one runs there. */
export const MANNERS: Family["manners"] = { trees: 0.3, around: true, network: 1, winding: true, everyDoor: true, sparse: true };
/** Tiles from the middle the engine never passes, how far a step aims, and by how much the seed turns it (degrees). */
export const REACH = 24, FLAG = 12, SWAY = 35;
