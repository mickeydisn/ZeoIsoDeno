/** The fleet (kit "boats"): the bow to the east at r = 0; no footprint, they move on the water. */
import { specs } from "./spec.ts";

export const BOATS = specs("boats", [
  ["radeau", "Radeau", 0, "Log raft", "Lashed logs and a steering oar. Moving thing."],
  ["pirogue", "Pirogue", 0, "Dugout canoe", "One hollowed trunk and a paddle. Moving thing."],
  ["barque_peche", "Barque de pêche", 0, "Fishing boat", "A small brown sail, a net and baskets of fish. Moving thing."],
  ["voilier", "Voilier marchand", 0, "Merchant ship", "Two dirty sails, a stern castle, cargo on deck. Moving thing."],
  ["peniche", "Péniche", 0, "Barge", "A tarred barge with its cabin and cargo. Moving thing."],
  ["vapeur", "Bateau à roues", 0, "Paddle steamer", "Two paddle wheels and a tall smoking funnel. Moving thing."],
  ["cargo", "Cargo", 0, "Cargo ship", "A rusty hull, containers and a crane. Moving thing."],
]);

/** The buildings of the shore, drawn by the same kit. */
export const SHORE = specs("boats", [
  ["cabane_peche", "Cabane de pêche", 3, "Fishing hut", "A plank cabin, its jetty, a drying rack and nets."],
  ["chantier_naval", "Chantier naval", 3, "Shipyard", "A hull on its slip, a timber crane and stacked logs."],
  ["ponton", "Ponton", 2, "Jetty", "Planks on posts with a lantern."],
  ["quai_pierre", "Quai de pierre", 2, "Stone quay", "Cut stones, mooring bollards and casks."],
]);
