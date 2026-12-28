/**
 * The scenario of the proposal page: every input is editable on the page, and every default is the proposal (not a
 * rule of the game). Pure.
 */

export interface Scenario {
  /** Beds (persons) a city holds at most. */
  cityCap: number;
  /** Workplaces (buildings) a quarter holds at most. */
  workplacesPerQuarter: number;
  /** Multiplier of every consumption rate below (food, household goods, upkeep, vials). */
  demandFactor: number;
  /** Tiles between two cities (the link time grows with it). */
  distance: number;
  /** Occupancy target of the cities (the solved demand factor fills them to this). */
  occupancy: number;
  /** Speed of a person one tier off the job (0.5 = half speed): reported, not fed back into the loads. */
  malus: number;
  /** Largest tier gap that still works (1 = one tier off). */
  maxGap: number;
  /** Network bonus: speed of each distinct good imported by a city, and its cap. */
  networkStep: number;
  networkMax: number;
  /** Food eaten by each inhabitant, a minute (today: one piece per 180 s = 0.33). */
  foodRate: number;
  /** Household good used by each inhabitant of tier 2 and more, a minute. */
  goodsRate: number;
  /** Upkeep piece used by each workplace of the age (tier 2 and more), a minute. */
  upkeepRate: number;
  /** Vials each school eats, a minute, for each colour of the age. */
  vialRate: number;
  /** Schools (all in the first city). */
  schools: number;
  /** Quarter bonuses, proposed: food eaten less in a market quarter, faster smelting in a smoke quarter, faster fishing by the water. */
  marketFoodCut: number;
  smokeBonus: number;
  waterBonus: number;
  /** Quarter bonus of the craft quarter (existing): workshops faster. */
  craftBonus: number;
}

export const DEFAULT_SCENARIO: Scenario = {
  cityCap: 60,
  workplacesPerQuarter: 6,
  demandFactor: 1,
  distance: 20,
  occupancy: 0.75,
  malus: 0.5,
  maxGap: 1,
  networkStep: 0.03,
  networkMax: 0.15,
  foodRate: 0.33,
  goodsRate: 0.05,
  upkeepRate: 0.2,
  vialRate: 1,
  schools: 1,
  marketFoodCut: 0.15,
  smokeBonus: 0.15,
  waterBonus: 0.1,
  craftBonus: 0.1,
};

/** The numeric inputs of the scenario, in the order of the form. */
export const SCENARIO_NUMBERS: (keyof Scenario)[] = [
  "cityCap",
  "workplacesPerQuarter",
  "demandFactor",
  "distance",
  "occupancy",
  "malus",
  "maxGap",
  "networkStep",
  "networkMax",
  "foodRate",
  "goodsRate",
  "upkeepRate",
  "vialRate",
  "schools",
  "marketFoodCut",
  "smokeBonus",
  "waterBonus",
  "craftBonus",
];
