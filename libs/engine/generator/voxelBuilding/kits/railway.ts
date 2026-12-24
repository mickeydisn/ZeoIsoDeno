/**
 * The "railway" kit (age 7): brick halls with glass roofs, rails on sleepers,
 * a real small locomotive at the works and the station, a stone viaduct.
 */
import { dispatchHouse, inkHouse } from "./forgedWords.ts";
import { railStation } from "./forgedRoads.ts";
import { cannery as forgedCannery, tinWorks } from "./forgedWorkshops.ts";
import { locomotive, wagon } from "./vehicles.ts";
import { box, cyl, lumps, type Piece, pieceArchetype, sized, tank, yard } from "./worksParts.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { sleeperYard, steamMill, locoWorks, wagonShop } from "./forgedRails.ts";

/** A length of track along x, centred at (x, y), its sleepers on the ground (z0). */
export function track(x: number, y: number, len: number, z0 = 0.035): Primitive[] {
  const n = Math.round(len / 0.19);
  return [
    ...Array.from({ length: n }, (_, i) => box("tar", 0.08, 0.46, 0.035, x - len / 2 + (len * (i + 0.5)) / n, y, z0)),
    box("steel", len, 0.035, 0.035, x, y - 0.14, z0 + 0.035), box("steel", len, 0.035, 0.035, x, y + 0.14, z0 + 0.035),
  ];
}

/** A stone arch between x0 and x1: voussoirs on a half circle, the wall above them up to z. */
function arch(x0: number, x1: number, width: number, z: number): Primitive[] {
  const c = (x0 + x1) / 2, r = (x1 - x0) / 2, n = 9, out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * (i + 0.5)) / n, step = (x1 - x0) / n, x = x0 + step * (i + 0.5);
    out.push({ shape: "box", size: [(Math.PI * r) / n + 0.04, width, 0.13], role: i % 2 ? "frame" : "cutB", pos: [c + Math.cos(a) * r, 0, z - r - 0.06 + Math.sin(a) * r], rot: [0, Math.PI / 2 - a, 0] });
    const top = z - r + Math.sqrt(r * r - (x - c) ** 2);
    out.push(box("cut", step, width * 0.9, Math.max(0.03, z - top), x, 0, Math.min(z - 0.03, top)));
  }
  return out;
}

/** The viaduct (5 x 5): three stone arches over a river, the track and a train on top. */
const viaduct: Piece = (rng) => {
  const out: Primitive[] = [...yard(5, "grass", 0.03), box("ballast", 1.9, 4.9, 0.012, 0, 0, 0.03), box("water", 1.5, 4.9, 0.02, 0, 0, 0.032)];
  const top = 1.75;
  for (const x of [-2.25, -0.75, 0.75, 2.25]) out.push(box("cutB", 0.34, 1.05, 0.2, x, 0, 0), box("cut", 0.24, 0.9, top - 0.62, x, 0, 0.2), box("cutB", 0.3, 0.98, 0.07, x, 0, top - 0.55));
  for (const [a, b] of [[-2.13, -0.87], [-0.63, 0.63], [0.87, 2.13]]) out.push(...arch(a, b, 0.86, top - 0.02));
  out.push(box("cutB", 4.9, 1.0, 0.14, 0, 0, top), ...track(0, 0, 4.9, top + 0.14));
  for (const s of [-1, 1]) {
    out.push(box("cut", 4.9, 0.08, 0.14, 0, s * 0.47, top + 0.14));
    for (const x of [-2.25, -0.75, 0.75, 2.25]) out.push(box("cutB", 0.16, 0.12, 0.3, x, s * 0.47, top + 0.14));
  }
  out.push(...sized(locomotive(rng), 1.15, 0.95, 0, top + 0.17), ...sized(wagon(rng), 1.05, -0.15, 0, top + 0.17), ...sized(wagon(rng), 1.05, -1.2, 0, top + 0.17));
  // the banks
  out.push(...lumps(["stone", "stoneDark"], -1.2, 1.5, 0.3, 0.7, 7, 0.12, rng), ...lumps(["leaf", "grass"], 1.7, -1.6, 0.55, 0.55, 8, 0.2, rng), ...lumps(["leaf", "grass"], -1.8, -1.6, 0.4, 0.4, 5, 0.18, rng));
  out.push(cyl("frame", 0.02, 0.9, 1.9, 1.7, 0, 5), box("red", 0.35, 0.02, 0.22, 2.08, 1.7, 0.66), ...tank(-1.9, 1.7, 0.22, 0.4, "wood", "iron"));
  return out;
};

export const RAILWAY_PIECES: Record<string, Piece> = {
  chantier_traverses: (rng, _hr, fill) => sleeperYard(rng, fill), wagonnerie: (rng, _hr, fill) => wagonShop(rng, fill), atelier_locomotives: (rng, _hr, fill) => locoWorks(rng, fill), ferblanterie: (rng, _hr, fill) => tinWorks(rng, fill), conserverie: (rng, _hr, fill) => forgedCannery(rng, fill),
  fabrique_encre: (rng, _hr, fill) => inkHouse(rng, fill), bureau_depeches: (rng, _hr, fill) => dispatchHouse(rng, fill), gare: (rng, _hr, fill) => railStation(rng, fill), moulin_vapeur: (rng, _hr, fill) => steamMill(rng, fill), viaduc: viaduct,
};

export const railway = pieceArchetype("railway", "Railway: the buildings of the railway age (age 7)", RAILWAY_PIECES);
