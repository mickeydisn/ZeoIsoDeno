/**
 * The buildings of the outposts as cut shapes (cutKit.ts). One entry of `KITS` for each people: its file
 * gives its buildings, their words and their drawings; its colours are in the palette of the outposts. Pure.
 */
import type { OutpostPeople } from "../../../building/grow/outposts/outpostConfig.ts";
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

interface Kit {
  ruins: Record<string, CutBuilding>;
  names: Record<string, string>;
  own: Record<string, CutParts>;
  joined: CutJoined;
  /** The early peoples take the whole palette of the outposts, the late ones that of outpostsLate.ts. */
  palette?: Readonly<Record<string, string>>;
}
const KITS: Record<OutpostPeople, Kit> = { reed_fishers: { ...REED_CUT, palette: OUTPOST_PALETTE }, forest_folk: { ...FOREST_CUT, palette: OUTPOST_PALETTE }, high_miners: { ...MINE_CUT, palette: OUTPOST_PALETTE }, foundry_hills: FOUNDRY_CUT, relay_station: RELAY_CUT, hidden_lab: LAB_CUT, coast_salters: { ...COAST_CUT, palette: OUTPOST_PALETTE }, dune_nomads: { ...DUNE_CUT, palette: OUTPOST_PALETTE } };

/** The cut buildings of each people. */
export const OUTPOST_CUTS = Object.fromEntries(Object.entries(KITS).map(([people, kit]) => [people, cutSet({ ...kit, palette: kit.palette ?? LATE_PALETTE })])) as unknown as Readonly<Record<OutpostPeople, CutSet>>;
