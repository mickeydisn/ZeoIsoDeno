/** The small things that move on the map (kit "vehicle"): one cell, heading east at r = 0. */
import { specs } from "./spec.ts";

export const MOVING = specs("vehicle", [
  ["charrette", "Charrette", 0, "Horse cart", "A loaded cart and its horse. Moving thing."],
  ["peniche", "Péniche", 0, "Barge", "A tarred barge with its cabin and cargo. Moving thing."],
  ["locomotive", "Locomotive", 0, "Locomotive", "A small green steam locomotive. Moving thing."],
  ["wagon", "Wagon", 0, "Wagon", "A wooden wagon full of coal. Moving thing."],
  ["robot_porteur", "Robot porteur", 0, "Porter robot", "A little white robot carrying a crate. Moving thing."],
  ["avion", "Avion", 0, "Plane", "A small white plane with orange wing tips. Moving thing."],
]);
