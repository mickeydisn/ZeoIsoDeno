/**
 * The "today" kit (age 9): clean white panels, orange accents and teal glass (the
 * palette of the modern house kits), tanks, columns, solar panels and robots.
 */
import { airfield } from "../forged/late/forgedSky.ts";
import { computeHall, engineHall, rationWorks, robotBase } from "../forged/late/forgedModernShops.ts";
import { circuitFab, plasticWorks } from "../forged/late/forgedModern.ts";
import { box, cyl, lumps, moved, type Piece, pieceArchetype, yard } from "./worksParts.ts";
import { oilWell, refinery } from "../forged/late/forgedOil.ts";
import { alloyFurnace, fuelPlant, hullDock, solarStation } from "../forged/late/forgedSpace.ts";
import { SPACE_PIECES } from "./todaySpace.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";




/** The apartment tower (2 x 2): five floors of balconies and a garden on the roof. */
const tower: Piece = (rng) => {
  const out: Primitive[] = [...yard(2, "concrete"), box("base", 1.35, 1.2, 0.35, 0, -0.1, 0), box("glass", 0.5, 0.03, 0.27, 0, 0.51, 0.035), box("band", 0.7, 0.2, 0.04, 0, 0.6, 0.33)];
  const floors = 5, fh = 0.44;
  for (let i = 0; i < floors; i++) {
    const z = 0.35 + i * fh;
    out.push(box("wall", 1.25, 1.1, fh, 0, -0.1, z), box(i % 2 ? "wallB" : "band", 1.3, 1.15, 0.05, 0, -0.1, z + fh - 0.05));
    for (const x of [-0.36, 0.36]) out.push(box("glass", 0.34, 0.02, 0.27, x, 0.45, z + 0.08), box("wallB", 0.46, 0.17, 0.035, x, 0.53, z + 0.04), box("glassB", 0.46, 0.02, 0.11, x, 0.605, z + 0.075));
    for (const s of [-1, 1]) for (const y of [-0.38, 0.14]) out.push(box("glass", 0.02, 0.24, 0.24, s * 0.63, y, z + 0.09));
  }
  const top = 0.35 + floors * fh;
  out.push(box("roof", 1.35, 1.2, 0.08, 0, -0.1, top), box("grass", 0.65, 0.7, 0.03, -0.22, -0.1, top + 0.08), ...lumps(["leaf"], -0.25, -0.1, 0.22, 0.25, 4, 0.1, rng).map((p) => moved([p], 0, 0, top + 0.05)[0]));
  out.push(box("wallB", 0.32, 0.32, 0.22, 0.38, -0.35, top + 0.08), cyl("iron", 0.012, 0.45, 0.4, 0.15, top + 0.08, 5));
  return out;
};

export const TODAY_PIECES: Record<string, Piece> = {
  puits_petrole: (rng, _hr, fill) => oilWell(rng, fill), raffinerie: (rng, _hr, fill) => refinery(rng, fill), plasturgie: (rng, _hr, fill) => plasticWorks(rng, fill), four_alliages: (rng, _hr, fill) => alloyFurnace(rng, fill), usine_circuits: (rng, _hr, fill) => circuitFab(rng, fill), centre_calcul: (rng, _hr, fill) => computeHall(rng, fill),
  atelier_coques: (rng, _hr, fill) => hullDock(rng, fill), atelier_moteurs: (rng, _hr, fill) => engineHall(rng, fill), usine_rations: (rng, _hr, fill) => rationWorks(rng, fill), usine_carburant: (rng, _hr, fill) => fuelPlant(rng, fill), champ_solaire: (rng, _hr, fill) => solarStation(rng, fill),
  base_robots: (rng, _hr, fill) => robotBase(rng, fill), aeroport: (rng, _hr, fill) => airfield(rng, fill), immeuble: tower, ...SPACE_PIECES,
};

export const today = pieceArchetype("today", "Today: the buildings of the contemporary age and the launch pad (age 9)", TODAY_PIECES);
