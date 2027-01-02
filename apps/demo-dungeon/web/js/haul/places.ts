/**
 * The seven maps of « Livraison chrono »: on each, workshops and stores of one age of the game grow side by side. The kinds
 * and the drawings are those of the game's own quarters (grow/quarters/craft*.json, store*.json), the recipes those of its
 * rules (iso-config/game-rules), all only read; which ones stand here, and what is special to a map, is of this page alone. Pure data.
 */
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { type Family, familyWith, type SiteKind } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import type { DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonConfig.ts";
import type { FindId } from "../shared/finds.ts";
import { MANNERS } from "../fire/quarters.ts";
import { STEPS } from "../growths.ts";

/** What makes a map unlike the others. */
export type Twist = "none" | "mud" | "warm" | "rush" | "steam" | "cuts" | "drone";
export type HaulId = `haul${1 | 2 | 3 | 4 | 5 | 6 | 7}`;
export interface HaulPlace {
  age: number;
  /** The two quarters of the game it mixes. */
  craft: string;
  store: string;
  name: string;
  twist: Twist;
  /** What is in the way there, or offered (hazards.ts), in a few words and in one line. */
  rule: { short: string; says: string };
  /** What lies on its streets to help (shared/finds.ts). */
  finds: readonly FindId[];
  short: string;
  says: string;
  /** Its deliveries, one after the other: `c` parcels from a place to another, `m` a recipe, `t` two at once, `r` a round, `g` a gathering, `x` a choice, `f` fragile; and how many at most. The size says how many come. */
  order: string;
  /** What each kind makes: a workshop of the rules, or `=` and a recipe made by hand; several: one for each that stands, in turn. */
  works: Record<string, string | string[]>;
  /** The kinds that keep things, and their names. */
  stores: Record<string, string>;
  /** Of `cuts`: the kind that holds the breaker. */
  breaker?: string;
  /** Step after step, the kinds that grow, each with the way they go (degrees from the middle). */
  steps: { units: string; toward?: number }[];
}

export const HAUL_PLACES: Record<HaulId, HaulPlace> = {
  haul1: {
    age: 1, craft: "grow_craft1", store: "grow_store1", name: "Le Camp des premiers colis", twist: "none", short: "Suis les pointillés", says: "Reste sur les pointillés avec tes colis : petit bonus.",
    rule: { short: "Suis les pointillés", says: "Reste sur les pointillés avec tes colis : petit bonus." },
    finds: ["hourglass"],
    order: "c1 c2 c3 m2 g2 c4 m3 t2 m2 c4 g3 m3",
    works: { slab1: ["=axe", "=torch", "=basket", "=peg"], hearth1: "=cooked_meat" }, stores: { reserve: "Réserve" },
    steps: [
      { units: "slab1 reserve hearth1" }, { units: "slab1 worker reserve", toward: 40 }, { units: "slab1 reserve worker", toward: 210 },
      { units: "slab1 hearth1 worker", toward: 300 }, { units: "reserve slab1 worker", toward: 120 },
      { units: "slab1 worker reserve", toward: 75 }, { units: "slab1 reserve worker", toward: 255 },
      { units: "slab1 hearth1 worker", toward: 345 }, { units: "reserve slab1 worker", toward: 165 },
    ],
  },
  haul2: {
    age: 2, craft: "grow_craft2", store: "grow_store2", name: "La Cour et les Greniers", twist: "mud", short: "Flaques et planches", says: "La boue ralentit. Les flaques gonflent et sèchent : suis les planches.",
    rule: { short: "Flaques et planches", says: "La boue ralentit. Les flaques gonflent et sèchent : suis les planches." },
    finds: ["boots", "hourglass"],
    order: "c1 c3 r3 m2 c4 r3 m3 t2 c4 m3 r4 m4",
    works: { carpenter: "carpenter", ropewalk: "ropewalk", loom: "loom", kiln: "kiln", smelter: "smelter_iron", stonecutter: "stonecutter", engraver: "engraver", tarpit: "tarpit" }, stores: { granary: "Grenier", reserve: "Réserve", stock: "Cache" },
    steps: [
      { units: "carpenter granary kiln" }, { units: "smelter reserve worker", toward: 30 }, { units: "engraver granary ropewalk worker", toward: 210 },
      { units: "loom stock stonecutter", toward: 300 }, { units: "reserve tarpit worker", toward: 120 },
      { units: "smelter reserve worker", toward: 75 }, { units: "engraver granary ropewalk worker", toward: 255 },
      { units: "loom stock stonecutter", toward: 345 }, { units: "reserve tarpit worker", toward: 165 },
    ],
  },
  haul3: {
    age: 3, craft: "grow_craft3", store: "grow_store3", name: "La Manufacture et ses Granges", twist: "warm", short: "De foyer en foyer", says: "Le chaud refroidit vite : passe par les foyers, dans l’ordre.",
    rule: { short: "De foyer en foyer", says: "Le chaud refroidit vite : passe par les foyers, dans l’ordre." },
    finds: ["back", "heart"],
    order: "c1 m2 c3 m2 f2 m3 g3 m4 f3 m3 c4 m4",
    works: { bakery: "bakery", forge: "forge", framer: "framer", smelter: "smelter_copper", alchemist: "scriptorium" }, stores: { barn: "Grange", timber: "Halle", strong: "Cave voûtée", granary: "Grenier" },
    steps: [
      { units: "bakery barn forge" }, { units: "framer timber worker", toward: 30 }, { units: "smelter strong waterwheel", toward: 210 },
      { units: "alchemist granary worker", toward: 300 }, { units: "bakery barn forge", toward: 120 },
      { units: "framer timber worker", toward: 75 }, { units: "smelter strong waterwheel", toward: 255 },
      { units: "alchemist granary worker", toward: 345 }, { units: "bakery barn forge", toward: 165 },
    ],
  },
  haul4: {
    age: 4, craft: "grow_craft4", store: "grow_store4", name: "Les Ateliers de la Cité", twist: "rush", short: "Le bon ordre vaut de l’or", says: "Suis les cubes d’or : un, deux, trois. Dans cet ordre, tout devient or.",
    rule: { short: "Le bon ordre vaut de l’or", says: "Suis les cubes d’or : un, deux, trois. Dans cet ordre, tout devient or." },
    finds: ["hourglass", "back"],
    order: "c2 x2 c4 r3 m2 x3 c4 m3 x3 c4 t2 m4",
    works: { salt4: "saltworks", sand4: "sandwasher", cone4: "glassworks", paper4: "papermill", book4: "bindery", steel4: "steelworks", carpenter2: "carpenter", smelter2: "smelter_iron", loom2: "loom" }, stores: { market: "Halle du marché", salt: "Grenier à sel", ware: "Grand magasin", timber: "Halle" },
    steps: [
      { units: "salt4 market sand4" }, { units: "cone4 ware thing4", toward: 30 }, { units: "paper4 salt carpenter2", toward: 210 },
      { units: "book4 loom2 timber thing4", toward: 300 }, { units: "steel4 ware smelter2", toward: 120 },
      { units: "cone4 ware thing4", toward: 75 }, { units: "paper4 salt carpenter2", toward: 255 },
      { units: "book4 loom2 timber thing4", toward: 345 }, { units: "steel4 ware smelter2", toward: 165 },
    ],
  },
  haul5: {
    age: 5, craft: "grow_craft5", store: "grow_store5", name: "Les Docks de la Vapeur", twist: "steam", short: "Jets de vapeur", says: "Du charbon en plus, et des jets : passe entre deux, sinon tout tombe.",
    rule: { short: "Jets de vapeur", says: "Du charbon en plus, et des jets : passe entre deux, sinon tout tombe." },
    finds: ["heart", "jammer"],
    order: "c2 m2 g3 m3 c3 m2 t2 m3 g4 m3 r3 m3",
    works: { gear5: "gearworks", pipe5: "pipeworks", tool5: "toolroom", foundry5: "steamfoundry", pulley5: "pulleyworks", crate5: "crateworks", pot5: "stoneware", draw5: "drawingoffice", compass5: "compassmaker" }, stores: { iron5: "Dépôt de fer", jar5: "Dépôt de jarres", cellar5: "Cellier" },
    steps: [
      { units: "gear5 iron5 pipe5" }, { units: "tool5 jar5 thing5", toward: 30 }, { units: "foundry5 cellar5 crate5", toward: 210 },
      { units: "draw5 iron5 pulley5 thing5", toward: 300 }, { units: "pot5 cellar5 compass5", toward: 120 },
      { units: "tool5 jar5 thing5", toward: 75 }, { units: "foundry5 cellar5 crate5", toward: 255 },
      { units: "draw5 iron5 pulley5 thing5", toward: 345 }, { units: "pot5 cellar5 compass5", toward: 165 },
    ],
  },
  haul6: {
    age: 6, craft: "grow_craft6", store: "grow_store5", name: "La Cité électrique", twist: "cuts", short: "Rallume les poteaux", says: "Le courant saute : passe sur les poteaux dans l’ordre des éclairs.",
    rule: { short: "Rallume les poteaux", says: "Le courant saute : passe sur les poteaux dans l’ordre des éclairs." },
    finds: ["boots", "heart"],
    order: "c2 m2 r3 m2 x2 m3 c4 m3 r4 m4 x3 m4",
    works: { wire6: "wiremill", bulb6: "bulbworks", can6: "canworks", cannery6: "cannery", battery6: "batteryworks", crystal6: "crystalgrower", magnet6: "magnetworks", ink6: "inkmaker" }, stores: { rack6: "Grand rayonnage", cold6: "Chambre froide", vault6: "Coffre", silo6: "Silo" }, breaker: "powerplant",
    steps: [
      { units: "wire6 rack6 powerplant" }, { units: "bulb6 cold6 can6 thing6", toward: 30 }, { units: "cannery6 silo6 battery6", toward: 210 },
      { units: "crystal6 vault6 magnet6 thing6", toward: 300 }, { units: "ink6 rack6 wire6", toward: 120 },
      { units: "bulb6 cold6 can6 thing6", toward: 75 }, { units: "cannery6 silo6 battery6", toward: 255 },
      { units: "crystal6 vault6 magnet6 thing6", toward: 345 }, { units: "ink6 rack6 wire6", toward: 165 },
    ],
  },
  haul7: {
    age: 7, craft: "grow_craft7", store: "grow_store7", name: "Les Usines du ciel", twist: "drone", short: "Évite les projecteurs", says: "Un projecteur te prend un colis. Le drone t’aide toujours.",
    rule: { short: "Évite les projecteurs", says: "Un projecteur te prend un colis. Le drone t’aide toujours." },
    finds: ["jammer", "heart", "back"],
    order: "c3 f2 m3 r4 x2 m3 f4 m4 t2 m4 g4 m4",
    works: { alloyfurnace: "alloyfurnace", plasticworks: "plasticworks", hullworks: "hullworks", refinery: "refinery", circuitfab: "circuitfab", fuelplant: "fuelplant", rationplant: "rationplant" }, stores: { hangar7: "Hangar", sphere7: "Sphère", hive7: "Ruche" },
    steps: [
      { units: "alloyfurnace hangar7 plasticworks" }, { units: "hullworks sphere7 thing7", toward: 30 }, { units: "refinery hive7 thing7", toward: 210 },
      { units: "circuitfab hangar7 thing7", toward: 300 }, { units: "fuelplant sphere7 rationplant", toward: 120 },
      { units: "hullworks sphere7 thing7", toward: 75 }, { units: "refinery hive7 thing7", toward: 255 },
      { units: "circuitfab hangar7 thing7", toward: 345 }, { units: "fuelplant sphere7 rationplant", toward: 165 },
    ],
  },
};
export const HAUL_IDS = Object.keys(HAUL_PLACES) as HaulId[];
export const isHaul = (id: string): id is HaulId => id in HAUL_PLACES;

/** The last step of a map: the small huts and barns of the first ages take more of them to fill as much ground. */
export const lastOf = (id: HaulId, size: DungeonSize): number => STEPS.haul[size] + (HAUL_PLACES[id].age < 4 ? 2 : 0);

/** The kinds of its workshops and of its stores as one family, about the yard of the workshops. */
export function haulFamily(id: HaulId): Family {
  const { craft, store } = HAUL_PLACES[id], a = QUARTERS[craft], b = QUARTERS[store], courts = new Set([...Object.values(a.family.courts), ...Object.values(b.family.courts)]);
  const own = (kinds: Family["kinds"]): Record<string, SiteKind> => Object.fromEntries(Object.entries(kinds).filter(([k]) => !courts.has(k)));
  return familyWith({ ...own(b.family.kinds), ...own(a.family.kinds) }, a.family.courts, MANNERS);
}
