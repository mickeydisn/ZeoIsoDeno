/**
 * The "signal" kit (age 8): copper, coils and insulators, poles with wires, bulbs
 * that glow, and a tall lattice antenna. Brick gives way to white walls.
 */
import { box, chimney, crate, cyl, disc, hall, heaped, lattice, lumps, type Piece, pieceArchetype, pipe, rod, yard } from "./works_parts.ts";
import { wirePole } from "./railway.ts";
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";

/** A wooden drum of copper wire standing on its flange. */
function spool(x: number, y: number, z: number, r: number, role = "copper"): Primitive[] {
  return [
    cyl("plankPale", r, r * 0.16, x, y, z, 12), cyl(role, r * 0.74, r * 0.85, x, y, z + r * 0.16, 12),
    cyl("copperB", r * 0.76, r * 0.06, x, y, z + r * 0.45, 12), cyl("plankPale", r, r * 0.16, x, y, z + r * 1.01, 12), cyl("dark", r * 0.2, 0.012, x, y, z + r * 1.17, 8),
  ];
}

/** A light bulb on its brass socket, glowing. */
function bulb(x: number, y: number, z: number, r: number): Primitive[] {
  return [
    cyl("brass", r * 0.45, r * 0.6, x, y, z, 10), cyl("ironB", r * 0.5, r * 0.1, x, y, z + r * 0.2, 10),
    { shape: "lathe", sides: 10, role: "bulb", pos: [x, y, z + r * 0.6], profile: [[r * 0.4, 0], [r * 0.55, r * 0.35], [r, r * 0.95], [r * 0.9, r * 1.5], [r * 0.55, r * 1.85], [0, r * 2]] },
  ];
}

const wiremill: Piece = (_rng, _hr, fill) => [
  ...yard(3, "paving"),
  ...hall(-0.4, -0.95, 1.9, 0.75, 0.65, { roof: "glass" }),
  // the drawing bench: copper bar in, thin wire out onto the great drum
  box("ironB", 1.5, 0.3, 0.32, -0.55, 0.05, 0), box("iron", 0.14, 0.34, 0.25, -0.55, 0.05, 0.32),
  rod([-1.35, 0.05, 0.44], [-0.55, 0.05, 0.44], 0.055, 0.055, "copper", 8), rod([-0.55, 0.05, 0.44], [0.55, 0.05, 0.44], 0.018, 0.018, "copper", 5),
  ...spool(0.85, -0.05, 0, 0.55),
  ...heaped(8, fill, (i) => spool(-1.05 + (i % 4) * 0.5 + Math.floor(i / 4) * 0.05, 0.7 + Math.floor(i / 4) * 0.45, 0, 0.19)),
];

/** A horseshoe magnet lying open to the sky, standing on its bend. */
function horseshoe(x: number, y: number, z: number, r: number, t: number): Primitive[] {
  const out: Primitive[] = [], n = 8, cz = z + r + t / 2;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (Math.PI * (i + 0.5)) / n;
    out.push({ shape: "box", size: [(Math.PI * r) / n + 0.06, t, t], role: "red", pos: [x + Math.cos(a) * r, y, cz + Math.sin(a) * r - t / 2], rot: [0, Math.PI / 2 - a, 0] });
  }
  for (const s of [-1, 1]) out.push(box("red", t, t * 1.02, r * 0.8, x + s * r, y, cz - 0.02), box("rivet", t * 1.02, t * 1.04, r * 0.45, x + s * r, y, cz + r * 0.8 - 0.02));
  return out;
}

const magnetworks: Piece = (rng, _hr, fill) => [
  ...yard(3, "paving"),
  ...hall(-0.65, -0.9, 1.4, 0.8, 0.6),
  ...chimney(0.6, -1.1, 1.45, rng, 0.11),
  box("cut", 1.4, 0.55, 0.12, 0.1, 0.2, 0), ...horseshoe(0.1, 0.2, 0.12, 0.5, 0.27),
  // iron filings jumping to the poles, coal and steel by the side
  ...lumps(["ironB", "steelB"], -1.05, 0.55, 0.22, 0.22, 7, 0.08, rng), ...lumps(["coal", "coalHi"], 1.1, -0.35, 0.22, 0.25, 7, 0.09, rng),
  box("plank", 1.7, 0.5, 0.07, 0.25, 1.05, 0),
  ...heaped(12, fill, (i) => {
    const x = -0.45 + (i % 6) * 0.28, z = 0.07 + Math.floor(i / 6) * 0.08, y = 1.05;
    return [box("red", 0.2, 0.2, 0.07, x, y + 0.04, z), box("red", 0.06, 0.18, 0.07, x - 0.07, y - 0.12, z), box("red", 0.06, 0.18, 0.07, x + 0.07, y - 0.12, z), box("rivet", 0.062, 0.07, 0.072, x - 0.07, y - 0.22, z), box("rivet", 0.062, 0.07, 0.072, x + 0.07, y - 0.22, z)];
  }),
];

/** A dynamo lying along x: copper windings between two iron end plates, a shaft and a pulley. */
function dynamo(x: number, y: number, z: number, len: number, r: number): Primitive[] {
  const out: Primitive[] = [
    rod([x - len / 2, y, z], [x + len / 2, y, z], r * 0.82, r * 0.82, "copper", 14),
    rod([x - len * 0.8, y, z], [x + len * 0.8, y, z], r * 0.14, r * 0.14, "steel", 8),
  ];
  for (const s of [-1, 1]) {
    out.push(rod([x + s * len * 0.5, y, z], [x + s * len * 0.62, y, z], r, r, "blueDark", 14));
    out.push(box("blueDark", len * 0.14, r * 1.5, Math.max(0.03, z - r * 0.7), x + s * len * 0.56, y, 0));
  }
  for (let i = 1; i < 6; i++) out.push(rod([x - len / 2 + (len * i) / 6 - 0.012, y, z], [x - len / 2 + (len * i) / 6 + 0.012, y, z], r * 0.86, r * 0.86, "copperB", 14));
  out.push(rod([x + len * 0.74, y, z], [x + len * 0.82, y, z], r * 0.55, r * 0.55, "ironB", 14), box("brass", len * 0.25, r * 0.45, r * 0.16, x, y, z + r * 0.78));
  return out;
}

const dynamoworks: Piece = (_rng, _hr, fill) => [
  ...yard(3, "paving"),
  ...hall(-0.35, -0.95, 2.0, 0.75, 0.7, { wall: "wall", roof: "flat", windows: 5 }),
  box("concrete", 1.9, 0.85, 0.1, -0.25, 0.15, 0), ...dynamo(-0.3, 0.15, 0.62, 1.1, 0.46),
  ...pipe([0.95, -0.55, 0], [0.95, -0.55, 0.75], 0.05, "iron"),
  box("plank", 1.8, 0.45, 0.07, 0.2, 1.05, 0),
  ...heaped(5, fill, (i) => dynamo(-0.45 + i * 0.34, 1.05, 0.19, 0.18, 0.11)),
];

/** A cooling tower: the narrow waist and its steam. */
const coolingTower = (x: number, y: number, r: number, h: number): Primitive[] => [
  { shape: "lathe", sides: 14, role: "concrete", pos: [x, y, 0], profile: [[r, 0], [r * 0.74, h * 0.35], [r * 0.62, h * 0.65], [r * 0.72, h]] },
  cyl("red", r * 0.735, 0.08, x, y, h - 0.14, 14), cyl("dark", r * 0.64, 0.012, x, y, h, 14),
  ...[0, 1, 2].map((i): Primitive => ({ shape: "blob", detail: 0, role: "wall", jitter: 0.15, seed: i + 3, pos: [x + i * 0.07, y, h + 0.15 + i * 0.2], scale: [r * (0.4 + i * 0.1), r * (0.4 + i * 0.1), r * 0.3] })),
];

const powerplant: Piece = (rng, _hr, fill) => [
  ...yard(4, "paving"),
  ...coolingTower(-0.95, -0.9, 0.82, 2.0), ...coolingTower(0.85, -1.15, 0.62, 1.55),
  ...hall(0.55, 0.15, 2.1, 0.95, 0.8, { wall: "wall", roof: "flat", windows: 6 }),
  ...chimney(1.7, -0.45, 2.2, rng, 0.13),
  // the transformers and their insulators, the wires out
  ...[0.0, 0.75, 1.5].flatMap((x) => [box("iron", 0.45, 0.4, 0.4, x, 1.25, 0.03), box("band", 0.47, 0.42, 0.05, x, 1.25, 0.3), ...[-0.12, 0.12].map((d) => cyl("paper", 0.045, 0.2, x + d, 1.25, 0.43, 6, 0.025))]),
  ...wirePole(-0.65, 1.55, 1.3), rod([-0.65, 1.55, 1.23], [1.5, 1.25, 0.62], 0.008, 0.008, "dark", 3),
  ...lumps(["coal", "coalHi"], -1.35, 0.75, 0.42, 0.55, 8 + Math.ceil(fill * 16), 0.13, rng),
];

/** The electric pole (1 x 1). */
const pole: Piece = () => [
  box("stoneDark", 0.24, 0.24, 0.08, 0, 0, 0), ...wirePole(0, 0, 1.6),
  ...[-0.23, 0.23].map((x) => rod([x, -0.46, 1.5], [x, 0.46, 1.5], 0.006, 0.006, "dark", 3)),
  box("iron", 0.14, 0.12, 0.2, 0, 0.1, 0.9), box("yellow", 0.1, 0.012, 0.09, 0, 0.165, 0.96),
];

/** A six sided crystal and its point. */
function crystal(x: number, y: number, z: number, r: number, h: number, role: string, lean: Vec3 = [0, 0, 0]): Primitive[] {
  return [{ shape: "lathe", sides: 6, role, pos: [x, y, z], rot: lean, profile: [[r * 0.8, 0], [r, h * 0.7], [0, h]] }];
}

const crystalgrower: Piece = (_rng, _hr, fill) => [
  ...yard(3, "paving"),
  // the greenhouse
  ...hall(-0.35, -0.7, 1.8, 1.1, 0.55, { wall: "glassB", roof: "glass", rise: 0.55, windows: 4 }),
  ...[-1.25, -0.35, 0.55].map((x) => box("frame", 0.06, 1.14, 0.62, x, -0.7, 0.03)),
  // the great crystal cluster in its trough
  box("cut", 1.0, 0.8, 0.18, -0.5, 0.65, 0), ...crystal(-0.55, 0.65, 0.18, 0.2, 0.9, "crystal"), ...crystal(-0.85, 0.55, 0.18, 0.13, 0.55, "crystalB", [0, -0.35, 0]),
  ...crystal(-0.2, 0.75, 0.18, 0.14, 0.62, "crystalB", [0, 0.4, 0]), ...crystal(-0.45, 0.4, 0.18, 0.1, 0.4, "crystal", [0.4, 0, 0]),
  box("wood", 0.85, 0.75, 0.07, 0.8, 0.8, 0),
  ...heaped(9, fill, (i) => crystal(0.55 + (i % 3) * 0.25, 0.57 + Math.floor(i / 3) * 0.23, 0.07, 0.085, 0.28, i % 2 ? "crystal" : "crystalB")),
];

const bulbworks: Piece = (rng, _hr, fill) => [
  ...yard(3, "paving"),
  ...hall(-0.65, -0.9, 1.4, 0.8, 0.62, { wall: "wall" }),
  ...chimney(0.35, -1.15, 1.2, rng, 0.1),
  // the giant bulb, the sign of the lamp works
  cyl("ironB", 0.32, 0.18, 0.55, 0.05, 0, 10), ...bulb(0.55, 0.05, 0.18, 0.52),
  // the glass blowing furnace
  cyl("brick", 0.3, 0.4, -0.85, 0.3, 0, 10, 0.24), cyl("fire", 0.13, 0.2, -0.85, 0.3, 0.4, 6, 0.01), rod([-0.6, 0.55, 0.25], [-0.2, 0.75, 0.5], 0.015, 0.015, "iron", 5), { shape: "blob", detail: 1, role: "molten", jitter: 0, seed: 1, pos: [-0.17, 0.77, 0.52], scale: [0.09, 0.09, 0.09] },
  ...heaped(10, fill, (i) => {
    const x = 0.0 + (i % 5) * 0.27, y = 0.82 + Math.floor(i / 5) * 0.33;
    return [...crate(x, y, 0, 0.2), ...bulb(x, y, 0.16, 0.08)];
  }),
];

/** The street lamp (1 x 1). */
const streetlamp: Piece = () => [
  cyl("ironB", 0.14, 0.09, 0, 0, 0, 8), cyl("iron", 0.045, 1.25, 0, 0, 0.09, 8, 0.03), cyl("brass", 0.065, 0.05, 0, 0, 0.75, 8),
  box("iron", 0.34, 0.03, 0.03, 0, 0, 1.12),
  cyl("ironB", 0.09, 0.05, 0, 0, 1.34, 6, 0.12), cyl("lamp", 0.12, 0.2, 0, 0, 1.39, 6, 0.16), cyl("ironB", 0.2, 0.1, 0, 0, 1.59, 6, 0.03), cyl("brass", 0.025, 0.08, 0, 0, 1.69, 6),
];

/** A battery: a fat cylinder, orange and black, a brass plus cap. */
const battery = (x: number, y: number, z: number, r: number, h: number): Primitive[] => [
  cyl("band", r, h * 0.62, x, y, z, 12), cyl("ironB", r, h * 0.38, x, y, z + h * 0.62, 12), cyl("rivet", r * 0.9, h * 0.04, x, y, z + h, 12), cyl("brass", r * 0.3, h * 0.12, x, y, z + h * 1.02, 8),
];

const batteryworks: Piece = (_rng, _hr, fill) => [
  ...yard(3, "paving"),
  ...hall(-0.4, -0.95, 1.9, 0.75, 0.66, { wall: "wall", roof: "flat" }),
  box("yellow", 0.4, 0.04, 0.24, 0.3, -0.55, 0.4), box("dark", 0.14, 0.05, 0.03, 0.3, -0.54, 0.5), box("dark", 0.03, 0.05, 0.14, 0.3, -0.54, 0.445),
  // three giant batteries joined by a copper bar
  ...[-1.0, -0.3, 0.4].flatMap((x) => battery(x, 0.1, 0, 0.3, 1.0)), rod([-1.0, 0.1, 1.14], [0.4, 0.1, 1.14], 0.03, 0.03, "copper", 6),
  // the acid vat
  cyl("iron", 0.3, 0.35, 1.05, 0.35, 0, 12), cyl("green", 0.26, 0.012, 1.05, 0.35, 0.35, 12),
  box("plank", 2.0, 0.5, 0.07, 0.05, 1.05, 0),
  ...heaped(16, fill, (i) => battery(-0.8 + (i % 8) * 0.24, 0.92 + Math.floor(i / 8) * 0.26, 0.07, 0.085, 0.24)),
];

/** A dish aerial tilted to the south. */
const dish = (x: number, y: number, z: number, r: number): Primitive[] => [
  { shape: "lathe", sides: 12, role: "wall", pos: [x, y, z], rot: [-0.75, 0, 0], profile: [[0.02, 0], [r * 0.6, r * 0.12], [r, r * 0.38]] },
  rod([x, y, z], [x, y + r * 0.55, z + r * 0.6], 0.012, 0.012, "iron", 4), box("band", 0.06, 0.06, 0.06, x, y + r * 0.55, z + r * 0.57),
  cyl("iron", 0.03, z, x, y, 0, 6),
];

const radiolab: Piece = (_rng, _hr, fill) => [
  ...yard(3, "paving"),
  ...hall(-0.6, -0.85, 1.5, 0.85, 0.62, { wall: "wall", roof: "flat" }),
  ...lattice(0.85, -0.9, 0, 1.9, 0.3, 0.07), cyl("blink", 0.055, 0.09, 0.85, -0.9, 1.9, 6),
  // the giant radio set: wooden cabinet, speaker, dial, knobs
  box("wood", 1.2, 0.55, 0.72, -0.5, 0.3, 0.06), box("log", 1.26, 0.6, 0.08, -0.5, 0.3, 0.78), disc("plankPale", -0.82, 0.6, 0.44, 0.23, 0.03, 16), disc("dark", -0.82, 0.62, 0.44, 0.17, 0.02, 16),
  box("lamp", 0.46, 0.02, 0.2, -0.24, 0.58, 0.48), box("red", 0.02, 0.03, 0.2, -0.2, 0.585, 0.48), disc("brass", -0.38, 0.61, 0.24, 0.07, 0.05, 10), disc("brass", -0.1, 0.61, 0.24, 0.07, 0.05, 10),
  rod([-0.9, 0.2, 0.86], [-1.15, 0.2, 1.5], 0.01, 0.01, "rivet", 4),
  ...dish(0.85, 0.2, 0.55, 0.4),
  ...heaped(8, fill, (i) => {
    const x = -0.3 + (i % 4) * 0.33, y = 1.0 + Math.floor(i / 4) * 0.27;
    return [box(i % 2 ? "wood" : "red", 0.24, 0.16, 0.17, x, y, 0.035), disc("cream", x - 0.04, y + 0.085, 0.12, 0.05, 0.012, 8), box("lamp", 0.06, 0.012, 0.04, x + 0.07, y + 0.083, 0.13)];
  }),
];

/** A flat tape reel: brown tape wound, a silver flange with three holes. */
const reel = (x: number, y: number, z: number, r: number, t = 0.07): Primitive[] => [
  cyl("door", r, t, x, y, z, 16), cyl("rivet", r * 0.8, t * 0.35, x, y, z + t, 16),
  ...[0, 1, 2].map((i) => cyl("door", r * 0.2, 0.012, x + Math.cos((i * Math.PI * 2) / 3) * r * 0.46, y + Math.sin((i * Math.PI * 2) / 3) * r * 0.46, z + t * 1.35, 8)),
  cyl("band", r * 0.17, t * 0.5, x, y, z + t, 10),
];

const tapeworks: Piece = (_rng, _hr, fill) => [
  ...yard(3, "paving"),
  ...hall(-0.55, -0.95, 1.6, 0.75, 0.62, { wall: "wall", roof: "flat" }),
  ...dish(0.85, -0.95, 1.0, 0.3),
  // the giant tape recorder, its two reels facing the sky
  box("blueDark", 2.1, 1.0, 0.3, -0.15, 0.1, 0), box("wallB", 1.96, 0.88, 0.02, -0.15, 0.1, 0.3),
  ...reel(-0.68, 0.0, 0.32, 0.44), ...reel(0.38, 0.0, 0.32, 0.44),
  box("door", 1.5, 0.07, 0.03, -0.15, 0.4, 0.36), box("lamp", 0.3, 0.2, 0.012, -0.8, 0.46, 0.32), box("lamp", 0.3, 0.2, 0.012, 0.5, 0.46, 0.32), box("brass", 0.18, 0.12, 0.09, -0.15, 0.45, 0.32),
  ...[0, 1, 2].map((i) => cyl(i === 2 ? "red" : "iron", 0.06, 0.08, 1.12, -0.15 + i * 0.22, 0.0, 8)),
  ...heaped(12, fill, (i) => reel(-0.9 + (i % 4) * 0.36, 1.05, Math.floor(i / 4) * 0.12, 0.16)),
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
  trefilerie: wiremill, aimanterie: magnetworks, atelier_dynamos: dynamoworks, centrale: powerplant, poteau: pole, serre_cristaux: crystalgrower,
  lamperie: bulbworks, lampadaire: streetlamp, fabrique_batteries: batteryworks, laboratoire_radio: radiolab, studio: tapeworks, chambre_froide: coldroom, antenne: antenna,
};

export const signal = pieceArchetype("signal", "Signal: the buildings of the age of the signal (age 8)", SIGNAL_PIECES);
