/**
 * Age 5, the caravans: the workshops that fill them (pulleys, compasses, crates, charts, cheese, fruit,
 * preserves). Kit "ages"; the drawings are in forgedMakers.ts and forgedCarriers.ts. All 3 x 3.
 */
import type { AgePiece } from "../drawing/ageTools.ts";
import { crateShop, potCannery, pulleyShop } from "../forged/forgedCarriers.ts";
import { cheeseHouse, compassHouse, mapHouse, orchardPress } from "../forged/forgedMakers.ts";

const at = (draw: (rng: Parameters<AgePiece>[0], fill: number) => ReturnType<AgePiece>): AgePiece => (rng, _hr, fill) => draw(rng, fill);

export const CARAVANS: Record<string, AgePiece> = { poulieur: at(pulleyShop), boussolier: at(compassHouse), caisserie: at(crateShop), cartographe: at(mapHouse), fromagerie: at(cheeseHouse), verger: at(orchardPress), conserverie_gres: at(potCannery) };
