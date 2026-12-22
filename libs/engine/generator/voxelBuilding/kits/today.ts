/**
 * The "today" kit (age 9): clean white panels, orange accents and teal glass (the
 * palette of the modern house kits), tanks, columns, solar panels and robots.
 */
import { box, crate, cyl, disc, gear, hall, part, heaped, lattice, lumps, moved, type Piece, pieceArchetype, pipe, rod, sized, smoke, tank, windows, yard } from "./works_parts.ts";
import { plane, robot } from "./vehicles.ts";
import { SPACE_PIECES } from "./today_space.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";

/** A modern white block: panels, orange band, teal windows, flat roof. */
const modern = (x: number, y: number, sx: number, sy: number, h: number): Primitive[] => [
  ...hall(x, y, sx, sy, h, { wall: "wall", roof: "flat", door: false }),
  ...windows(x - sx / 2 + 0.08, x + sx / 2 - 0.08, y + sy / 2 + 0.008, 0.05 + h * 0.4, Math.max(1, Math.floor(sx / 0.4)), 0.2, Math.min(0.3, h * 0.36), "glass"),
];

/** A barrel of oil or fuel. */
const drum = (x: number, y: number, z: number, role: string): Primitive[] => [cyl(role, 0.13, 0.3, x, y, z, 10), cyl("rivet", 0.136, 0.03, x, y, z + 0.08, 10), cyl("rivet", 0.136, 0.03, x, y, z + 0.21, 10)];

const oilwell: Piece = (_rng, _hr, fill) => [
  ...yard(3, "concrete"),
  { shape: "frustum", r0: 0.55, r1: 0.45, h: 0.015, sides: 12, role: "oil", pos: [0.9, -0.1, 0.035] },
  // the pumpjack: the A frame, the nodding beam and its horse head, the counterweight
  box("ironB", 2.2, 0.4, 0.14, -0.2, -0.2, 0),
  rod([-0.55, -0.45, 0.14], [-0.15, -0.2, 1.35], 0.06, 0.05, "band", 6), rod([0.25, -0.45, 0.14], [-0.15, -0.2, 1.35], 0.06, 0.05, "band", 6),
  rod([-0.55, 0.05, 0.14], [-0.15, -0.2, 1.35], 0.06, 0.05, "band", 6), rod([0.25, 0.05, 0.14], [-0.15, -0.2, 1.35], 0.06, 0.05, "band", 6),
  ...part(1, [
    { shape: "box", size: [2.0, 0.17, 0.18], role: "yellow", pos: [-0.12, -0.2, 1.3], rot: [0, 0.22, 0] },
    disc("yellow", 0.82, -0.2, 1.17, 0.3, 0.19, 12), box("yellow", 0.2, 0.19, 0.42, 0.9, -0.2, 0.86),
  ]),
  rod([1.0, -0.2, 0.9], [1.0, -0.2, 0.1], 0.012, 0.012, "dark", 4), cyl("iron", 0.1, 0.22, 1.0, -0.2, 0.035, 10),
  ...part(2, [disc("red", -0.95, -0.2, 0.62, 0.36, 0.3, 14), box("iron", 0.6, 0.32, 0.08, -0.95, -0.2, 0.58)]), rod([-0.95, -0.2, 0.7], [-1.08, -0.2, 1.52], 0.035, 0.035, "steel", 5),
  ...moved(tank(0, 0, 0.3, 0.55, "steel", "band"), -1.05, -1.05), ...pipe([1.0, -0.3, 0.12], [-0.8, -1.05, 0.12], 0.045, "steel"),
  ...heaped(8, fill, (i) => drum(-0.75 + (i % 4) * 0.34, 0.72 + Math.floor(i / 4) * 0.36, 0.035, "oil")),
];

/** A distillation column: tall, ringed with walkways. */
const column = (x: number, y: number, r: number, h: number): Primitive[] => [
  cyl("steel", r, h, x, y, 0, 12), { shape: "lathe", sides: 12, role: "steel", pos: [x, y, h], profile: [[r, 0], [r * 0.7, r * 0.5], [0, r * 0.75]] },
  ...[0.3, 0.55, 0.8].flatMap((k) => [cyl("iron", r * 1.45, 0.04, x, y, h * k, 12), cyl("band", r * 1.04, 0.07, x, y, h * k + 0.08, 12)]),
];

const refinery: Piece = (rng, _hr, fill) => [
  ...yard(3, "concreteB"),
  ...column(-0.85, -0.7, 0.24, 2.4), ...column(-0.15, -0.95, 0.18, 1.8), ...column(0.4, -0.6, 0.2, 2.05),
  ...pipe([-0.85, -0.45, 0.9], [0.4, -0.38, 0.9], 0.05, "copper"), ...pipe([-0.85, -0.45, 0.6], [-0.85, 0.3, 0.6], 0.05, "steel"), ...pipe([-0.85, 0.3, 0.6], [0.75, 0.3, 0.6], 0.05, "steel"),
  // the flare
  cyl("iron", 0.05, 2.3, 1.15, -1.1, 0, 8), cyl("fire", 0.11, 0.4, 1.15, -1.1, 2.3, 7, 0.01), cyl("flame", 0.06, 0.3, 1.15, -1.1, 2.34, 6, 0.01), ...smoke(1.2, -1.1, 2.8, 2, rng, 0.11),
  ...moved(tank(0, 0, 0.42, 0.55, "wall", "band", 16), 0.95, 0.05),
  ...heaped(8, fill, (i) => drum(-1.05 + (i % 4) * 0.34, 0.75 + Math.floor(i / 4) * 0.36, 0.035, i % 2 ? "red" : "blue")),
];

const plasticworks: Piece = (_rng, _hr, fill) => [
  ...yard(3, "concrete"),
  ...modern(-0.55, -0.85, 1.6, 0.85, 0.7),
  // the hopper and the moulding machine
  cyl("steel", 0.1, 0.4, 0.8, -0.8, 0.7, 10), cyl("steel", 0.1, 0.45, 0.8, -0.8, 1.1, 10, 0.42), cyl("green", 0.38, 0.012, 0.8, -0.8, 1.55, 10),
  box("band", 0.4, 0.5, 0.7, 0.8, -0.8, 0), box("wallB", 1.3, 0.45, 0.45, -0.55, 0.15, 0), rod([0.1, 0.15, 0.3], [0.55, 0.15, 0.3], 0.14, 0.14, "steel", 10), box("dark", 0.5, 0.012, 0.2, -0.7, 0.38, 0.2),
  // the big coloured toy blocks: plastic reads at once
  ...[["red", -1.05, 0.9], ["blue", -0.6, 1.0], ["yellow", -0.83, 0.95]].flatMap(([role, x, y], i) => {
    const z = i === 2 ? 0.34 : 0, cx = x as number, cy = y as number;
    return [box(role as string, 0.42, 0.32, 0.3, cx, cy, z), cyl(role as string, 0.08, 0.06, cx - 0.1, cy, z + 0.3, 10), cyl(role as string, 0.08, 0.06, cx + 0.1, cy, z + 0.3, 10)];
  }),
  ...heaped(12, fill, (i) => {
    const x = 0.05 + (i % 4) * 0.32, y = 0.65 + (Math.floor(i / 4) % 2) * 0.36, z = Math.floor(i / 8) * 0.18;
    const role = ["red", "blue", "yellow", "green"][i % 4];
    return [box(role, 0.27, 0.27, 0.15, x, y, z + 0.035), cyl(role, 0.07, 0.035, x, y, z + 0.185, 8)];
  }),
];

const alloyfurnace: Piece = (rng, _hr, fill) => [
  ...yard(3, "concreteB"),
  // the arc furnace: a white drum, a glowing bath, three black electrodes
  cyl("iron", 0.75, 0.16, -0.35, -0.45, 0, 16), cyl("wall", 0.65, 0.75, -0.35, -0.45, 0.16, 16), cyl("band", 0.665, 0.12, -0.35, -0.45, 0.6, 16), cyl("iron", 0.68, 0.08, -0.35, -0.45, 0.91, 16),
  cyl("molten", 0.55, 0.03, -0.35, -0.45, 0.98, 16), cyl("flame", 0.2, 0.025, -0.3, -0.4, 1.01, 8),
  ...[0, 1, 2].map((i) => cyl("dark", 0.08, 0.9, -0.35 + Math.cos(i * 2.1) * 0.24, -0.45 + Math.sin(i * 2.1) * 0.24, 1.02, 8)),
  cyl("iron", 0.07, 2.1, -1.2, -1.0, 0, 8), rod([-1.2, -1.0, 2.0], [-0.35, -0.45, 1.92], 0.07, 0.07, "band", 6),
  ...smoke(-0.1, -0.75, 1.3, 3, rng, 0.11),
  ...modern(0.85, -0.85, 0.85, 0.75, 0.6),
  // the pouring spout and mould
  box("iron", 0.4, 0.18, 0.1, 0.4, -0.2, 0.6, 0.6), box("molten", 0.1, 0.1, 0.55, 0.57, -0.06, 0.1), box("stoneDark", 0.4, 0.4, 0.12, 0.65, 0.0, 0), box("molten", 0.26, 0.26, 0.012, 0.65, 0.0, 0.12),
  // the alloy ingots, bright and bluish
  ...heaped(14, fill, (i) => {
    const level = i < 8 ? 0 : i < 12 ? 1 : 2, k = i - [0, 8, 12][level], per = [4, 4, 2][level];
    const x = -0.75 + (k % per) * 0.42 + level * (level === 2 ? 0.42 : 0), y = 0.68 + Math.floor(k / per) * 0.34 + (level ? 0.17 : 0);
    return [box("glassB", 0.36, 0.2, 0.1, x, y, 0.035 + level * 0.11), box("ice", 0.28, 0.14, 0.012, x, y, 0.135 + level * 0.11)];
  }),
];

/** A circuit board lying flat: gold traces and black chips. */
function board(x: number, y: number, z: number, w: number, d: number): Primitive[] {
  const out: Primitive[] = [box("board", w, d, 0.05, x, y, z)];
  for (let i = 0; i < 4; i++) out.push(box("gold", w * 0.55, 0.03, 0.012, x - w * 0.15 + (i % 2) * w * 0.25, y - d * 0.36 + i * d * 0.24, z + 0.05), box("gold", 0.03, d * 0.24, 0.012, x - w * 0.36 + i * w * 0.24, y - d * 0.24 + (i % 2) * d * 0.45, z + 0.05));
  out.push(box("dark", w * 0.22, d * 0.26, 0.07, x, y, z + 0.05), box("dark", w * 0.14, d * 0.12, 0.05, x - w * 0.3, y + d * 0.28, z + 0.05), cyl("blue", w * 0.06, 0.12, x + w * 0.32, y - d * 0.22, z + 0.05, 8), cyl("red", w * 0.05, 0.1, x + w * 0.34, y + d * 0.25, z + 0.05, 8));
  return out;
}

const circuitfab: Piece = (_rng, _hr, fill) => [
  ...yard(3, "concrete"),
  ...modern(-0.15, -0.6, 2.3, 1.35, 0.75),
  ...board(-0.15, -0.6, 0.9, 1.9, 1.05),
  box("iron", 1.9, 0.34, 0.2, -0.2, 0.6, 0), box("dark", 1.86, 0.28, 0.012, -0.2, 0.6, 0.2),
  ...[-0.85, -0.2, 0.45].flatMap((x) => board(x, 0.6, 0.212, 0.36, 0.24)),
  ...heaped(12, fill, (i) => board(-0.85 + (i % 4) * 0.42, 1.14, 0.035 + Math.floor(i / 4) * 0.09, 0.34, 0.3)),
];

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

/** A curved hull plate: half a tube along x, open upwards. */
function hullShell(x: number, y: number, z: number, len: number, r: number, role: string): Primitive[] {
  const n = 7;
  return Array.from({ length: n }, (_, i): Primitive => {
    const a = Math.PI + (Math.PI * (i + 0.5)) / n;
    return { shape: "box", size: [len, (Math.PI * r) / n + 0.03, 0.06], role: i % 3 === 1 ? "wallB" : role, pos: [x, y + Math.cos(a) * r, z + r + Math.sin(a) * r], rot: [a + Math.PI / 2, 0, 0] };
  });
}

const hullworks: Piece = (_rng, _hr, fill) => [
  ...yard(3, "concreteB"),
  ...modern(-0.55, -1.0, 1.6, 0.6, 0.6),
  box("iron", 0.16, 1.1, 0.14, -1.0, 0.0, 0), box("iron", 0.16, 1.1, 0.14, 0.25, 0.0, 0),
  ...hullShell(-0.38, 0.0, 0.14, 1.75, 0.55, "wall"), ...[-1.1, -0.38, 0.34].map((x) => box("band", 0.1, 0.1, 0.06, x, -0.55, 0.66)),
  // the robot arm welding
  cyl("band", 0.2, 0.22, 1.05, -0.45, 0, 10), rod([1.05, -0.45, 0.22], [1.15, -0.55, 1.2], 0.09, 0.07, "band", 8), rod([1.15, -0.55, 1.2], [0.45, -0.1, 1.0], 0.07, 0.045, "band", 8),
  disc("iron", 1.15, -0.55, 1.2, 0.11, 0.2, 10), cyl("iron", 0.03, 0.2, 0.45, -0.1, 0.8, 6), { shape: "blob", detail: 0, role: "lamp", jitter: 0.3, seed: 5, pos: [0.45, -0.1, 0.77], scale: [0.09, 0.09, 0.09] },
  // finished plates
  ...heaped(6, fill, (i) => hullShell(-0.75 + (i % 3) * 0.85, 1.0, 0.035 + Math.floor(i / 3) * 0.14, 0.7, 0.3, "wall")),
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

/** A round tank on legs with an orange belt. */
function sphereTank(x: number, y: number, r: number): Primitive[] {
  const z = r * 0.55;
  return [
    { shape: "lathe", sides: 14, role: "wall", pos: [x, y, z], profile: [[0, 0], [r * 0.6, r * 0.2], [r * 0.92, r * 0.6], [r, r], [r * 0.92, r * 1.4], [r * 0.6, r * 1.8], [0, r * 2]] },
    cyl("band", r * 1.02, r * 0.22, x, y, z + r * 0.89, 14), cyl("iron", 0.06, 0.08, x, y, z + r * 1.96, 8),
    ...[0, 1, 2, 3].map((i) => rod([x + Math.cos(i * 1.57 + 0.78) * r * 0.85, y + Math.sin(i * 1.57 + 0.78) * r * 0.85, 0], [x + Math.cos(i * 1.57 + 0.78) * r * 0.75, y + Math.sin(i * 1.57 + 0.78) * r * 0.75, z + r * 0.6], 0.035, 0.035, "iron", 5)),
  ];
}

const fuelplant: Piece = (_rng, _hr, fill) => [
  ...yard(3, "concreteB"),
  ...sphereTank(-0.75, -0.65, 0.62), ...sphereTank(0.7, -0.8, 0.52),
  ...modern(0.85, 0.2, 0.75, 0.55, 0.5),
  ...pipe([-0.75, -0.05, 0.3], [0.45, 0.2, 0.3], 0.06, "steel"), ...pipe([0.7, -0.3, 0.45], [-0.3, -0.5, 0.45], 0.06, "copper"), disc("red", -0.1, 0.12, 0.45, 0.12, 0.04),
  ...heaped(8, fill, (i) => {
    const x = -1.1 + (i % 4) * 0.4, y = 0.62 + Math.floor(i / 4) * 0.46;
    return [cyl("red", 0.15, 0.42, x, y, 0.035, 12), { shape: "lathe", sides: 12, role: "red", pos: [x, y, 0.455], profile: [[0.15, 0], [0.09, 0.08], [0, 0.1]] }, cyl("yellow", 0.154, 0.09, x, y, 0.2, 12), cyl("steel", 0.035, 0.07, x, y, 0.54, 6)];
  }),
];

/** A tilted solar panel on its post. */
const solarPanel = (x: number, y: number): Primitive[] => [
  cyl("iron", 0.035, 0.3, x, y, 0, 6),
  { shape: "box", size: [0.82, 0.56, 0.04], role: "rivet", pos: [x, y, 0.32], rot: [-0.55, 0, 0] },
  ...[-0.2, 0.2].flatMap((dx) => [-0.12, 0.12].map((t): Primitive => ({ shape: "box", size: [0.36, 0.21, 0.012], role: dx * t > 0 ? "panel" : "panelB", pos: [x + dx, y + t * Math.cos(0.55) + 0.022, 0.365 - t * Math.sin(0.55)], rot: [-0.55, 0, 0] }))),
];

const solarfarm: Piece = () => [
  ...yard(3, "grass"),
  ...[-0.92, 0.0, 0.92].flatMap((x) => [-0.9, -0.05, 0.8].flatMap((y) => solarPanel(x, y))),
  box("wall", 0.3, 0.2, 0.28, 1.25, 1.27, 0), box("band", 0.31, 0.21, 0.04, 1.25, 1.27, 0.18),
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
  puits_petrole: oilwell, raffinerie: refinery, plasturgie: plasticworks, four_alliages: alloyfurnace, usine_circuits: circuitfab, centre_calcul: chiplab,
  atelier_coques: hullworks, atelier_moteurs: engineworks, usine_rations: rationplant, usine_carburant: fuelplant, champ_solaire: solarfarm,
  base_robots: robothub, aeroport: airport, immeuble: tower, ...SPACE_PIECES,
};

export const today = pieceArchetype("today", "Today: the buildings of the contemporary age and the launch pad (age 9)", TODAY_PIECES);
