/**
 * The courts and ornaments of the outposts: blocks one file and one entry for each people. The files of the
 * outposts (building/grow/outposts/<people>.json) say which stand in one. Pure.
 */
import type { OutpostPeople } from "../../../building/grow/outposts/outpostConfig.ts";
import type { Primitive, Rng } from "../homes/homesTools.ts";
import { COAST_DECOR } from "./decor/outpostsDecorCoast.ts";
import { DUNE_DECOR } from "./decor/outpostsDecorDune.ts";
import { FOREST_DECOR } from "./decor/outpostsDecorForest.ts";
import { FOUNDRY_DECOR } from "./decor/outpostsDecorFoundry.ts";
import { LAB_DECOR } from "./decor/outpostsDecorLab.ts";
import { MINE_DECOR } from "./decor/outpostsDecorMine.ts";
import { REED_DECOR } from "./decor/outpostsDecorReed.ts";
import { RELAY_DECOR } from "./decor/outpostsDecorRelay.ts";

export interface Decor {
  id: string;
  name: string;
  /** Its footprint in tiles. */
  w: number;
  h: number;
  /** About the middle of its footprint, fronts to -y. */
  draw: (rng: Rng) => Primitive[];
}

export const OUTPOST_DECOR: Readonly<Record<OutpostPeople, readonly Decor[]>> = { reed_fishers: REED_DECOR, forest_folk: FOREST_DECOR, high_miners: MINE_DECOR, coast_salters: COAST_DECOR, dune_nomads: DUNE_DECOR, foundry_hills: FOUNDRY_DECOR, relay_station: RELAY_DECOR, hidden_lab: LAB_DECOR };
