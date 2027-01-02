/**
 * The "signal" kit (age 8): copper, coils and insulators, poles with wires, bulbs
 * that glow, and a tall lattice antenna. Brick gives way to white walls.
 */
import { bulbHall, powerPole } from "../forged/late/forgedWords.ts";
import { radioLab, tapeStudio } from "../forged/late/forgedWorkshops.ts";
import { wireMill } from "../forged/late/forgedModern.ts";
import { powerPlant } from "../forged/late/forgedPlants.ts";
import { box, crate, cyl, disc, hall, heaped, lattice, type Piece, pieceArchetype, pipe, rod, yard } from "./worksParts.ts";
import type { Primitive, } from "../../../../asset/voxelEnv/types.ts";
import { crystalDome, magnetPress, dynamoHall, batteryVats } from "../forged/late/forgedPower.ts";

/** The street lamp (1 x 1). */
const streetlamp: Piece = () => [
  cyl("ironB", 0.14, 0.09, 0, 0, 0, 8), cyl("iron", 0.045, 1.25, 0, 0, 0.09, 8, 0.03), cyl("brass", 0.065, 0.05, 0, 0, 0.75, 8),
  box("iron", 0.34, 0.03, 0.03, 0, 0, 1.12),
  cyl("ironB", 0.09, 0.05, 0, 0, 1.34, 6, 0.12), cyl("lamp", 0.12, 0.2, 0, 0, 1.39, 6, 0.16), cyl("ironB", 0.2, 0.1, 0, 0, 1.59, 6, 0.03), cyl("brass", 0.025, 0.08, 0, 0, 1.69, 6),
];

/** A dish aerial tilted to the south. */
const dish = (x: number, y: number, z: number, r: number): Primitive[] => [
  { shape: "lathe", sides: 12, role: "wall", pos: [x, y, z], rot: [-0.75, 0, 0], profile: [[0.02, 0], [r * 0.6, r * 0.12], [r, r * 0.38]] },
  rod([x, y, z], [x, y + r * 0.55, z + r * 0.6], 0.012, 0.012, "iron", 4), box("band", 0.06, 0.06, 0.06, x, y + r * 0.55, z + r * 0.57),
  cyl("iron", 0.03, z, x, y, 0, 6),
];

const coldroom: Piece = (_rng, _hr, fill) => {
  const out: Primitive[] = [
    ...yard(3, "paving"),
    box("wall", 2.3, 1.5, 0.95, -0.15, -0.45, 0.03), box("glassB", 2.34, 1.54, 0.1, -0.15, -0.45, 0.7), box("wallB", 2.38, 1.58, 0.1, -0.15, -0.45, 0.98),
    box("iron", 0.62, 0.05, 0.72, -0.5, 0.32, 0.03), box("rivet", 0.5, 0.06, 0.62, -0.5, 0.33, 0.06), box("ironB", 0.04, 0.09, 0.16, -0.32, 0.34, 0.3),
  ];
  // the great snowflake on the roof
  for (let i = 0; i < 3; i++) out.push(box("blue", 1.25, 0.11, 0.05, -0.15, -0.45, 1.08 + i * 0.004, (i * Math.PI) / 3));
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3, x = -0.15 + Math.cos(a) * 0.42, y = -0.45 + Math.sin(a) * 0.42;
    out.push(box("blue", 0.3, 0.08, 0.05, x, y, 1.09, a + 0.9), box("blue", 0.3, 0.08, 0.05, x, y, 1.095, a - 0.9));
  }
  out.push(box("iron", 0.35, 0.6, 0.45, 1.22, -0.55, 0.03), disc("dark", 1.22, -0.24, 0.27, 0.13, 0.02), ...pipe([1.22, -0.8, 0.45], [1.0, -0.8, 0.8], 0.05, "rivet"));
  out.push(...[0, 1, 2].map((i) => box("ice", 0.28, 0.28, 0.24, -1.15 + i * 0.3, 0.75 + (i % 2) * 0.1, 0.035, i * 0.4)));
  out.push(...heaped(10, fill, (i) => crate(0.25 + (i % 4) * 0.3, 0.65 + (Math.floor(i / 4) % 2) * 0.36, 0.035 + Math.floor(i / 8) * 0.2, 0.25, i % 2 ? "plank" : "plankPale")));
  return out;
};

/** The antenna (4 x 4): a tall red and white lattice mast, rings of waves, dishes, guy wires. */
const antenna: Piece = () => {
  const out: Primitive[] = [...yard(4, "paving"), ...hall(-1.1, 1.0, 1.3, 0.8, 0.6, { wall: "wall", roof: "flat" })];
  const stages: [number, number, number, string][] = [[0.06, 0.85, 0.55, "red"], [1.45, 0.55, 0.36, "wall"], [2.75, 0.36, 0.2, "red"], [3.9, 0.2, 0.08, "wall"]];
  stages.forEach(([z, b, t, role], i) => {
    const h = (i < 3 ? stages[i + 1][0] : 4.9) - z;
    out.push(...lattice(0, -0.1, z, h, b, t, role, 2, 0.04), box("iron", t * 2 + 0.18, t * 2 + 0.18, 0.05, 0, -0.1, z + h - 0.03));
  });
  out.push(cyl("iron", 0.025, 0.6, 0, -0.1, 4.9, 6), cyl("blink", 0.09, 0.14, 0, -0.1, 5.45, 8));
  // the waves going out from the top
  for (const [r, z] of [[0.55, 5.15], [0.85, 5.3]]) {
    for (let i = 0; i < 16; i++) {
      if (i % 8 === 3 || i % 8 === 4) continue;
      const a = (i / 16) * Math.PI * 2;
      out.push(box("glassB", 0.05, r * 0.3, 0.05, Math.cos(a) * r, -0.1 + Math.sin(a) * r, z, a));
    }
  }
  out.push(...dish(1.15, 0.9, 0.7, 0.55), ...dish(1.35, -1.25, 0.45, 0.38));
  for (const [x, y] of [[-1.85, -1.85], [1.85, -1.85], [-1.85, 1.85], [1.85, 1.85]]) out.push(box("stoneDark", 0.2, 0.2, 0.16, x, y, 0), rod([x, y, 0.1], [0, -0.1, 3.9], 0.007, 0.007, "dark", 3));
  return out;
};

export const SIGNAL_PIECES: Record<string, Piece> = {
  trefilerie: (rng, _hr, fill) => wireMill(rng, fill), aimanterie: (rng, _hr, fill) => magnetPress(rng, fill), atelier_dynamos: (rng, _hr, fill) => dynamoHall(rng, fill), centrale: (rng, _hr, fill) => powerPlant(rng, fill), poteau: powerPole, serre_cristaux: (rng, _hr, fill) => crystalDome(rng, fill),
  lamperie: (rng, _hr, fill) => bulbHall(rng, fill), lampadaire: streetlamp, fabrique_batteries: (rng, _hr, fill) => batteryVats(rng, fill), laboratoire_radio: (rng, _hr, fill) => radioLab(rng, fill), studio: (rng, _hr, fill) => tapeStudio(rng, fill), chambre_froide: coldroom, antenne: antenna,
};

export const signal = pieceArchetype("signal", "Signal: the buildings of the age of the signal (age 8)", SIGNAL_PIECES);
