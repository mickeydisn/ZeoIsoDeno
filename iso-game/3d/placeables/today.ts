/** Age 9, the contemporary age (kit "today"). The rocket is a moving thing: it leaves the pad at the launch. */
import { specs } from "./spec.ts";

export const TODAY = specs("today", [
  ["puits_petrole", "Puits de pétrole", 3, "Oil well", "Age 9: a yellow pumpjack with its horse head, a tank, oil drums (fill). 3 x 3."],
  ["raffinerie", "Raffinerie", 3, "Refinery", "Age 9: distillation columns, a flare, a tank, drums (fill). 3 x 3."],
  ["plasturgie", "Plasturgie", 3, "Plastic works", "Age 9: a hopper, a moulding machine, big coloured blocks (fill). 3 x 3."],
  ["four_alliages", "Four à alliages", 3, "Alloy furnace", "Age 9: a white arc furnace with three electrodes, bright ingots (fill). 3 x 3."],
  ["usine_circuits", "Usine de circuits", 3, "Circuit factory", "Age 9: a white factory with a great circuit board on its roof, boards (fill). 3 x 3."],
  ["centre_calcul", "Centre de calcul", 3, "Data centre", "Age 9: server racks with little lights, a great chip on the roof, chips (fill). 3 x 3."],
  ["atelier_coques", "Atelier des coques", 3, "Hull works", "Age 9: a great curved hull on its cradle, a robot arm welding, plates (fill). 3 x 3."],
  ["atelier_moteurs", "Atelier des moteurs", 3, "Engine works", "Age 9: a rocket engine under a yellow gantry, small engines (fill). 3 x 3."],
  ["usine_rations", "Usine à rations", 3, "Ration plant", "Age 9: a conveyor of packs, a giant ration box with its apple, packs (fill). 3 x 3."],
  ["usine_carburant", "Usine de carburant", 3, "Rocket fuel plant", "Age 9: two round white tanks with orange belts, pipes, red cylinders (fill). 3 x 3."],
  ["champ_solaire", "Champ solaire", 3, "Solar farm", "Age 9: three rows of tilted blue panels on grass. 3 x 3."],
  ["base_robots", "Base des robots", 3, "Robot base", "Age 9: a six sided pad, a relay tower, charging docks and little robots. 3 x 3."],
  ["aeroport", "Aéroport", 5, "Airport", "Age 9: a runway strip, a hangar, a control tower, a plane. 5 x 5."],
  ["immeuble", "Immeuble", 2, "Apartment tower", "Age 9: five floors of balconies, a garden on the roof. 2 x 2."],
  ["pas_de_tir", "Pas de tir", 5, "Launch pad", "Age 9 monument in 5 stages (fill 0, 25, 50, 75, 100): slab, tower, fuel tanks, rocket body, rocket ready. 5 x 5."],
  ["fusee", "Fusée", 0, "Rocket", "The rocket alone, as it leaves the pad. Moving thing."],
]);
