/**
 * The "today" kit (age 9): clean white panels, orange accents and teal glass (the
 * palette of the modern house kits), tanks, columns, solar panels and robots.
 */
import { circuitFab, plasticWorks } from "./forgedModern.ts";
import { box, crate, cyl, disc, gear, hall, heaped, lumps, moved, type Piece, pieceArchetype, pipe, rod, sized, smoke, tank, windows, yard } from "./worksParts.ts";
import { plane, robot } from "./vehicles.ts";
import { oilWell, refinery } from "./forgedOil.ts";
import { alloyFurnace, fuelPlant, hullDock, solarStation } from "./forgedSpace.ts";
import { SPACE_PIECES } from "./todaySpace.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";

/** A modern white block: panels, orange band, teal windows, flat roof. */
const modern = (x: number, y: number, sx: number, sy: number, h: number): Primitive[] => [
  ...hall(x, y, sx, sy, h, { wall: "wall", roof: "flat", door: false }),
  ...windows(x - sx / 2 + 0.08, x + sx / 2 - 0.08, y + sy / 2 + 0.008, 0.05 + h * 0.4, Math.max(1, Math.floor(sx / 0.4)), 0.2, Math.min(0.3, h * 0.36), "glass"),
];

/** A barrel of oil or fuel. */
const drum = (x: number, y: number, z: number, role: string): Primitive[] => [cyl(role, 0.13, 0.3, x, y, z, 10), cyl("rivet", 0.136, 0.03, x, y, z + 0.08, 10), cyl("rivet", 0.136, 0.03, x, y, z + 0.21, 10)];



/** A circuit board lying flat: gold traces and black chips. */
function board(x: number, y: number, z: number, w: number, d: number): Primitive[] {
  const out: Primitive[] = [box("board", w, d, 0.05, x, y, z)];
  for (let i = 0; i < 4; i++) out.push(box("gold", w * 0.55, 0.03, 0.012, x - w * 0.15 + (i % 2) * w * 0.25, y - d * 0.36 + i * d * 0.24, z + 0.05), box("gold", 0.03, d * 0.24, 0.012, x - w * 0.36 + i * w * 0.24, y - d * 0.24 + (i % 2) * d * 0.45, z + 0.05));
  out.push(box("dark", w * 0.22, d * 0.26, 0.07, x, y, z + 0.05), box("dark", w * 0.14, d * 0.12, 0.05, x - w * 0.3, y + d * 0.28, z + 0.05), cyl("blue", w * 0.06, 0.12, x + w * 0.32, y - d * 0.22, z + 0.05, 8), cyl("red", w * 0.05, 0.1, x + w * 0.34, y + d * 0.25, z + 0.05, 8));
  return out;
}


/** A big microchip: black square, silver pins, a gold mark. */
function chip(x: number, y: number, z: number, s: number): Primitive[] {
  const out: Primitive[] = [box("tar", s, s, s * 0.14, x, y, z), box("gold", s * 0.42, s * 0.42, s * 0.02, x, y, z + s * 0.14), box("dark", s * 0.26, s * 0.26, s * 0.012, x, y, z + s * 0.16)];
  for (let i = 0; i < 5; i++) {
    const t = -s * 0.36 + i * s * 0.18;
    for (const e of [-1, 1]) out.push(box("rivet", s * 0.08, s * 0.18, s * 0.05, x + t, y + e * s * 0.56, z), box("rivet", s * 0.18, s * 0.08, s * 0.05, x + e * s * 0.56, y + t, z));
  }
  return out;
}

const chiplab: Piece = (_rng, _hr, fill) => [
  ...yard(3, "concrete"),
  ...modern(-0.65, -0.8, 1.3, 0.95, 0.8), ...chip(-0.65, -0.8, 0.95, 0.75),
  // the server racks with their little lights
  ...[0.3, 0.75, 1.2].flatMap((x) => [
    box("ironB", 0.34, 0.75, 1.15, x, -0.6, 0), box("glass", 0.3, 0.012, 1.0, x, -0.22, 0.08),
    ...[0, 1, 2, 3, 4, 5].map((k) => box(k % 3 === 0 ? "blink" : k % 3 === 1 ? "bulb" : "green", 0.05, 0.012, 0.035, x - 0.08 + (k % 2) * 0.15, -0.21, 0.18 + k * 0.15)),
    box("wall", 0.36, 0.77, 0.06, x, -0.6, 1.15),
  ]),
  ...pipe([0.3, -0.6, 1.3], [1.2, -0.6, 1.3], 0.05, "glassB"),
  ...heaped(12, fill, (i) => chip(-0.95 + (i % 6) * 0.38, 0.55 + Math.floor(i / 6) * 0.5, 0.035, 0.22)),
];

/** A rocket engine: chamber on top, the flaring bell below. */
function engine(x: number, y: number, z: number, s: number): Primitive[] {
  return [
    { shape: "lathe", sides: 14, role: "iron", pos: [x, y, z], profile: [[0.5 * s, 0], [0.4 * s, 0.25 * s], [0.25 * s, 0.6 * s], [0.14 * s, 0.82 * s]] },
    cyl("band", 0.51 * s, 0.07 * s, x, y, z, 14), cyl("rivet", 0.36 * s, 0.05 * s, x, y, z + 0.32 * s, 14),
    cyl("steel", 0.22 * s, 0.34 * s, x, y, z + 0.82 * s, 12), cyl("copper", 0.25 * s, 0.07 * s, x, y, z + 0.94 * s, 12), cyl("steel", 0.1 * s, 0.14 * s, x, y, z + 1.16 * s, 8),
    ...[0, 1, 2].map((i) => rod([x + Math.cos(i * 2.1) * 0.3 * s, y + Math.sin(i * 2.1) * 0.3 * s, z + 0.45 * s], [x + Math.cos(i * 2.1) * 0.18 * s, y + Math.sin(i * 2.1) * 0.18 * s, z + 1.1 * s], 0.03 * s, 0.03 * s, "copper", 5)),
  ];
}

const engineworks: Piece = (_rng, _hr, fill) => [
  ...yard(3, "concreteB"),
  ...modern(-0.6, -1.0, 1.5, 0.65, 0.65),
  // the gantry over the great engine
  box("yellow", 0.12, 0.12, 1.85, -1.15, 0.1, 0), box("yellow", 0.12, 0.12, 1.85, 0.75, 0.1, 0), box("yellow", 2.1, 0.16, 0.14, -0.2, 0.1, 1.85),
  rod([-0.2, 0.1, 1.85], [-0.2, 0.1, 1.62], 0.012, 0.012, "dark", 4),
  box("iron", 1.1, 1.0, 0.12, -0.2, 0.1, 0), ...engine(-0.2, 0.1, 0.14, 1.25),
  ...gear(1.05, -0.8, 0.035, 0.3, 10, "steel"), ...pipe([0.6, -0.9, 0.12], [1.3, -0.35, 0.12], 0.07, "copper"),
  ...heaped(4, fill, (i) => engine(-0.85 + i * 0.55, 1.08, 0.035, 0.45)),
];

const rationplant: Piece = (_rng, _hr, fill) => [
  ...yard(3, "concrete"),
  ...modern(-0.45, -0.85, 1.8, 0.85, 0.7),
  // a giant ration box with its apple
  box("green", 0.75, 0.55, 0.75, 0.95, -0.7, 0), box("paper", 0.77, 0.57, 0.28, 0.95, -0.7, 0.24), box("cream", 0.55, 0.4, 0.04, 0.95, -0.7, 0.75),
  { shape: "blob", detail: 1, role: "red", jitter: 0, seed: 1, pos: [0.95, -0.4, 0.4], scale: [0.14, 0.04, 0.14] }, { shape: "blob", detail: 1, role: "red", jitter: 0, seed: 1, pos: [0.95, -0.7, 0.93], scale: [0.2, 0.2, 0.18] }, cyl("door", 0.02, 0.1, 0.95, -0.7, 1.07, 5), box("leaf", 0.15, 0.08, 0.02, 1.04, -0.7, 1.13, 0.4),
  // the conveyor with its packs
  box("iron", 2.3, 0.36, 0.24, -0.15, 0.25, 0), box("dark", 2.26, 0.3, 0.012, -0.15, 0.25, 0.24),
  ...[-1.0, -0.45, 0.1, 0.65].flatMap((x, i) => [box("rivet", 0.3, 0.22, 0.09, x, 0.25, 0.252), box(i % 2 ? "band" : "green", 0.1, 0.23, 0.095, x, 0.25, 0.253)]),
  ...heaped(18, fill, (i) => {
    const x = -0.95 + (i % 6) * 0.36, y = 0.8 + (Math.floor(i / 6) % 2) * 0.34, z = 0.035 + Math.floor(i / 12) * 0.14;
    return [box("rivet", 0.3, 0.26, 0.12, x, y, z), box(i % 3 ? "band" : "green", 0.31, 0.09, 0.125, x, y, z)];
  }),
];

const robothub: Piece = () => {
  const out: Primitive[] = [...yard(3, "concrete"), cyl("iron", 1.38, 0.04, 0, 0, 0.02, 6), cyl("concreteB", 1.25, 0.015, 0, 0, 0.06, 6), cyl("band", 0.34, 0.012, 0, 0, 0.074, 16), cyl("wall", 0.26, 0.012, 0, 0, 0.08, 16)];
  // the relay in the middle back: a round tower with a ring of light
  out.push(cyl("wall", 0.36, 0.95, 0, -0.75, 0, 14, 0.28), cyl("glass", 0.34, 0.22, 0, -0.75, 0.95, 14), cyl("wall", 0.4, 0.1, 0, -0.75, 1.17, 14), cyl("iron", 0.02, 0.6, 0, -0.75, 1.27, 6), cyl("blink", 0.06, 0.09, 0, -0.75, 1.87, 8));
  // the charging docks and their robots
  for (const [x, y] of [[-0.85, -0.2], [0.85, -0.2], [-0.62, 0.72], [0.62, 0.72]]) {
    out.push(box("iron", 0.6, 0.5, 0.04, x, y, 0.07), box("wallB", 0.09, 0.42, 0.45, x - 0.32, y, 0.07), box("glassB", 0.02, 0.28, 0.07, x - 0.27, y, 0.36), ...sized(robot(false), 1.35, x + 0.03, y, 0.11));
  }
  out.push(...sized(robot(true), 1.35, 0.05, 0.3, 0.08));
  return out;
};

const airport: Piece = () => {
  const out: Primitive[] = [...yard(5, "grass", 0.03), box("asphalt", 4.85, 1.35, 0.02, 0, 1.45, 0.03), box("concrete", 3.6, 1.0, 0.018, -0.4, 0.2, 0.031)];
  // the runway strip: dashes, threshold bars, edge lamps
  for (let i = 0; i < 7; i++) out.push(box("paper", 0.34, 0.07, 0.008, -1.5 + i * 0.55, 1.45, 0.05));
  for (const x of [-2.2, 2.2]) for (let i = 0; i < 4; i++) out.push(box("paper", 0.28, 0.1, 0.008, x, 1.05 + i * 0.27, 0.05));
  for (let i = 0; i < 9; i++) for (const y of [0.82, 2.1]) out.push(box("lamp", 0.07, 0.07, 0.07, -2.2 + i * 0.55, y, 0.04));
  // the hangar: a white vault, open on the south
  for (let i = 0; i < 9; i++) {
    const a = (Math.PI * (i + 0.5)) / 9;
    out.push({ shape: "box", size: [0.37, 1.45, 0.07], role: i % 3 === 1 ? "band" : "wall", pos: [-1.3 + Math.cos(a) * 0.95, -1.35, Math.sin(a) * 0.95], rot: [0, Math.PI / 2 - a, 0] });
  }
  out.push(box("dark", 1.5, 0.05, 0.6, -1.3, -2.0, 0.03), box("wallB", 1.5, 0.06, 0.2, -1.3, -2.01, 0.6));
  // the control tower
  out.push(cyl("wall", 0.27, 1.6, 0.55, -1.55, 0, 10, 0.2), cyl("band", 0.29, 0.07, 0.55, -1.55, 0.7, 10), cyl("iron", 0.45, 0.08, 0.55, -1.55, 1.6, 8), cyl("glass", 0.34, 0.34, 0.55, -1.55, 1.68, 8, 0.45), cyl("wall", 0.5, 0.09, 0.55, -1.55, 2.02, 8, 0.4), cyl("iron", 0.015, 0.4, 0.55, -1.55, 2.11, 5), cyl("blink", 0.05, 0.07, 0.55, -1.55, 2.5, 6));
  out.push(...modern(1.65, -1.4, 1.2, 0.8, 0.55));
  out.push(...sized(plane(0), 1.55, -0.6, 0.2, 0.05), ...crate(1.05, 0.1, 0.05, 0.22), ...crate(1.32, 0.25, 0.05, 0.2), cyl("frame", 0.02, 0.6, 2.2, 0.2, 0.03, 5), box("band", 0.28, 0.1, 0.1, 2.06, 0.2, 0.53));
  return out;
};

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
  puits_petrole: (rng, _hr, fill) => oilWell(rng, fill), raffinerie: (rng, _hr, fill) => refinery(rng, fill), plasturgie: (rng, _hr, fill) => plasticWorks(rng, fill), four_alliages: (rng, _hr, fill) => alloyFurnace(rng, fill), usine_circuits: (rng, _hr, fill) => circuitFab(rng, fill), centre_calcul: chiplab,
  atelier_coques: (rng, _hr, fill) => hullDock(rng, fill), atelier_moteurs: engineworks, usine_rations: rationplant, usine_carburant: (rng, _hr, fill) => fuelPlant(rng, fill), champ_solaire: (rng, _hr, fill) => solarStation(rng, fill),
  base_robots: robothub, aeroport: airport, immeuble: tower, ...SPACE_PIECES,
};

export const today = pieceArchetype("today", "Today: the buildings of the contemporary age and the launch pad (age 9)", TODAY_PIECES);
