/**
 * The buildings of the outposts as cut shapes (cutKit.ts). One entry of `KITS` for each people: its file
 * gives its buildings, their words and their drawings; its colours are in the palette of the outposts. Pure.
 */
import type { VillagePeople } from "../../../building/grow/outposts/outpostConfig.ts";
import { type CutBuilding, type CutJoined, type CutParts, cutSet, type CutSet } from "../drawing/cutKit.ts";
import { FOUNDRY_CUT } from "./cut/outpostsCutFoundry.ts";
import { FOREST_CUT } from "./cut/outpostsCutForest.ts";
import { REED_CUT } from "./cut/outpostsCutReed.ts";
import { OUTPOST_PALETTE } from "./outposts.ts";
import { COAST_CUT } from "./cut/outpostsCutCoast.ts";
import { DUNE_CUT } from "./cut/outpostsCutDune.ts";
import { MINE_CUT } from "./cut/outpostsCutMine.ts";
import { LAB_CUT } from "./cut/outpostsCutLab.ts";
import { RELAY_CUT } from "./cut/outpostsCutRelay.ts";
import { LATE_PALETTE } from "./outpostsLate.ts";

import { OCHRE_CUT } from "./cut/outpostsCutOchre.ts";
import { RIVER_CUT } from "./cut/outpostsCutRiver.ts";
import { RIDGE_CUT } from "./cut/outpostsCutRidge.ts";
import { ORCHARD_CUT } from "./cut/outpostsCutOrchard.ts";
import { HARBOUR_CUT } from "./cut/outpostsCutHarbour.ts";
import { CAPE_CUT } from "./cut/outpostsCutCape.ts";

interface Kit {
  ruins: Record<string, CutBuilding>;
  names: Record<string, string>;
  own: Record<string, CutParts>;
  joined: CutJoined;
  /** The early peoples take the whole palette of the outposts, the late ones that of outpostsLate.ts. */
  palette?: Readonly<Record<string, string>>;
}
/** A people of the game alone: the palette of the outposts, and what its own file adds. */
const own = (kit: Kit): Kit => ({ ...kit, palette: { ...OUTPOST_PALETTE, ...kit.palette } });
const KITS: Record<VillagePeople, Kit> = {
  ochre_folk: own(OCHRE_CUT),
  river_camp: own(RIVER_CUT),
  ridge_shepherds: own(RIDGE_CUT),
  orchard_vale: own(ORCHARD_CUT),
  harbour_canners: own(HARBOUR_CUT),
  wind_cape: own(CAPE_CUT),
  reed_fishers: { ...REED_CUT, palette: OUTPOST_PALETTE }, forest_folk: { ...FOREST_CUT, palette: OUTPOST_PALETTE }, high_miners: { ...MINE_CUT, palette: OUTPOST_PALETTE }, foundry_hills: FOUNDRY_CUT, relay_station: RELAY_CUT, hidden_lab: LAB_CUT, coast_salters: { ...COAST_CUT, palette: OUTPOST_PALETTE }, dune_nomads: { ...DUNE_CUT, palette: OUTPOST_PALETTE } };

/** The cut buildings of each people. */
export const OUTPOST_CUTS = Object.fromEntries(Object.entries(KITS).map(([people, kit]) => [people, cutSet({ ...kit, palette: kit.palette ?? LATE_PALETTE })])) as unknown as Readonly<Record<VillagePeople, CutSet>>;
