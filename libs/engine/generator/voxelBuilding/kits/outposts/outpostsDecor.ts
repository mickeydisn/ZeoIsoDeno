/**
 * The courts and ornaments of the outposts: blocks one file and one entry for each people. The files of the
 * outposts (building/grow/outposts/<people>.json) say which stand in one. Pure.
 */
import type { VillagePeople } from "../../../building/grow/outposts/outpostConfig.ts";
import type { Primitive, Rng } from "../homes/homesTools.ts";
import { COAST_DECOR } from "./decor/outpostsDecorCoast.ts";
import { DUNE_DECOR } from "./decor/outpostsDecorDune.ts";
import { FOREST_DECOR } from "./decor/outpostsDecorForest.ts";
import { FOUNDRY_DECOR } from "./decor/outpostsDecorFoundry.ts";
import { LAB_DECOR } from "./decor/outpostsDecorLab.ts";
import { MINE_DECOR } from "./decor/outpostsDecorMine.ts";
import { REED_DECOR } from "./decor/outpostsDecorReed.ts";
import { RELAY_DECOR } from "./decor/outpostsDecorRelay.ts";
import { OCHRE_DECOR } from "./decor/outpostsDecorOchre.ts";
import { RIVER_DECOR } from "./decor/outpostsDecorRiver.ts";
import { RIDGE_DECOR } from "./decor/outpostsDecorRidge.ts";
import { ORCHARD_DECOR } from "./decor/outpostsDecorOrchard.ts";
import { HARBOUR_DECOR } from "./decor/outpostsDecorHarbour.ts";
import { CAPE_DECOR } from "./decor/outpostsDecorCape.ts";

export interface Decor {
  id: string;
  name: string;
  /** Its footprint in tiles. */
  w: number;
  h: number;
  /** About the middle of its footprint, fronts to -y. */
  draw: (rng: Rng) => Primitive[];
}

export const OUTPOST_DECOR: Readonly<Record<VillagePeople, readonly Decor[]>> = {
  ochre_folk: OCHRE_DECOR, river_camp: RIVER_DECOR, ridge_shepherds: RIDGE_DECOR, orchard_vale: ORCHARD_DECOR, harbour_canners: HARBOUR_DECOR, wind_cape: CAPE_DECOR,
  reed_fishers: REED_DECOR, forest_folk: FOREST_DECOR, high_miners: MINE_DECOR, coast_salters: COAST_DECOR, dune_nomads: DUNE_DECOR, foundry_hills: FOUNDRY_DECOR, relay_station: RELAY_DECOR, hidden_lab: LAB_DECOR };
