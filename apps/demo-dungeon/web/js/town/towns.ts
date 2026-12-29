/**
 * The twenty-eight towns of « Ma belle ville »: the four families of quarters of the game, at each of its seven ages. The
 * blocks and the drawings are those of the game (grow/quarters/*.json), what they give is read in its rules
 * (iso-config/game-rules); which ones are dealt here is of this page alone. Pure data.
 */
import type { DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { Family } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import { MANNERS } from "../fire/quarters.ts";
import type { GameId } from "../meta/places.ts";

export type Trade = "home" | "store" | "craft" | "research";
type Age = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type TownId = `${Trade}${Age}`;
export interface TownConf {
  trade: Trade;
  age: Age;
  name: string;
  says: string;
  /** Its drawings (grow/quarters), and the build of the rules its blocks are of. */
  from: string;
  rules: string;
  /** The blocks that are dealt, by their names in the rules. */
  pool: string;
  /** The colours of the ground about it, one of game/groundSets.ts. */
  ground: string;
}

/** The families, what each is called, and the game whose places open its towns: the place of a rank opens the town of that age. */
export const TRADES: Record<Trade, { name: string; short: string; game: Exclude<GameId, "town">; what: string }> = {
  home: { name: "Les maisons", short: "Maisons", game: "dungeon", what: "logements" },
  store: { name: "Le stockage", short: "Stockage", game: "mission", what: "réserves" },
  craft: { name: "Les ateliers", short: "Ateliers", game: "haul", what: "ateliers" },
  research: { name: "Le savoir", short: "Savoir", game: "fire", what: "salles du savoir" },
};
export const TRADE_IDS = Object.keys(TRADES) as Trade[];
const GROUNDS = ["", "forest_folk", "reed_fishers", "high_miners", "coast_salters", "foundry_hills", "relay_station", "launchsite"];

/** By age: the name, a line, the blocks; and the quarter it is taken from when it is not that of its age. */
const LIST: Record<Trade, [string, string, string, string?][]> = {
  home: [
    ["Le Hameau de huttes", "Quelques huttes autour d’un feu", "hut oval twin longhut patch shade thing1"],
    ["Le Village de rondins", "Des chalets, un puits, des vergers", "cabin2 lodge2 hall2 porch2 garden2 orchard2 thing2"],
    ["Le Bourg à colombages", "Des tourelles et des toits de tuiles", "wing3 house3 work3 gate3 turret3 orchard3 thing3 porch2 garden2"],
    ["La Cité de pierre", "Des terrasses et des toits d’ardoise", "town4 step4 tall4 gate4 terrace4 turret4 cafe4 garden4 thing4"],
    ["Le Quartier de brique", "Des lofts, des verrières, des cafés", "loft5 brick5 block5 corner5 gate5 winter5 lift5 cafe5 cab5 garden5 thing5"],
    ["Les Jardins suspendus", "Des tours courbes couvertes de vert", "ring6 wave6 prow6 hive6 twin6 gate6 lift6 winter6 bistro6 pods6 spire6 bubble6 tram6 garden6 play6 cinema6 thing6"],
    ["Les Jardins du ciel", "Vivre au-dessus des nuages", "tower court7 greens7 shuttle7 pool7 thing7"],
  ],
  store: [
    ["Le Dépôt du clan", "Des réserves autour d’une cour", "reserve yard bench well"],
    ["Les Greniers", "Le grain au sec, les porteurs au relais", "stock reserve granary relay yard bench lamp well trade pit shed2"],
    ["L’Entrepôt de pierre", "Des halles, des caves voûtées", "stock reserve granary timber strong barn relay yard bench lamp well trade pit shed2", "store3 grow_stone"],
    ["Les Magasins de la cité", "Un grand marché et ses grues", "timber strong barn market salt ware relay yard bench lamp well trade crane4 pit shed2"],
    ["Les Grands Entrepôts", "Le quai où tout arrive", "dock5 gate5 sort5 cellar5 iron5 jar5 load5 relay5 scale5 crane5 caravanserai thing5"],
    ["Le Hub automatique", "Des robots, du froid, des silos", "rack6 cold6 vault6 silo6 freight6 robot6 silos6 cool6 signal6 gate5 scale5 station gadget6", "store5 grow_store5"],
    ["Le Port du ciel", "Des sphères et des pistes", "hangar7 sphere7 hive7 robothub airport apron7 lounge7 thing7"],
  ],
  craft: [
    ["Le Camp d’artisans", "La pierre plate et le foyer", "slab hearth yard worker school1"],
    ["La Cour des artisans", "Bois, corde, pierre et métal", "carpenter ropewalk stonecutter loom kiln grinder tarpit smelter engraver yard worker"],
    ["La Manufacture", "Une roue à eau pour tous", "smelter forge framer bakery waterwheel alchemist yard worker"],
    ["Les Ateliers de la cité", "Le verre, le papier, l’acier", "paper4 book4 sand4 salt4 cone4 steel4 mill4 hall4 canteen4 thing4"],
    ["Les Ateliers de la vapeur", "Tout tourne, tout fume", "foundry5 rail5 boiler5 tool5 gear5 pipe5 engine5 compass5 pulley5 crate5 pot5 gate5 map5 draw5 greatforge hall5 canteen5 thing5"],
    ["La Cité électrique", "Des fils, des lampes, des moteurs", "ink6 sleeper6 can6 wagon6 loco6 mill6 cannery6 wire6 magnet6 dynamo6 crystal6 bulb6 battery6 power6 hangar6 draw5 hall6 canteen6 thing6"],
    ["Les Usines du ciel", "Tout pour la fusée", "refinery plasticworks circuitfab alloyfurnace hullworks engineworks fuelplant rationplant solarfarm arms7 hall7 canteen7 thing7"],
  ],
  research: [
    ["Le Cercle des anciens", "On raconte, on regarde les étoiles", "elder niche rack stars hides thing1 totem"],
    ["La Maison du savoir", "Les premières tablettes", "elder long inks niche tablets tower gallery2 thing2 hall"],
    ["Le Scriptorium", "Des livres et un beffroi", "elder long script alchemy loft library desks herbs gallery3 thing3 belfry"],
    ["L’Académie", "Des coupoles et un observatoire", "long script wing alchemy library dome scope theatre glass gallery4 thing4 observatory"],
    ["Le Quartier des sciences", "Des serres et un grand phare", "study5 gate5 calc5 press5 plans5 light5 basin5 palm5 read5 gallery4 thing5 lighthouse"],
    ["Le Centre des ondes", "La radio, le calcul, l’antenne", "lab6 wire6 radio6 tape6 brain6 volt6 sky6 read5 gallery4 gadget6 antenna", "research5 grow_research5"],
    ["Le Quartier de la fusée", "Un pas de tir au bout de la rue", "study7 chiplab memory7 control7 radar7 gym7 garden7 thing7 launchpad"],
  ],
};
export const TOWNS = Object.fromEntries(TRADE_IDS.flatMap((trade) => LIST[trade].map(([name, says, pool, other], i): [TownId, TownConf] => {
  const age = i + 1 as Age, [from, rules] = other?.split(" ") ?? [`${trade}${age}`, `grow_${trade}${age}`];
  return [`${trade}${age}`, { trade, age, name, says, pool, from: `grow_${from}`, rules, ground: GROUNDS[age] }];
}))) as Record<TownId, TownConf>;
export const TOWN_IDS = Object.keys(TOWNS) as TownId[];
export const isTown = (id: string): id is TownId => id in TOWNS;
/** The blocks one builds, by the size asked. */
export const TURNS: Record<DungeonSize, number> = { small: 10, medium: 14, large: 18 };

export const townFamily = (id: TownId): Family => ({ ...QUARTERS[TOWNS[id].from].family, manners: MANNERS });
/** The court of a store is named otherwise in its rules. */
export const targetOf = (id: TownId, target: string): string => target === "FP" ? `patio${QUARTERS[TOWNS[id].from].age}` : target;
