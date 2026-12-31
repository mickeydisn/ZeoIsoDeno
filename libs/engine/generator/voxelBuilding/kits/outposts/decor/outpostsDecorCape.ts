/**
 * The yards of the wind cape, about the middle of their tiles: x from -w/2 to w/2, y from -h/2 to h/2, fronts to -y. Pure.
 */
import { box, cyl, flat, type Primitive, rod, type Rng, type Vec3 } from "../../homes/homesTools.ts";
import type { Decor } from "../outpostsDecor.ts";
import { lattice, pipe } from "../outpostsLate.ts";
import { dome, dot, face, type P, patch, range, ribs, ring } from "../cut/outpostsCutShell.ts";
import { lamp, rotor, turbine } from "../styles/outpostsStyleCape.ts";

const turf = (w: number, h: number, rng: Rng): P => [...patch("cpGrass", w, h, rng), ...range(w * h * 7).map((i) => flat(i % 3 ? "cpGrassB" : "cpConcB", 0.05 + rng() * 0.08, 0.009 + i * 0.0001, 0.004, 7, (rng() - 0.5) * (w - 0.4), (rng() - 0.5) * (h - 0.4)))];
const slab = (w: number, h: number, x = 0, y = 0): P => [box("cpConcB", w + 0.08, h + 0.08, 0.03, x, y, 0), box("cpConc", w, h, 0.03, x, y, 0.025)];

const greatTurbine = (rng: Rng): P => {
  const out = [...turf(3, 3, rng), cyl("cpConcB", 1.05, 0.08, 0, 0, 0, 16), cyl("cpConc", 0.82, 0.14, 0, 0, 0.08, 16), cyl("cpWhiteB", 0.42, 0.3, 0, 0, 0.22, 14)];
  out.push(cyl("cpShade", 0.3, 3.9, 0, 0, 0.22, 16, 0.13), ring("cpRed", 0.25, 0, 0, 0.9, 0.16, 16), box("cpDark", 0.2, 0.05, 0.34, 0, -0.4, 0.22), dot("cpLamp", 0, -0.42, 0.68, 0.06));
  out.push(box("cpWhite", 0.46, 0.9, 0.4, 0, 0.15, 4.08), box("cpRed", 0.48, 0.3, 0.1, 0, 0.35, 4.2), box("cpSteel", 0.3, 0.3, 0.06, 0, 0.4, 4.48), dot("cpRed", 0, 0.45, 4.6, 0.06), ...rotor(0, -0.34, 4.28, 1.75, Math.PI / 2 + 0.25));
  out.push(...slab(0.6, 0.5, 1.05, -0.95), box("cpWhiteB", 0.46, 0.34, 0.42, 1.05, -0.95, 0.05), box("cpLamp", 0.2, 0.02, 0.12, 1.05, -1.13, 0.25), ...pipe([[0.82, -0.95, 0.06], [0.2, -0.5, 0.06]], 0.035, "cpDark"), ...lamp(-1.2, -1.2, 0.75), ...lamp(1.25, 1.2, 0.75), ...lamp(-1.25, 1.15, 0.75));
  return out;
};
const smallTurbines = (rng: Rng): P => [...turf(2, 2, rng), ...turbine(-0.45, 0.45, 1.75, 0.62, 0.3), ...turbine(0.55, 0.05, 1.3, 0.52, 1.2), ...turbine(-0.3, -0.55, 0.85, 0.4, 0.8)];
const batteries = (rng: Rng): P => {
  const out = [...turf(2, 2, rng), ...slab(1.7, 1.6)];
  for (const y of [-0.45, 0.35]) for (const x of [-0.52, 0, 0.52]) out.push(box("cpWhite", 0.42, 0.56, 0.62, x, y, 0.05), box("cpDark", 0.44, 0.58, 0.06, x, y, 0.67), box("cpGreen", 0.06, 0.02, 0.34, x + 0.11, y - 0.29, 0.2), box("cpShade", 0.18, 0.02, 0.44, x - 0.07, y - 0.29, 0.14), cyl("cpCopper", 0.05, 0.09, x, y, 0.73, 8));
  out.push(...pipe([[-0.52, -0.45, 0.84], [0.52, -0.45, 0.84]], 0.028, "cpDark"), ...pipe([[-0.52, 0.35, 0.84], [0.52, 0.35, 0.84]], 0.028, "cpDark"), ...lamp(0.78, -0.78, 0.6));
  return out;
};
const solar = (rng: Rng): P => {
  const out = [...turf(2, 2, rng)];
  for (const y of [-0.55, 0.1, 0.75]) {
    out.push(...[-0.7, 0, 0.7].map((x) => rod([x, y, 0], [x, y, 0.3], 0.03, 0.03, "cpSteel", 5)), ...face("cpPanel", [[-0.88, y - 0.24, 0.16], [0.88, y - 0.24, 0.16], [0.88, y + 0.2, 0.54], [-0.88, y + 0.2, 0.54]], 0.04));
    for (let i = 0; i <= 6; i++) { const x = -0.88 + i * 1.76 / 6; out.push(rod([x, y - 0.24, 0.185], [x, y + 0.2, 0.565], 0.012, 0.012, "cpWhite", 4)); }
    out.push(rod([-0.88, y - 0.02, 0.375], [0.88, y - 0.02, 0.375], 0.008, 0.008, "cpPanelB", 4));
  }
  return out;
};
const buoy = (rng: Rng): P => {
  const out = [...turf(2, 2, rng), cyl("cpConc", 0.92, 0.1, 0, 0, 0, 16), cyl("cpSea", 0.8, 0.03, 0, 0, 0.1, 16), ring("cpSeaB", 0.52, 0, 0, 0.13, 0.008, 16), ring("cpSea", 0.46, 0, 0, 0.135, 0.008, 16)];
  out.push(cyl("cpRed", 0.3, 0.3, 0, 0, 0.14, 12, 0.42), cyl("cpRed", 0.42, 0.18, 0, 0, 0.44, 12, 0.24), ring("cpWhite", 0.43, 0, 0, 0.42, 0.07, 12), ...lattice(0, 0, 0.62, 1.4, 0.19, 0.08, "cpYellow", 3, 0.026), cyl("cpDark", 0.13, 0.05, 0, 0, 1.4, 8), dot("cpLamp", 0, 0, 1.55, 0.11), cyl("cpRed", 0.14, 0.09, 0, 0, 1.63, 8, 0.02));
  out.push(dot("cpYellow", -0.78, -0.72, 0.16, 0.17), dot("cpWhite", -0.45, -0.85, 0.11, 0.11));
  return out;
};
const glasshouse = (rng: Rng): P => {
  const out = [...turf(2, 2, rng), ...slab(1.66, 1.5)], R = 0.5;
  for (const x of [-0.42, 0.42]) {
    const at = (j: number, y: number): Vec3 => { const a = j / 6 * Math.PI; return [x - Math.cos(a) * 0.38, y, 0.28 + Math.sin(a) * R]; };
    out.push(box("cpSoil", 0.66, 1.3, 0.14, x, 0, 0.05), ...range(10).map((i) => dot(i % 2 ? "cpLeaf" : "cpLeafB", x + (i % 2 ? 0.15 : -0.15), -0.55 + Math.floor(i / 2) * 0.27, 0.26, 0.12, 0.1)), ...[-1, 1].map((k) => box("cpWhite", 0.05, 1.38, 0.26, x + k * 0.38, 0, 0.05)));
    for (const y of [-0.68, -0.23, 0.23, 0.68]) out.push(...range(6).map((j) => rod(at(j, y), at(j + 1, y), 0.028, 0.028, "cpWhite", 4)));
    out.push(...[1, 3, 5].map((j) => rod(at(j, -0.68), at(j, 0.68), 0.018, 0.018, "cpWhite", 4)), ...[2, 3].flatMap((j) => face("cpGlass", [at(j, 0.23), at(j + 1, 0.23), at(j + 1, 0.68), at(j, 0.68)], 0.02)), ...face("cpGlassB", [...range(7).map((j) => at(j, 0.68))], 0.02));
  }
  return out;
};
const drums = (rng: Rng): P => {
  const out = [...turf(2, 2, rng), ...slab(1.6, 1.4)];
  for (const [x, y, r, role] of [[-0.45, 0.3, 0.42, "cpDark"], [0.45, 0.38, 0.34, "cpCopper"], [0.3, -0.4, 0.26, "cpDark"]] as const) {
    out.push(...[-0.24, 0.2].map((d) => rod([x + d, y, r + 0.05], [x + d + 0.05, y, r + 0.05], r, r, "cpYellow", 14)), rod([x - 0.19, y, r + 0.05], [x + 0.2, y, r + 0.05], r * 0.7, r * 0.7, role, 14), rod([x - 0.27, y, r + 0.05], [x + 0.28, y, r + 0.05], r * 0.14, r * 0.14, "cpSteel", 8));
  }
  out.push(...pipe([[0.3, -0.62, 0.45], [-0.1, -0.75, 0.07], [-0.6, -0.55, 0.07], [-0.75, -0.2, 0.07]], 0.035, "cpDark"), ring("cpDark", 0.2, -0.55, -0.55, 0.05, 0.09, 12));
  return out;
};
const deck = (rng: Rng): P => [...turf(2, 2, rng), cyl("cpConc", 0.92, 0.04, 0, 0, 0, 20), ring("cpWhite", 0.7, 0, 0, 0.04, 0.006, 20), ring("cpConcB", 0.6, 0, 0, 0.045, 0.006, 20),
  ...range(3).flatMap((i) => { const a = i / 3 * Math.PI * 2 + Math.PI / 2; return face("cpSea", [[0, 0, 0.056], [Math.cos(a - 0.12) * 0.55, Math.sin(a - 0.12) * 0.55, 0.056], [Math.cos(a + 0.2) * 0.55, Math.sin(a + 0.2) * 0.55, 0.056]], 0.008); }), ring("cpLamp", 0.1, 0, 0, 0.06, 0.02, 10)];
const transformer = (rng: Rng): P => {
  const out = [...turf(2, 2, rng), ...slab(1.6, 1.5), box("cpSteelB", 0.8, 0.6, 0.62, -0.25, 0.25, 0.05), ...range(6).map((i) => box("cpSteel", 0.06, 0.76, 0.46, -0.57 + i * 0.128, 0.25, 0.12))];
  for (const x of [-0.5, -0.25, 0]) out.push(rod([x, 0.25, 0.67], [x, 0.25, 1.0], 0.025, 0.025, "cpSteel", 5), ...[0.74, 0.83, 0.92].map((z) => ring("cpWhite", 0.075, x, 0.25, z, 0.045, 8)), dot("cpCopper", x, 0.25, 1.03, 0.045));
  out.push(...lattice(0.55, 0.25, 0.05, 1.7, 0.2, 0.1, "cpSteel", 4, 0.025), rod([0.55, -0.15, 1.7], [0.55, 0.65, 1.7], 0.035, 0.035, "cpSteel", 4), ...[-0.5, -0.25, 0].map((x, i) => rod([x, 0.25, 1.03], [0.55, -0.1 + i * 0.36, 1.68], 0.01, 0.01, "cpDark", 4)));
  out.push(box("cpWhite", 0.5, 0.3, 0.46, 0.15, -0.5, 0.05), box("cpYellow", 0.14, 0.02, 0.14, 0.15, -0.66, 0.25), ...lamp(-0.7, -0.65, 0.6));
  return out;
};
const sensor = (rng: Rng): P => [...turf(1, 1, rng), box("cpConc", 0.42, 0.42, 0.08, 0, 0, 0), ...lattice(0, 0, 0.08, 1.7, 0.14, 0.05, "cpWhiteB", 5, 0.022), dome("cpWhite", 0, 0, 1.7, 0.2, 0.18, 12), ...ribs("cpSteel", 0, 0, 1.7, 0.2, 0.18, 6, 0.01), rod([0, 0, 1.86], [0, 0, 2.15], 0.012, 0.008, "cpSteel", 4), dot("cpLamp", 0, 0, 2.17, 0.055), box("cpShade", 0.18, 0.14, 0.24, 0.22, -0.22, 0.08)];
const blades = (rng: Rng): P => {
  const out = [...turf(3, 1, rng), ...slab(2.8, 0.7)];
  for (const x of [-0.75, 0.55]) out.push(box("cpYellow", 0.14, 0.62, 0.1, x, 0, 0.05), ...[-0.24, 0.24].map((y) => rod([x, y, 0.1], [x, y * 0.4, 0.38], 0.035, 0.035, "cpYellow", 5)));
  out.push(rod([-1.35, 0, 0.5], [-0.95, 0, 0.5], 0.13, 0.13, "cpSteel", 12), ...face("cpWhite", [[-0.95, -0.14, 0.4], [-0.4, -0.32, 0.4], [1.38, 0.02, 0.46], [1.38, 0.1, 0.5], [-0.4, 0.2, 0.56], [-0.95, 0.14, 0.6]], 0.1), ...face("cpRed", [[1.0, -0.04, 0.52], [1.38, 0.02, 0.52], [1.38, 0.1, 0.57], [1.0, 0.11, 0.57]], 0.03));
  return out;
};
const tidePool = (rng: Rng): P => {
  const out = [...turf(3, 2, rng), box("cpConc", 2.5, 1.5, 0.18, 0, 0, 0), box("cpSea", 2.2, 1.2, 0.02, 0, 0, 0.18), ...range(5).map((i) => box("cpSeaB", 0.35, 0.04, 0.005, -0.8 + i * 0.4, (rng() - 0.5) * 0.8, 0.2))];
  for (const x of [-0.65, 0.1, 0.85]) out.push(cyl("cpYellow", 0.2, 0.16, x, 0.1, 0.2, 10, 0.14), rod([x, 0.1, 0.36], [x - 0.22, -0.2, 0.55], 0.03, 0.03, "cpSteel", 5), dot("cpRed", x - 0.24, -0.22, 0.56, 0.11, 0.08));
  out.push(box("cpSteel", 2.6, 0.2, 0.05, 0, 0.6, 0.34), ...range(8).map((i) => rod([-1.2 + i * 0.34, 0.68, 0.18], [-1.2 + i * 0.34, 0.68, 0.62], 0.015, 0.015, "cpWhite", 4)), rod([-1.22, 0.68, 0.62], [1.2, 0.68, 0.62], 0.018, 0.018, "cpWhite", 4), ...lamp(-1.3, -0.82, 0.6), ...lamp(1.3, -0.82, 0.6));
  return out;
};

export const CAPE_DECOR: readonly Decor[] = [
  { id: "cpTurbine", name: "La grande éolienne", w: 3, h: 3, draw: greatTurbine },
  { id: "cpSmall", name: "Les petites éoliennes", w: 2, h: 2, draw: smallTurbines },
  { id: "cpBatteries", name: "Le banc de batteries", w: 2, h: 2, draw: batteries },
  { id: "cpSolar", name: "Les panneaux solaires", w: 2, h: 2, draw: solar },
  { id: "cpBuoy", name: "La bouée de mer", w: 2, h: 2, draw: buoy },
  { id: "cpGlasshouses", name: "Les serres", w: 2, h: 2, draw: glasshouse },
  { id: "cpDrums", name: "Les tourets de câble", w: 2, h: 2, draw: drums },
  { id: "cpDeck", name: "L'aire de pose", w: 2, h: 2, draw: deck },
  { id: "cpTransformer", name: "Le poste électrique", w: 2, h: 2, draw: transformer },
  { id: "cpSensor", name: "La vigie du temps", w: 1, h: 1, draw: sensor },
  { id: "cpBlades", name: "La pale sur ses tréteaux", w: 3, h: 1, draw: blades },
  { id: "cpTidePool", name: "Le bassin des marées", w: 3, h: 2, draw: tidePool },
];
