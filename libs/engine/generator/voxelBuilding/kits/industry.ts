/**
 * The "industry" kit (age 6, the machine age): red brick, cast iron, riveted
 * boilers, tall chimneys. One big object per workshop; `fill` grows the output heap.
 */
import { part, box, chimney, crate, cyl, disc, flywheel, gear, hall, heaped, lumps, type Piece, pieceArchetype, pipe, rod, smoke, windows, yard } from "./worksParts.ts";
import { steamEngine } from "./forgedPlants.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";

/** A riveted boiler lying along x, on two brick cradles. */
function boiler(x: number, y: number, z: number, len: number, r: number, role = "iron"): Primitive[] {
  const out: Primitive[] = [rod([x - len / 2, y, z], [x + len / 2, y, z], r, r, role, 14)];
  for (let i = 0; i <= 4; i++) {
    const at = x - len / 2 + 0.04 + ((len - 0.08) * i) / 4;
    out.push(rod([at - 0.025, y, z], [at + 0.025, y, z], r * 1.05, r * 1.05, "rivet", 14));
  }
  for (const s of [-1, 1]) out.push(box("brick", 0.16, r * 1.7, Math.max(0.05, z - r * 0.55), x + s * len * 0.3, y, 0));
  out.push(cyl("brass", r * 0.3, r * 0.5, x, y, z + r * 0.85, 10), cyl("steel", r * 0.16, r * 0.3, x + len * 0.25, y, z + r * 0.9, 8));
  return out;
}

const gearworks: Piece = (rng, _hr, fill) => [
  ...yard(3, "earth"),
  ...hall(-0.55, -0.85, 1.6, 0.85, 0.62),
  ...chimney(0.75, -1.05, 1.55, rng),
  // two big meshing gears on stands: the sign of the shop
  cyl("ironB", 0.2, 0.12, -0.55, 0.45, 0, 8), ...part(1, gear(-0.55, 0.45, 0.12, 0.7, 14, "brass", 0.14)),
  cyl("ironB", 0.14, 0.2, 0.5, 0.2, 0, 8), ...part(2, gear(0.5, 0.2, 0.2, 0.46, 10, "steel", 0.12, 0.3)),
  box("plank", 0.8, 0.7, 0.08, 0.85, 0.95, 0),
  ...heaped(8, fill, (i) => gear(0.63 + (i % 2) * 0.44, 0.78 + (Math.floor(i / 2) % 2) * 0.34, 0.08 + Math.floor(i / 4) * 0.09, 0.18, 8, i % 2 ? "steel" : "steelB", 0.07, i)),
];

const pipeworks: Piece = (rng, _hr, fill) => [
  ...yard(3, "earth"),
  ...hall(-0.6, -0.9, 1.5, 0.8, 0.6),
  ...chimney(0.55, -1.05, 1.4, rng),
  // a great loop of copper pipe standing in front, like the shop's sign
  ...pipe([-1.2, 0.25, 0], [-1.2, 0.25, 1.05], 0.11), ...pipe([-1.25, 0.25, 1.05], [-0.25, 0.25, 1.05], 0.11),
  ...pipe([-0.25, 0.25, 1.1], [-0.25, 0.25, 0.5], 0.11), ...pipe([-0.3, 0.25, 0.5], [0.45, 0.25, 0.5], 0.11), ...pipe([0.45, 0.25, 0.55], [0.45, 0.25, 0], 0.11),
  disc("red", -0.75, 0.42, 1.05, 0.14, 0.05), disc("brass", -0.75, 0.44, 1.05, 0.05, 0.06),
  // the bending drum
  cyl("iron", 0.3, 0.25, 1.0, 0.0, 0, 14), cyl("steel", 0.22, 0.12, 1.0, 0.0, 0.25, 14), ...pipe([1.0, -0.3, 0.33], [1.4, -0.05, 0.33], 0.07),
  // the finished pipes, stacked
  box("wood", 0.12, 0.7, 0.07, -0.5, 1.0, 0), box("wood", 0.12, 0.7, 0.07, 0.8, 1.0, 0),
  ...heaped(12, fill, (i) => {
    const row = i < 5 ? 0 : i < 9 ? 1 : 2, k = i - [0, 5, 9][row];
    const y = 0.72 + k * 0.15 + row * 0.075, z = 0.14 + row * 0.13;
    return [...pipe([-0.75, y, z], [1.1, y, z], 0.065, row % 2 ? "copperB" : "copper"), rod([1.1, y, z], [1.112, y, z], 0.04, 0.04, "dark", 8)];
  }),
];

const boilershop: Piece = (rng, _hr, fill) => [
  ...yard(3, "earth"),
  ...hall(-0.65, -0.95, 1.45, 0.75, 0.62),
  ...chimney(0.9, -1.1, 1.7, rng, 0.14),
  // one huge riveted boiler being built
  ...boiler(-0.25, 0.1, 0.62, 2.0, 0.46),
  disc("steel", -1.28, 0.1, 0.62, 0.05, 0.05), rod([-1.27, 0.1, 0.62], [-1.29, 0.1, 0.62], 0.34, 0.34, "steelB", 14),
  // the rivet forge
  box("brickB", 0.4, 0.4, 0.3, 1.15, -0.1, 0), cyl("ember", 0.13, 0.03, 1.15, -0.1, 0.3, 8), cyl("fire", 0.1, 0.22, 1.15, -0.1, 0.32, 6, 0.01),
  box("iron", 0.3, 0.14, 0.14, 1.1, 0.45, 0.14), box("ironB", 0.14, 0.14, 0.14, 1.1, 0.45, 0),
  // finished boiler drums
  ...heaped(4, fill, (i) => boiler(-0.9 + (i % 2) * 0.75, 1.0 + Math.floor(i / 2) * 0.3, 0.2, 0.6, 0.16, "steelB")),
];

const toolroom: Piece = (rng, _hr, fill) => [
  ...yard(3, "earth"),
  ...hall(-0.55, -0.9, 1.7, 0.8, 0.66),
  ...chimney(0.85, -1.05, 1.35, rng, 0.11),
  // a great steam hammer: two iron legs, a head, the red flywheel that drives it
  box("ironB", 0.9, 0.55, 0.16, -0.55, 0.35, 0), box("iron", 0.16, 0.3, 1.0, -0.9, 0.35, 0.16), box("iron", 0.16, 0.3, 1.0, -0.2, 0.35, 0.16),
  box("iron", 0.95, 0.36, 0.22, -0.55, 0.35, 1.1), cyl("brass", 0.13, 0.25, -0.55, 0.35, 1.32, 10),
  cyl("steel", 0.06, 0.45, -0.55, 0.35, 0.65, 8), box("steelB", 0.34, 0.26, 0.2, -0.55, 0.35, 0.5), box("molten", 0.3, 0.2, 0.08, -0.55, 0.35, 0.16),
  ...part(1, flywheel(0.55, 0.3, 0.62, 0.48)),
  box("ironB", 0.16, 0.3, 0.62, 0.55, 0.16, 0), rod([-0.2, 0.3, 1.0], [0.55, 0.3, 1.1], 0.015, 0.015, "dark", 4), rod([-0.2, 0.3, 0.2], [0.55, 0.3, 0.14], 0.015, 0.015, "dark", 4),
  box("plank", 0.9, 0.55, 0.07, 0.75, 1.0, 0),
  ...heaped(6, fill, (i) => {
    const x = 0.5 + (i % 3) * 0.26, y = 0.87 + Math.floor(i / 3) * 0.28;
    return [box("steelB", 0.2, 0.2, 0.16, x, y, 0.07), ...gear(x, y, 0.23, 0.1, 7, "brass", 0.05)];
  }),
];


const steamfoundry: Piece = (rng, _hr, fill) => [
  ...yard(3, "earth"),
  ...hall(-0.75, -0.9, 1.25, 0.85, 0.75, { windows: 2 }),
  ...chimney(-1.2, -0.15, 1.6, rng, 0.11),
  // the cupola: a tall riveted furnace with a glowing top and mouth
  cyl("ironB", 0.5, 1.15, 0.55, -0.55, 0, 14, 0.42),
  cyl("rivet", 0.51, 0.05, 0.55, -0.55, 0.25, 14), cyl("rivet", 0.48, 0.05, 0.55, -0.55, 0.65, 14), cyl("rivet", 0.45, 0.05, 0.55, -0.55, 1.05, 14),
  cyl("brick", 0.34, 0.25, 0.55, -0.55, 1.15, 12), cyl("fire", 0.22, 0.3, 0.55, -0.55, 1.4, 8, 0.02), ...smoke(0.6, -0.55, 1.85, 3, rng, 0.12),
  box("brickB", 0.34, 0.14, 0.4, 0.55, -0.06, 0), box("fire", 0.2, 0.03, 0.22, 0.55, 0.015, 0.08),
  // the stream of iron and the moulds
  box("molten", 0.1, 0.55, 0.05, 0.55, 0.28, 0.07),
  ...[0, 1, 2].flatMap((i) => [box("stoneDark", 0.34, 0.4, 0.1, 0.17 + i * 0.4, 0.75, 0), box("molten", 0.2, 0.26, 0.012, 0.17 + i * 0.4, 0.75, 0.1)]),
  // the ladle on its arm
  cyl("iron", 0.06, 1.0, 1.25, 0.2, 0, 8), rod([1.25, 0.2, 0.95], [0.75, 0.35, 0.95], 0.035, 0.035, "iron", 6), rod([0.75, 0.35, 0.95], [0.75, 0.35, 0.6], 0.012, 0.012, "dark", 4),
  cyl("ironB", 0.13, 0.24, 0.75, 0.35, 0.36, 10, 0.17), cyl("molten", 0.14, 0.015, 0.75, 0.35, 0.6, 10),
  // steel ingots, stacked
  ...heaped(12, fill, (i) => {
    const z = Math.floor(i / 4) * 0.1;
    return [box(i % 2 ? "steel" : "steelB", 0.2, 0.42, 0.09, -1.2 + (i % 4) * 0.23, 0.95, z), box("rivet", 0.14, 0.34, 0.012, -1.2 + (i % 4) * 0.23, 0.95, z + 0.09)];
  }),
];

const steamsaw: Piece = (rng, _hr, fill) => {
  const out: Primitive[] = [...yard(3, "earth"), ...hall(-0.85, -0.95, 1.1, 0.7, 0.55, { windows: 2 }), ...chimney(0.1, -1.1, 1.5, rng, 0.12)];
  // the giant circular blade, teeth around
  out.push(box("wood", 2.3, 0.6, 0.3, 0, 0.0, 0), box("dark", 1.3, 0.12, 0.02, 0, 0.0, 0.3));
  const blade: Primitive[] = [disc("steel", 0, 0, 0.55, 0.55, 0.05, 20), disc("rivet", 0, 0.03, 0.55, 0.3, 0.02), disc("red", 0, 0.05, 0.55, 0.1, 0.04)];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    blade.push({ shape: "frustum", r0: 0.07, r1: 0.005, h: 0.14, sides: 3, role: "steelB", pos: [Math.cos(a) * 0.53, 0, 0.55 + Math.sin(a) * 0.53], rot: [0, Math.PI / 2 - a, 0] });
  }
  out.push(...part(1, blade));
  out.push(rod([-1.3, 0, 0.47], [-0.45, 0, 0.47], 0.17, 0.17, "log", 9), rod([-1.31, 0, 0.47], [-1.3, 0, 0.47], 0.14, 0.14, "logCut", 9));
  out.push(...[0, 1, 2].map((i) => rod([-1.35, 0.6 + i * 0.3, 0.14], [-0.35, 0.6 + i * 0.3, 0.14], 0.14, 0.14, "log", 8)));
  out.push(...[0, 1, 2].map((i) => rod([-0.36, 0.6 + i * 0.3, 0.14], [-0.34, 0.6 + i * 0.3, 0.14], 0.11, 0.11, "logCut", 8)));
  out.push(...lumps(["logCut", "plankPale"], 0.9, -0.6, 0.35, 0.25, 9, 0.07, rng));
  out.push(...heaped(20, fill, (i) => [box(i % 2 ? "plankPale" : "plank", 0.9, 0.14, 0.055, 0.75, 0.6 + (i % 5) * 0.17, Math.floor(i / 5) * 0.065)]));
  return out;
};

/** A length of rail lying along x (two heads, one web). */
const railBar = (x: number, y: number, z: number, len: number, role: string): Primitive[] =>
  [box(role, len, 0.07, 0.03, x, y, z), box(role, len, 0.025, 0.05, x, y, z + 0.03), box(role, len, 0.05, 0.035, x, y, z + 0.08)];

const railmill: Piece = (rng, _hr, fill) => {
  const out: Primitive[] = [...yard(3, "earth"), ...hall(-0.7, -0.95, 1.4, 0.75, 0.62), ...chimney(0.35, -1.1, 1.65, rng, 0.12), ...chimney(0.85, -1.1, 1.35, rng, 0.11)];
  // two rolling stands and the red hot bar going through
  for (const x of [-0.55, 0.55]) {
    out.push(box("ironB", 0.28, 0.1, 0.75, x, -0.42, 0), box("ironB", 0.28, 0.1, 0.75, x, 0.22, 0), box("iron", 0.3, 0.75, 0.12, x, -0.1, 0.75));
    for (const z of [0.27, 0.55]) out.push(disc("steel", x, -0.1, z, 0.12, 0.54, 12));
    out.push(cyl("red", 0.09, 0.14, x, -0.1, 0.87, 8));
  }
  out.push(box("molten", 2.6, 0.1, 0.07, 0, -0.1, 0.375), box("fire", 0.3, 0.11, 0.02, 1.0, -0.1, 0.445));
  for (let i = 0; i < 6; i++) out.push(disc("iron", -1.2 + i * 0.48, -0.1, 0.3, 0.06, 0.3, 8));
  out.push(box("wood", 0.14, 0.75, 0.07, -0.7, 0.9, 0), box("wood", 0.14, 0.75, 0.07, 0.7, 0.9, 0));
  out.push(...heaped(10, fill, (i) => railBar(0, 0.62 + (i % 5) * 0.14 + Math.floor(i / 5) * 0.07, 0.07 + Math.floor(i / 5) * 0.12, 2.3, "steel")));
  return out;
};

const brickhouse: Piece = (rng) => [
  ...yard(2, "earth"),
  ...hall(-0.05, -0.15, 1.5, 1.15, 1.05, { windows: 4, rise: 0.5 }),
  ...windows(-0.75, 0.65, 0.425, 0.75, 3, 0.18, 0.22, "glass"),
  cyl("brickB", 0.1, 0.45, 0.45, -0.4, 1.3, 6), cyl("ironB", 0.12, 0.05, 0.45, -0.4, 1.75, 6), ...smoke(0.45, -0.4, 1.9, 3, rng, 0.08),
  box("cut", 0.45, 0.16, 0.07, -0.05, 0.53, 0),
  ...[-0.62, 0.52].flatMap((x) => [box("wood", 0.3, 0.16, 0.12, x, 0.62, 0), ...lumps(["leaf", "red", "yellow"], x, 0.62, 0.12, 0.05, 5, 0.05, rng)]),
  ...crate(0.82, 0.25, 0, 0.2),
];

/** The great forge (4 x 4): a brick cathedral of iron, a glowing arch, four chimneys, a giant anvil. */
const greatforge: Piece = (rng) => {
  const out: Primitive[] = [...yard(4, "earth")];
  for (const [x, y] of [[-1.52, -1.55], [1.52, -1.55], [-1.52, 0.35], [1.52, 0.35]]) out.push(...chimney(x, y, y < 0 ? 2.5 : 2.0, rng, 0.2, 4));
  out.push(...hall(0, -0.7, 2.6, 1.7, 1.2, { door: false, windows: 6, rise: 0.7 }));
  out.push(...hall(0, -0.7, 1.4, 0.8, 2.15, { door: false, windows: 3, rise: 0.45 }));
  // the great arch and its fire
  out.push(box("cut", 1.0, 0.1, 0.8, 0, 0.2, 0.07), disc("cut", 0, 0.2, 0.86, 0.5, 0.1, 20), box("dark", 0.76, 0.04, 0.76, 0, 0.26, 0.07), disc("dark", 0, 0.26, 0.82, 0.38, 0.04, 20));
  out.push(box("ember", 0.6, 0.05, 0.12, 0, 0.28, 0.08), cyl("fire", 0.2, 0.55, -0.12, 0.33, 0.1, 7, 0.02), cyl("fire", 0.17, 0.42, 0.16, 0.33, 0.1, 7, 0.02), cyl("flame", 0.1, 0.35, 0.02, 0.35, 0.1, 6, 0.01));
  out.push(...gear(0, 0.45, 1.55, 0.1, 8, "brass", 0.05), ...part(1, flywheel(0, 0.24, 1.62, 0.36, "brass", 14, 0.08)));
  // the giant anvil on its plinth
  out.push(box("cut", 0.95, 0.65, 0.2, 0, 1.25, 0.07), box("ironB", 0.4, 0.3, 0.12, 0, 1.25, 0.27), box("iron", 0.24, 0.2, 0.18, 0, 1.25, 0.39), box("iron", 0.66, 0.34, 0.2, 0, 1.25, 0.57));
  out.push(rod([0.3, 1.25, 0.69], [0.68, 1.25, 0.71], 0.11, 0.01, "iron", 8), box("molten", 0.3, 0.14, 0.05, -0.05, 1.25, 0.77));
  for (const s of [-1, 1]) {
    out.push(...gear(s * 1.3, 1.2, 0.07, 0.45, 12, "steelB", 0.14), ...boiler(s * 1.45, -0.5, 0.45, 0.55, 0.26));
    out.push(cyl("iron", 0.04, 1.4, s * 0.8, 1.75, 0.07, 6), box("red", 0.4, 0.04, 0.55, s * 0.98, 1.75, 0.85), box("brass", 0.18, 0.045, 0.18, s * 0.98, 1.75, 1.05, 0, 0));
  }
  return out;
};

/** A drawing board tilted to the south: blue sheet, white lines. */
function drawingBoard(x: number, y: number): Primitive[] {
  const a = 0.62, up: [number, number] = [-Math.cos(a), Math.sin(a)];
  const on = (role: string, dx: number, t: number, sx: number, sy: number, lift: number): Primitive =>
    ({ shape: "box", size: [sx, sy, 0.012], role, pos: [x + dx, y + t * up[0] - lift * -up[1], 0.5 + t * up[1] + lift * Math.cos(a)], rot: [-a, 0, 0] });
  return [
    { shape: "box", size: [0.95, 0.75, 0.05], role: "wood", pos: [x, y, 0.5], rot: [-a, 0, 0] },
    on("blue", 0, 0, 0.86, 0.66, 0.055),
    on("paper", 0, 0.18, 0.6, 0.025, 0.07), on("paper", 0, -0.18, 0.7, 0.025, 0.07), on("paper", -0.25, 0, 0.025, 0.4, 0.07),
    on("paper", 0.15, 0, 0.3, 0.025, 0.07), on("paper", 0.3, 0.02, 0.025, 0.34, 0.07), on("paper", 0.0, 0.02, 0.025, 0.34, 0.07),
    rod([x - 0.4, y, 0], [x - 0.4, y, 0.45], 0.035, 0.035, "door", 5), rod([x + 0.4, y, 0], [x + 0.4, y, 0.45], 0.035, 0.035, "door", 5),
  ];
}

const drawingoffice: Piece = (_rng, _hr, fill) => [
  ...yard(3, "earth"),
  ...hall(-0.3, -0.75, 2.1, 1.0, 0.8, { windows: 5 }),
  box("glass", 0.8, 0.45, 0.06, -0.6, -0.5, 1.18, 0, -0.56), box("frame", 0.04, 0.47, 0.08, -0.6, -0.5, 1.18, 0, -0.56),
  cyl("brick", 0.1, 0.4, 0.45, -1.05, 1.0, 8),
  ...drawingBoard(-0.8, 0.5), ...drawingBoard(0.3, 0.5),
  // a giant pair of compasses
  rod([0.95, 0.35, 0], [1.15, 0.3, 0.95], 0.04, 0.03, "brass", 6), rod([1.35, 0.25, 0], [1.15, 0.3, 0.95], 0.04, 0.03, "brass", 6), cyl("brass", 0.07, 0.16, 1.15, 0.3, 0.9, 8),
  box("plank", 1.4, 0.45, 0.06, 0.2, 1.15, 0),
  ...heaped(8, fill, (i) => {
    const x = -0.35 + (i % 4) * 0.34, z = 0.13 + Math.floor(i / 4) * 0.13;
    return [rod([x, 0.98, z], [x + 0.02, 1.33, z], 0.065, 0.065, "blue", 8), rod([x + 0.02, 1.33, z], [x + 0.021, 1.345, z], 0.045, 0.045, "paper", 8)];
  }),
];

/** The base of an arm the player places; its limbs move and are drawn by the page. Front = +y (the arrow). */
const armPlate: Piece = () => [
  box("stoneDark", 0.86, 0.86, 0.05, 0, 0, 0), box("iron", 0.74, 0.74, 0.04, 0, 0, 0.05), cyl("ironB", 0.24, 0.08, 0, 0, 0.09, 14), cyl("brass", 0.18, 0.03, 0, 0, 0.17, 14),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => box("rivet", 0.07, 0.07, 0.03, s * 0.31, t * 0.31, 0.09))),
  // the arrow: from the dark back to the yellow front
  box("dark", 0.2, 0.07, 0.015, 0, -0.33, 0.09), box("brass", 0.3, 0.07, 0.02, 0, 0.3, 0.09), box("brass", 0.16, 0.07, 0.02, 0, 0.37, 0.09),
  // the crank wheel
  cyl("iron", 0.03, 0.3, -0.33, 0, 0.09, 6), disc("red", -0.37, 0, 0.36, 0.13, 0.04), disc("rivet", -0.4, 0, 0.36, 0.035, 0.02), box("wood", 0.1, 0.035, 0.035, -0.44, 0, 0.44),
];

export const INDUSTRY_PIECES: Record<string, Piece> = {
  bras_mecanique: armPlate, taillerie_engrenages: gearworks, tuyauterie: pipeworks, chaudronnerie: boilershop, atelier_machines: toolroom, bureau_dessin: drawingoffice,
  machine_vapeur: (rng, _hr, fill) => steamEngine(rng, fill), fonderie_vapeur: steamfoundry, scierie_vapeur: steamsaw, laminoir: railmill, maison_brique: brickhouse, grande_forge: greatforge,
};

export const industry = pieceArchetype("industry", "Industry: the buildings of the machine age (age 6)", INDUSTRY_PIECES);

