/**
 * The "railway" kit (age 7): brick halls with glass roofs, rails on sleepers,
 * the works.
 */
import { dispatchHouse, inkHouse } from "../forged/late/forgedWords.ts";
import { cannery as forgedCannery, tinWorks } from "../forged/late/forgedWorkshops.ts";
import { box, type Piece, pieceArchetype, yard } from "./worksParts.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { sleeperYard, steamMill } from "../forged/late/forgedRails.ts";

/** A length of track along x, centred at (x, y), its sleepers on the ground (z0). */
export function track(x: number, y: number, len: number, z0 = 0.035): Primitive[] {
  const n = Math.round(len / 0.19);
  return [
    ...Array.from({ length: n }, (_, i) => box("tar", 0.08, 0.46, 0.035, x - len / 2 + (len * (i + 0.5)) / n, y, z0)),
    box("steel", len, 0.035, 0.035, x, y - 0.14, z0 + 0.035), box("steel", len, 0.035, 0.035, x, y + 0.14, z0 + 0.035),
  ];
}

export const RAILWAY_PIECES: Record<string, Piece> = {
  chantier_traverses: (rng, _hr, fill) => sleeperYard(rng, fill), ferblanterie: (rng, _hr, fill) => tinWorks(rng, fill), conserverie: (rng, _hr, fill) => forgedCannery(rng, fill),
  fabrique_encre: (rng, _hr, fill) => inkHouse(rng, fill), bureau_depeches: (rng, _hr, fill) => dispatchHouse(rng, fill), moulin_vapeur: (rng, _hr, fill) => steamMill(rng, fill),
};

export const railway = pieceArchetype("railway", "Railway: the buildings of the railway age (age 7)", RAILWAY_PIECES);
