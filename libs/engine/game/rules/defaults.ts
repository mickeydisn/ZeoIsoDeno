/** The numbers and texts of a rules file's settings when it says nothing. */
import type { PathKinds } from "../roads/roads.ts";
import { type Settings } from "../types.ts";

export const DEFAULT_SETTINGS: Settings = {
  bagSize: 12,
  harvestReach: 2.2,
  placeReach: 6,
  tableReach: 3,
  workReach: 3,
  gestureSeconds: 0.8,
  citizenSpeed: 1.2,
  pathKinds: {} as PathKinds,
  carry: 4,
  dropSeconds: 1,
  arrivalFirst: 8,
  arrivalEvery: 120,
  appealCap: 0.3,
  arrivalDistance: 24,
  windowSeconds: 60,
  history: { step: 60, fine: 3600, group: 1800 },
  bridgeMax: 16,
  teachSeconds: 6,
  mealSeconds: 180,
  dayMinutes: 24,
  monthDays: 1,
  startMonth: 3,
  startHour: 9,
  winterRegrow: 1.6,
  monthNames: ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"],
  seasonNames: ["Printemps", "Été", "Automne", "Hiver"],
  names: ["Ama", "Tolo"],
  // machines
  upgradeBack: 0.5,
  fuelCap: 10,
  underMax: 4,
  beltPerMin: 480,
  beltPower: 1,
};
