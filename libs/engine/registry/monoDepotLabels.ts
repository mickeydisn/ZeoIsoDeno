/** The drawings of the monorail depot (monorailDepot.ts), in the order of its album, each with the height units it is cut in. Pure. */

export const DEPOT_DRAWINGS = [
  // the floor and the track, the end wall (-x), the front with its door (+x), the two sides, the roof
  "depot_sol_00:0 depot_sol_10:0 depot_sol_20:0 depot_sol_01:0 depot_sol_11:0 depot_sol_21:0",
  "depot_bout_00:012 depot_bout_01:012",
  "depot_avant_20:012 depot_avant_21:012",
  "depot_droite_00:01 depot_droite_10:01 depot_droite_20:01",
  "depot_gauche_01:01 depot_gauche_11:01 depot_gauche_21:01",
  "depot_toit_00:12 depot_toit_10:12 depot_toit_20:12 depot_toit_01:12 depot_toit_11:12 depot_toit_21:12",
].join(" ");
